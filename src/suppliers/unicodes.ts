import { SupplierError, type Supplier, type SupplierOrderInput, type SupplierOrderResult } from './types.js';
// Docs checked 28 Dec 2026: https://unicodes.my.id/reseller-api
// POST /orders {productId:'muse-token-1b',quantity,target:'ABCDEF'}; poll GET /orders/:id.
// GET /balance -> {ok:true,balanceIdr:100000}; GET /products live prices (buff Rp850/1B at docs check).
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
  /** Prepaid IDR balance. Docs shape {ok:true,balanceIdr}; tolerant of nesting/aliases. */
  async balance(): Promise<UnicodesBalance> {
    const b = await this.req('/balance');
    const balanceIdr = numberField(b, ['balanceIdr', 'balance_idr', 'balance', 'amountIdr']);
    if (balanceIdr === undefined) throw new SupplierError('bad_balance_response', 'Unicodes balance response had no balanceIdr');
    return { balanceIdr };
  }
  /** Balance plus live buff price from /products (fallback documented Rp850/1B) and buffs left. */
  async buffBalance(productId = 'muse-token-1b'): Promise<UnicodesBuffBalance> {
    const { balanceIdr } = await this.balance();
    let buffPriceIdr = DEFAULT_BUFF_PRICE_IDR;
    let priceLive = false;
    try {
      const found = findProductPriceIdr(await this.products(), productId);
      if (found !== undefined && found > 0) { buffPriceIdr = found; priceLive = true; }
    } catch { /* balance still useful with documented price */ }
    return { balanceIdr, buffPriceIdr, priceLive, buffsLeft: Math.floor(balanceIdr / buffPriceIdr) };
  }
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


export const DEFAULT_BUFF_PRICE_IDR = 850;
export interface UnicodesBalance { balanceIdr: number }
export interface UnicodesBuffBalance extends UnicodesBalance {
  buffPriceIdr: number;
  priceLive: boolean;
  buffsLeft: number;
}

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : undefined;
}
function numberField(obj: Record<string, unknown>, fields: string[]): number | undefined {
  for (const f of fields) {
    const v = obj[f];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v);
  }
  for (const nest of ['data', 'balance', 'wallet', 'account']) {
    const inner = asRecord(obj[nest]);
    if (inner) { const found = numberField(inner, fields); if (found !== undefined) return found; }
  }
  return undefined;
}
/** Finds a product's IDR price in the assorted /products shapes, without trusting one field name. */
export function findProductPriceIdr(body: unknown, productId: string): number | undefined {
  const root = asRecord(body);
  const list: unknown[] = Array.isArray(body) ? body
    : Array.isArray(root?.products) ? root.products
    : Array.isArray(root?.data) ? root.data
    : Array.isArray(root?.items) ? root.items : [];
  for (const raw of list) {
    const item = asRecord(raw);
    if (!item) continue;
    const id = String(item.productId ?? item.id ?? item.slug ?? item.key ?? '');
    if (id !== productId) continue;
    return numberField(item, ['priceIdr', 'resellerPriceIdr', 'price_idr', 'reseller_price_idr', 'price', 'amountIdr']);
  }
  return undefined;
}
