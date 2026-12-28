import { SupplierError, type Supplier, type SupplierOrderInput, type SupplierOrderResult } from './types.js';
// Docs checked 28 Dec 2026: https://unicodes.my.id/reseller-api
// POST /orders {productId:'muse-token-1b',quantity,target:'ABCDEF'}; poll GET /orders/:id.
// No idempotency key documented: persist orderId, never re-POST an unknown outcome.
export class UnicodesSupplier implements Supplier {
  id = 'unicodes' as const; kinds = ['buff-invite' as const];
  constructor(private apiKey: string | undefined, private base = 'https://unicodes.my.id/api/v1/reseller', private fetchFn: typeof fetch = fetch) {}
  configured() { return Boolean(this.apiKey); }
  private async req(path: string, init?: RequestInit) {
    if (!this.apiKey) throw new SupplierError('not_configured', 'Unicodes API key missing');
    const r = await this.fetchFn(`${this.base}${path}`, { ...init, headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey, ...(init?.headers ?? {}) } });
    const body = await r.json().catch(() => ({})) as Record<string, unknown>;
    if (!r.ok) throw new SupplierError(r.status === 402 ? 'insufficient_balance' : r.status === 409 ? 'out_of_stock' : r.status === 401 ? 'invalid_api_key' : String(body.error ?? r.status), `Unicodes ${r.status}: ${String(body.error ?? '')}`);
    return body;
  }
  async products() { return this.req('/products'); }
  async balance() { return this.req('/balance'); }
  async createOrder(i: SupplierOrderInput): Promise<SupplierOrderResult> {
    if (!i.inviteCode || !/^[A-Za-z0-9]{6}$/.test(i.inviteCode)) throw new SupplierError('invite_required', 'Muse invite code required, exactly 6 characters');
    const b = await this.req('/orders', { method: 'POST', body: JSON.stringify({ productId: i.productId, quantity: i.quantity, target: i.inviteCode.toUpperCase() }) });
    return map(b);
  }
  async getOrder(id: string) { return map(await this.req(`/orders/${encodeURIComponent(id)}`)); }
  async createAndPoll(i: SupplierOrderInput, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<SupplierOrderResult> {
    let r = await this.createOrder(i);
    for (let n = 0; r.status === 'pending' && r.orderId && n < 40; n++) { await sleep(3000); r = await this.getOrder(r.orderId); }
    return r;
  }
}
function map(b: Record<string, unknown>): SupplierOrderResult {
  const o = (b.order ?? b) as Record<string, unknown>;
  const s = String(o.status ?? 'processing').toLowerCase();
  const items = o.deliveredItems;
  return { supplier: 'unicodes', orderId: String(o.orderId ?? o.id ?? ''), status: s === 'delivered' || s === 'completed' ? 'completed' : s === 'refunded' ? 'refunded' : s === 'failed' ? 'failed' : 'pending', value: Array.isArray(items) ? items.join('\n') : undefined };
}
