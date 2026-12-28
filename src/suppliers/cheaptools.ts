import { SupplierError, type Supplier, type SupplierOrderInput, type SupplierOrderResult } from './types.js';
// CheapTools: https://www.cheaptools.shop/reseller/apply
// Public page only confirms: POST /api/v1/purchase, Bearer auth, HMAC webhooks,
// wallet USD/BDT (USDT TRC20/BEP20), $5+ prior purchase gate, review 2-4 business hours.
// Full docs at /docs/api are login-gated (verified 26 Dec 2026). Do NOT guess fields:
// this client refuses to order until CHEAPTOOLS_API_KEY + confirmed product mapping exist.
export class CheapToolsSupplier implements Supplier {
  id = 'cheaptools' as const; kinds = ['ready-account' as const, 'license' as const];
  constructor(private apiKey: string | undefined, private base = 'https://www.cheaptools.shop', private fetchFn: typeof fetch = fetch) {}
  configured() { return Boolean(this.apiKey); }
  async createOrder(i: SupplierOrderInput): Promise<SupplierOrderResult> {
    if (!this.apiKey) throw new SupplierError('not_configured', 'CheapTools reseller not approved yet ($5 purchase gate)');
    const r = await this.fetchFn(`${this.base}/api/v1/purchase`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}`, 'idempotency-key': i.idempotencyKey },
      body: JSON.stringify({ product_id: i.productId, quantity: i.quantity }),
    });
    const b = await r.json().catch(() => ({})) as Record<string, unknown>;
    if (!r.ok) throw new SupplierError(String(b.error ?? r.status), `CheapTools ${r.status}`);
    return { supplier: 'cheaptools', orderId: String(b.order_id ?? ''), status: b.status === 'success' ? 'completed' : 'pending', value: typeof b.license_key === 'string' ? b.license_key : undefined };
  }
}
