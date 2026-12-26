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
  it('offers exactly the four approved Muse bundles with recorded supplier costs', () => {
    expect(DEFAULT_CATALOGUE.map(({ key, category, label, priceNgn, costUsdCents, supplierProductId, enabled }) => ({ key, category, label, priceNgn, costUsdCents, supplierProductId, enabled }))).toEqual([
      { key: 'muse-1b', category: 'muse', label: 'Muse 1B tokens', priceNgn: 800, costUsdCents: 21, supplierProductId: 101, enabled: true },
      { key: 'muse-2b', category: 'muse', label: 'Muse 2B tokens', priceNgn: 1500, costUsdCents: 45, supplierProductId: 102, enabled: true },
      { key: 'muse-10b', category: 'muse', label: 'Muse 10B tokens', priceNgn: 3000, costUsdCents: 105, supplierProductId: 103, enabled: true },
      { key: 'muse-30b', category: 'muse', label: 'Muse 30-31B tokens', priceNgn: 5000, costUsdCents: 146, supplierProductId: 104, enabled: true },
    ]);
    for (const product of DEFAULT_CATALOGUE) {
      expect(product.deliveryNote).toContain('VPN US/Canada');
      expect(product.deliveryNote).toContain('do not change account info or password');
      expect(product.deliveryNote).toContain('no warranty, no refund');
    }
  });

  it('keeps Gemini as a disabled legacy category for old orders', () => {
    const catalogue = catalogueFromConfig(loadConfig(baseEnv));
    expect(enabledProducts(catalogue).map((p) => p.key)).toEqual(['muse-1b', 'muse-2b', 'muse-10b', 'muse-30b']);
    expect(catalogue.find((p) => p.key === 'gemini-18m')).toMatchObject({ category: 'gemini', enabled: false, supplierProductId: 1 });
  });

  it('parses bundle names without treating plain quantities as bundles', () => {
    expect(productKeyFromText('i need 1b')).toBe('muse-1b');
    expect(productKeyFromText('2 billion please')).toBe('muse-2b');
    expect(productKeyFromText('buy 10B')).toBe('muse-10b');
    expect(productKeyFromText('30-31b')).toBe('muse-30b');
    expect(productKeyFromText('31 billion')).toBe('muse-30b');
    expect(productKeyFromText('i need 3')).toBeUndefined();
  });

  it('mock supplier orders each bundle by its own product id and deducts its own cost', async () => {
    const mock = await startMockReseller({ apiKey: 'mock-key', balanceCents: 10_000, stock: 10 });
    try {
      const client = new ResellerClient({ baseUrl: mock.url, apiKey: 'mock-key', productId: 1, maxQtyPerOrder: 1, timeoutMs: 2_000, backoffMs: 1 });
      for (const product of DEFAULT_CATALOGUE) {
        const bought = await client.createOrder(product.supplierProductId!, `catalogue-${product.key}`);
        expect(bought.value).toContain(`mock-muse-account-${product.supplierProductId}`);
        const supplierProduct = await client.getProduct(product.supplierProductId!);
        expect(supplierProduct.priceCents).toBe(product.costUsdCents);
      }
      expect(mock.state.orders.map((o) => [o.productId, o.totalCents])).toEqual([
        [101, 21],
        [102, 45],
        [103, 105],
        [104, 146],
      ]);
      expect(mock.state.balanceCents).toBe(10_000 - 21 - 45 - 105 - 146);
    } finally {
      await mock.close();
    }
  });
});
