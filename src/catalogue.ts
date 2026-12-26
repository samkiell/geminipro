import type { Config } from './config.js';

export type ProductKey = 'muse-1b' | 'muse-2b' | 'muse-10b' | 'muse-30b' | 'gemini-18m';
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
}

const MUSE_NOTE =
  'delivery is a ready-made Muse account or OTP login. use VPN US/Canada, do not change account info or password. no warranty, no refund.';
const GEMINI_NOTE = 'delivery is an activation link. activate it right away.';

export function catalogueFromConfig(config: Config): CatalogueProduct[] {
  const mockId = (id: number) => (config.RESELLER_MOCK ? id : undefined);
  return [
    { key: 'muse-1b', category: 'muse', label: 'Muse 1B tokens', shortLabel: '1B', priceNgn: 800, costUsdCents: 21, supplierProductId: config.RESELLER_MUSE_1B_PRODUCT_ID ?? mockId(101), enabled: true, deliveryNote: MUSE_NOTE },
    { key: 'muse-2b', category: 'muse', label: 'Muse 2B tokens', shortLabel: '2B', priceNgn: 1500, costUsdCents: 45, supplierProductId: config.RESELLER_MUSE_2B_PRODUCT_ID ?? mockId(102), enabled: true, deliveryNote: MUSE_NOTE },
    { key: 'muse-10b', category: 'muse', label: 'Muse 10B tokens', shortLabel: '10B', priceNgn: 3000, costUsdCents: 105, supplierProductId: config.RESELLER_MUSE_10B_PRODUCT_ID ?? mockId(103), enabled: true, deliveryNote: MUSE_NOTE },
    { key: 'muse-30b', category: 'muse', label: 'Muse 30-31B tokens', shortLabel: '30-31B', priceNgn: 5000, costUsdCents: 146, supplierProductId: config.RESELLER_MUSE_30B_PRODUCT_ID ?? mockId(104), enabled: true, deliveryNote: MUSE_NOTE },
    // Legacy product retained for old orders/referrals, not offered in the new catalogue.
    { key: 'gemini-18m', category: 'gemini', label: 'Gemini Pro 18 months', shortLabel: 'Gemini Pro', priceNgn: config.UNIT_PRICE_NGN, costUsdCents: 90, supplierProductId: config.RESELLER_PRODUCT_ID, enabled: false, deliveryNote: GEMINI_NOTE },
  ];
}

export const DEFAULT_CATALOGUE: CatalogueProduct[] = [
 {key:'muse-1b',category:'muse',label:'Muse 1B tokens',shortLabel:'1B',priceNgn:800,costUsdCents:21,supplierProductId:101,enabled:true,deliveryNote:MUSE_NOTE},
 {key:'muse-2b',category:'muse',label:'Muse 2B tokens',shortLabel:'2B',priceNgn:1500,costUsdCents:45,supplierProductId:102,enabled:true,deliveryNote:MUSE_NOTE},
 {key:'muse-10b',category:'muse',label:'Muse 10B tokens',shortLabel:'10B',priceNgn:3000,costUsdCents:105,supplierProductId:103,enabled:true,deliveryNote:MUSE_NOTE},
 {key:'muse-30b',category:'muse',label:'Muse 30-31B tokens',shortLabel:'30-31B',priceNgn:5000,costUsdCents:146,supplierProductId:104,enabled:true,deliveryNote:MUSE_NOTE},
];
export const DEFAULT_PRODUCT_KEY: ProductKey = 'muse-30b';
export function productByKey(catalogue: CatalogueProduct[], key: string | null | undefined): CatalogueProduct {
  return catalogue.find((p) => p.key === key) ?? catalogue.find((p) => p.key === DEFAULT_PRODUCT_KEY) ?? catalogue[0]!;
}
export function enabledProducts(catalogue: CatalogueProduct[]): CatalogueProduct[] {
  return catalogue.filter((p) => p.enabled);
}
export function productKeyFromText(text: string): ProductKey | undefined {
  const t = text.toLowerCase().replace(/,/g, '');
  if (/\b30\s*(?:-|to)?\s*31\s*b\b|\b30b\b|\b31b\b|30 billion|31 billion/.test(t)) return 'muse-30b';
  if (/\b10\s*b\b|10 billion/.test(t)) return 'muse-10b';
  if (/\b2\s*b\b|2 billion/.test(t)) return 'muse-2b';
  if (/\b1\s*b\b|1 billion/.test(t)) return 'muse-1b';
  return undefined;
}
