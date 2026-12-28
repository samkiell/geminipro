import { SupplierError, type DeliveryKind, type Supplier, type SupplierOrderInput } from './types.js';
/**
 * Routing: buff-invite -> Unicodes only (CheapTools/Renqis have no invite top-up).
 * ready-account/license -> CheapTools base, Gemini/Renqis fallback.
 * Fallback only on definite refusal (not_configured/out_of_stock/insufficient), never on
 * unknown outcome, to avoid double-buying.
 */
const FALLBACK_OK = new Set(['not_configured', 'out_of_stock', 'insufficient_funds', 'insufficient_balance', 'product_not_found']);
export async function routeOrder(kind: DeliveryKind, suppliers: Supplier[], input: SupplierOrderInput) {
  const chain = suppliers.filter((s) => s.kinds.includes(kind));
  if (!chain.length) throw new SupplierError('no_supplier', `No supplier for ${kind}`);
  let last: unknown;
  for (const s of chain) {
    try { return await s.createOrder(input); }
    catch (e) { last = e; if (!(e instanceof SupplierError) || !FALLBACK_OK.has(e.code)) throw e; }
  }
  throw last;
}
