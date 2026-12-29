import type { Config } from './config.js';

export type ProductKey = 'buff-1b' | 'buff-2b' | 'buff-3b' | 'muse-1b' | 'muse-2b' | 'muse-30b' | 'gemini-18m';
export type ProductKind = 'buff-invite' | 'ready-account';
export interface CatalogueProduct {
  key: ProductKey;
  category: 'muse' | 'gemini';
  label: string;
  shortLabel: string;
  priceNgn: number;
  costUsdCents: number;
  supplierProductId: number | undefined;
  enabled: boolean;
  deliveryNote: string;
  kind: ProductKind;
  buffB?: number;
}

const MUSE_NOTE =
  'ready-made account or OTP login (secondary). use VPN US/Canada, do not change account info or password. no warranty, no refund.';
const GEMINI_NOTE = 'delivery is an activation link. activate it right away.';
const BUFF_NOTE = 'tokens added to your own Muse account. send your 6-character Muse invite code after choosing. new accounts max 3B.';

export function catalogueFromConfig(config: Config): CatalogueProduct[] {
  // Buff only for now. Ready-made products stay in code/catalogue for old orders, disabled.
  const mockId = (id: number) => (config.RESELLER_MOCK ? id : undefined);
  return [
    { key: 'buff-1b', category: 'muse', label: 'Muse buff 1B, your account', shortLabel: 'buff 1B', priceNgn: 500, costUsdCents: 5, supplierProductId: undefined, enabled: Boolean(config.UNICODES_API_KEY), deliveryNote: BUFF_NOTE, kind: 'buff-invite', buffB: 1 },
    { key: 'buff-2b', category: 'muse', label: 'Muse buff 2B, your account', shortLabel: 'buff 2B', priceNgn: 900, costUsdCents: 10, supplierProductId: undefined, enabled: Boolean(config.UNICODES_API_KEY), deliveryNote: BUFF_NOTE, kind: 'buff-invite', buffB: 2 },
    { key: 'buff-3b', category: 'muse', label: 'Muse buff 3B, your account', shortLabel: 'buff 3B', priceNgn: 1200, costUsdCents: 15, supplierProductId: undefined, enabled: Boolean(config.UNICODES_API_KEY), deliveryNote: BUFF_NOTE, kind: 'buff-invite', buffB: 3 },
    { key: 'muse-1b', category: 'muse', label: 'Muse ready-made 1B account', shortLabel: 'ready 1B', priceNgn: 800, costUsdCents: 21, supplierProductId: config.RESELLER_MUSE_1B_PRODUCT_ID ?? mockId(356), enabled: false, deliveryNote: MUSE_NOTE, kind: 'ready-account' },
    { key: 'muse-2b', category: 'muse', label: 'Muse ready-made 2B account', shortLabel: 'ready 2B', priceNgn: 1500, costUsdCents: 43, supplierProductId: config.RESELLER_MUSE_2B_PRODUCT_ID ?? mockId(452), enabled: false, deliveryNote: MUSE_NOTE, kind: 'ready-account' },
    { key: 'muse-30b', category: 'muse', label: 'Muse ready-made 30-31B account', shortLabel: 'ready 30-31B', priceNgn: 5000, costUsdCents: 146, supplierProductId: config.RESELLER_MUSE_30B_PRODUCT_ID ?? mockId(435), enabled: false, deliveryNote: MUSE_NOTE, kind: 'ready-account' },
    // Legacy product retained for old orders/referrals, not offered in the new catalogue.
    { key: 'gemini-18m', category: 'gemini', label: 'Gemini Pro 18 months', shortLabel: 'Gemini Pro', priceNgn: config.UNIT_PRICE_NGN, costUsdCents: 90, supplierProductId: config.RESELLER_PRODUCT_ID, enabled: false, deliveryNote: GEMINI_NOTE, kind: 'ready-account' },
  ];
}

export const DEFAULT_CATALOGUE: CatalogueProduct[] = [
 {key:'buff-1b',category:'muse',label:'Muse buff 1B, your account',shortLabel:'buff 1B',priceNgn:500,costUsdCents:5,supplierProductId:undefined,enabled:true,deliveryNote:BUFF_NOTE,kind:'buff-invite',buffB:1},
 {key:'buff-2b',category:'muse',label:'Muse buff 2B, your account',shortLabel:'buff 2B',priceNgn:900,costUsdCents:10,supplierProductId:undefined,enabled:true,deliveryNote:BUFF_NOTE,kind:'buff-invite',buffB:2},
 {key:'buff-3b',category:'muse',label:'Muse buff 3B, your account',shortLabel:'buff 3B',priceNgn:1200,costUsdCents:15,supplierProductId:undefined,enabled:true,deliveryNote:BUFF_NOTE,kind:'buff-invite',buffB:3},
 {key:'muse-1b',category:'muse',label:'Muse ready-made 1B account',shortLabel:'ready 1B',priceNgn:800,costUsdCents:21,supplierProductId:356,enabled:false,deliveryNote:MUSE_NOTE,kind:'ready-account'},
 {key:'muse-2b',category:'muse',label:'Muse ready-made 2B account',shortLabel:'ready 2B',priceNgn:1500,costUsdCents:43,supplierProductId:452,enabled:false,deliveryNote:MUSE_NOTE,kind:'ready-account'},
 {key:'muse-30b',category:'muse',label:'Muse ready-made 30-31B account',shortLabel:'ready 30-31B',priceNgn:5000,costUsdCents:146,supplierProductId:435,enabled:false,deliveryNote:MUSE_NOTE,kind:'ready-account'},
];
export const DEFAULT_PRODUCT_KEY: ProductKey = 'buff-1b';
export function productByKey(catalogue: CatalogueProduct[], key: string | null | undefined): CatalogueProduct {
  return catalogue.find((p) => p.key === key) ?? catalogue.find((p) => p.key === DEFAULT_PRODUCT_KEY) ?? catalogue[0]!;
}
export function enabledProducts(catalogue: CatalogueProduct[]): CatalogueProduct[] {
  return catalogue.filter((p) => p.enabled);
}
export function productKeyFromText(text: string): ProductKey | undefined {
  const t = text.toLowerCase().replace(/,/g, '');
  if (/\b30\s*(?:-|to)?\s*31\s*b\b|\b30b\b|\b31b\b|30 billion|31 billion/.test(t)) return undefined;
  if (/\b3\s*b\b|3 billion/.test(t)) return 'buff-3b';
  if (/\b2\s*b\b|2 billion/.test(t)) return 'buff-2b';
  if (/\b1\s*b\b|1 billion/.test(t)) return 'buff-1b';
  if (/buff/.test(t)) return 'buff-1b';
  return undefined;
}


/**
 * How a product behaves everywhere (admin, stats, history, delivery), keyed by kind so new
 * products only need a catalogue entry with the right kind. buff-invite: tokens topped up to
 * the buyer's own account via invite code, confirmed as "token reflected", never a link.
 * ready-account: a delivered link/account the buyer activates, replaceable by admin.
 */
export interface ProductBehaviour {
  kind: ProductKind;
  deliveryMode: 'invite-topup' | 'link';
  unitSingular: string;
  unitPlural: string;
  confirmationLabel: 'token reflected' | 'activated';
  supportsReplacement: boolean;
  supportsDeliveryLinks: boolean;
  supportsActivation: boolean;
}

const BEHAVIOURS: Record<ProductKind, ProductBehaviour> = {
  'buff-invite': {
    kind: 'buff-invite', deliveryMode: 'invite-topup', unitSingular: 'buff', unitPlural: 'buffs',
    confirmationLabel: 'token reflected', supportsReplacement: false,
    supportsDeliveryLinks: false, supportsActivation: false,
  },
  'ready-account': {
    kind: 'ready-account', deliveryMode: 'link', unitSingular: 'link', unitPlural: 'links',
    confirmationLabel: 'activated', supportsReplacement: true,
    supportsDeliveryLinks: true, supportsActivation: true,
  },
};

const KNOWN_KINDS: Record<string, ProductKind> = {
  'buff-1b': 'buff-invite', 'buff-2b': 'buff-invite', 'buff-3b': 'buff-invite',
  'muse-1b': 'ready-account', 'muse-2b': 'ready-account', 'muse-30b': 'ready-account',
  'gemini-18m': 'ready-account',
};
const KNOWN_SHORT_LABELS: Record<string, string> = {
  'buff-1b': 'buff 1B', 'buff-2b': 'buff 2B', 'buff-3b': 'buff 3B',
  'muse-1b': 'ready 1B', 'muse-2b': 'ready 2B', 'muse-30b': 'ready 30-31B',
  'gemini-18m': 'Gemini Pro',
};

/** Kind for a stored product key. Future buff sizes (buff-5b) work without code changes. */
export function productKindForKey(key: string | null | undefined): ProductKind {
  if (key && KNOWN_KINDS[key]) return KNOWN_KINDS[key];
  if (key && /^buff-\d+b$/.test(key)) return 'buff-invite';
  return 'ready-account';
}
export function productBehaviourForKey(key: string | null | undefined): ProductBehaviour {
  return BEHAVIOURS[productKindForKey(key)];
}
export function productBehaviour(product: Pick<CatalogueProduct, 'kind'>): ProductBehaviour {
  return BEHAVIOURS[product.kind];
}
export const isBuffInviteKey = (key: string | null | undefined): boolean => productKindForKey(key) === 'buff-invite';
export const isLinkDeliveryKey = (key: string | null | undefined): boolean => productBehaviourForKey(key).supportsDeliveryLinks;
export function buffBForKey(key: string | null | undefined): number {
  const n = Number(key?.match(/^buff-(\d+)b$/)?.[1]);
  return Number.isFinite(n) && n > 0 ? n : 1;
}
export function productShortLabelForKey(key: string | null | undefined, fallback?: string): string {
  if (key && KNOWN_SHORT_LABELS[key]) return KNOWN_SHORT_LABELS[key];
  if (isBuffInviteKey(key)) return `buff ${buffBForKey(key)}B`;
  return fallback ?? key ?? 'bundle';
}
/** Invite codes are shown to admin masked: first 2 + last 1, e.g. AB***3. */
export function maskInviteCode(code: string | null | undefined): string | undefined {
  if (!code) return undefined;
  return code.length <= 3 ? '***' : `${code.slice(0, 2)}***${code.slice(-1)}`;
}
