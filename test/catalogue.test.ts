import { describe, expect, it } from 'vitest';
import { catalogueFromConfig, DEFAULT_CATALOGUE, enabledProducts, productKeyFromText } from '../src/catalogue.js';
import { loadConfig } from '../src/config.js';
import { ResellerClient } from '../src/services/reseller.js';
import { startMockReseller } from './mocks/reseller-server.js';

const baseEnv = {
  PUBLIC_URL: 'https://samkiel-subs.onrender.com',
  TELEGRAM_BOT_TOKEN: '123456789:AAEtesttokenfortests1234567890',
  TELEGRAM_WEBHOOK_SECRET: 'test-webhook-secret-123456',
  ADMIN_TELEGRAM_IDS: '111',
  BACHS_SECRET_KEY: 'sk_sandbox_abc_123',
  RESELLER_API_KEY: 'mock-key',
  RESELLER_PRODUCT_ID: '1',
  GROQ_API_KEY: 'groq-test',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db?sslmode=require',
  NTFY_TOPIC: 'samkiel-alerts',
  RESELLER_MOCK: 'true',
};

describe('samkiel subs catalogue', () => {
  it('offers buff 1-3B and keeps ready-made bundles disabled', () => {
    expect(DEFAULT_CATALOGUE.filter((p) => p.kind === 'buff-invite').map((p) => [p.key, p.priceNgn])).toEqual([['buff-1b', 500], ['buff-2b', 900], ['buff-3b', 1200]]);
    expect(DEFAULT_CATALOGUE.filter((p) => p.kind === 'ready-account').map(({ key, category, label, priceNgn, costUsdCents, supplierProductId, enabled }) => ({ key, category, label, priceNgn, costUsdCents, supplierProductId, enabled }))).toEqual([
      { key: 'muse-1b', category: 'muse', label: 'Muse ready-made 1B account', priceNgn: 800, costUsdCents: 21, supplierProductId: 356, enabled: false },
      { key: 'muse-2b', category: 'muse', label: 'Muse ready-made 2B account', priceNgn: 1500, costUsdCents: 43, supplierProductId: 452, enabled: false },
      { key: 'muse-30b', category: 'muse', label: 'Muse ready-made 30-31B account', priceNgn: 5000, costUsdCents: 146, supplierProductId: 435, enabled: false },
    ]);
    for (const product of DEFAULT_CATALOGUE.filter((p) => p.kind === 'ready-account')) {
      expect(product.deliveryNote).toContain('VPN US/Canada');
      expect(product.deliveryNote).toContain('do not change account info or password');
      expect(product.deliveryNote).toContain('no warranty, no refund');
    }
  });

  it('keeps Gemini as a disabled legacy category for old orders', () => {
    const catalogue = catalogueFromConfig(loadConfig(baseEnv));
    expect(enabledProducts(catalogue).map((p) => p.key)).toEqual([]); // buff needs UNICODES_API_KEY, ready-made disabled
    expect(catalogue.find((p) => p.key === 'gemini-18m')).toMatchObject({ category: 'gemini', enabled: false, supplierProductId: 1 });
  });

  it('parses bundle names without treating plain quantities as bundles', () => {
    expect(productKeyFromText('i need 1b')).toBe('buff-1b');
    expect(productKeyFromText('2 billion please')).toBe('buff-2b');
    expect(productKeyFromText('buy 10B')).toBeUndefined();
    expect(productKeyFromText('30-31b')).toBeUndefined();
    expect(productKeyFromText('31 billion')).toBeUndefined();
    expect(productKeyFromText('3b')).toBe('buff-3b');
    expect(productKeyFromText('i need 3')).toBeUndefined();
  });

  it('mock supplier orders each bundle by its own product id and deducts its own cost', async () => {
    const mock = await startMockReseller({ apiKey: 'mock-key', balanceCents: 10_000, stock: 10 });
    try {
      const client = new ResellerClient({ baseUrl: mock.url, apiKey: 'mock-key', productId: 1, maxQtyPerOrder: 1, timeoutMs: 2_000, backoffMs: 1 });
      for (const product of DEFAULT_CATALOGUE.filter((p) => p.kind === 'ready-account')) {
        const bought = await client.createOrder(product.supplierProductId!, `catalogue-${product.key}`);
        expect(bought.value).toContain(`mock-muse-account-${product.supplierProductId}`);
        const supplierProduct = await client.getProduct(product.supplierProductId!);
        expect(supplierProduct.priceCents).toBe(product.costUsdCents);
      }
      expect(mock.state.orders.map((o) => [o.productId, o.totalCents])).toEqual([
        [356, 21],
        [452, 43],
        [435, 146],
      ]);
      expect(mock.state.balanceCents).toBe(10_000 - 21 - 43 - 146);
    } finally {
      await mock.close();
    }
  });
});
