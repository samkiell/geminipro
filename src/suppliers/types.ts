export type SupplierId = 'cheaptools' | 'unicodes' | 'gemini-renqis';
export type DeliveryKind = 'buff-invite' | 'ready-account' | 'license';
export interface SupplierOrderInput { productId: string; quantity: number; inviteCode?: string; idempotencyKey: string; }
export interface SupplierOrderResult { supplier: SupplierId; orderId: string; status: 'completed'|'pending'|'failed'|'refunded'; value?: string; }
export interface Supplier { id: SupplierId; kinds: DeliveryKind[]; configured(): boolean; createOrder(i: SupplierOrderInput): Promise<SupplierOrderResult>; getOrder?(id: string): Promise<SupplierOrderResult>; }
export class SupplierError extends Error { constructor(public code: string, msg: string){ super(msg); } }
/** Extract 6-char Muse invite code from raw code or share text. */
export function parseInviteCode(text: string): string | undefined {
  const t = text.trim();
  if (/^[A-Za-z0-9]{6}$/.test(t)) return t.toUpperCase();
  const m = t.match(/(?:invite|referral|code)[:\s]*([A-Za-z0-9]{6})\b/i) ?? t.match(/\b([A-Z0-9]{6})\b/);
  return m?.[1]?.toUpperCase();
}
export const BUFF_MAX_B = 30;
export const BUFF_NEW_ACCOUNT_CAP_B = 3; // supplier notice 26 Dec 2026, unverified officially
export function buffPriceNgn(b: number): number { // proposed, needs samkiel approval
  if (b <= 1) return 500; if (b <= 2) return 900; if (b <= 3) return 1200;
  return Math.round(b * 350);
}
