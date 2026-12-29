import { HELP_HUB_TEXT, HELP_TOPICS, INVITE_CODE_HELP_TEXT, helpPage, type HelpContext, type HelpPage } from '../content/help.js';
import type { Order } from '../db/schema.js';
import { buffBForKey, isBuffInviteKey, productBehaviourForKey, productShortLabelForKey, type CatalogueProduct } from '../catalogue.js';
import { escapeHtml, packBlocks, type Button, type Keyboard, type OutMessage } from './telegram.js';

// Pure renderers: data in, message out. Every buyer facing text in the bot's own voice lives here
// or in content/help.ts. Lowercase, short, no em dashes.

export interface UiFacts {
  unitPriceNgn: number;
  grossUp: boolean;
  supportIntl: string;
  supportLocal: string;
  maxQtyPerOrder: number;
  paymentWindowMinutes: number;
}

export const naira = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const WAT_DATE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short' });
const WAT_TIME = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Lagos',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
export const watDate = (d: Date) => WAT_DATE.format(d).toLowerCase();
export const watTime = (d: Date) => WAT_TIME.format(d).toLowerCase().replace(/\s+/g, '');
export const watDateTime = (d: Date) => `${watDate(d)}, ${watTime(d)} wat`;

// Callback data, all under Telegram's 64 bytes. Ids in it are never trusted: handlers re-check
// that the order belongs to whoever tapped.
export const cb = {
  noop: 'n',
  buy: (product: string | number = 'buff-1b') => `b:${product}`,
  catalogue: 'cat',
  qty: (orderId: string, quantity: number) => `q:${orderId}:${quantity}`,
  draftQty: (product: string | number) => `dq:${product}`,
  // Buyer taps [continue] on the draft card to create the real order and checkout.
  continuePay: (orderId?: string) => (orderId ? `cp:${orderId}` : 'cp'),
  cancel: (orderId: string) => `x:${orderId}`,
  cancelDraft: 'cd',
  history: (page: number) => `h:${page}`,
  order: (orderId: string, page: number) => `o:${orderId}:${page}`,
  links: (orderId: string) => `l:${orderId}`,
  help: (page: HelpPage | 'hub') => `hp:${page}`,
  activated: (orderId: string) => `a:y:${orderId}`,
  activationHelp: (orderId: string) => `a:h:${orderId}`,
  price: (product: string | number = 'buff-1b') => `pr:${product}`,
  proof: 'pf',
  invite: 'inv',
  // Same, but edits the tapped message (help hub) instead of sending a new one.
  inviteHere: 'inv:e',
  // One link: "i've activated it", then "yes" or "not yet".
  activate: (itemId: string) => `v:${itemId}`,
  activateYes: (itemId: string) => `v:y:${itemId}`,
  activateNo: (itemId: string) => `v:n:${itemId}`,
  // Channel gate: after joining, buyer taps to recheck.
  gateJoined: 'gj',
  inviteCodeHelp: 'ch',
  inviteCodeBack: 'cbk',
};

export function supportUrl(intl: string, orderNo?: string): string {
  const text = orderNo ? `hi, i need help with order ${orderNo}` : 'hi, i need help';
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function supportButton(facts: UiFacts, orderNo?: string, label = 'need help on whatsapp'): Button {
  return { text: label, url: supportUrl(facts.supportIntl, orderNo) };
}

export function helpContext(facts: UiFacts, offerText: string): HelpContext {
  return {
    unitPriceNgn: facts.unitPriceNgn,
    supportLocal: facts.supportLocal,
    offerText,
    maxQtyPerOrder: facts.maxQtyPerOrder,
    paymentWindowMinutes: facts.paymentWindowMinutes,
  };
}

// ---------------------------------------------------------------- start

export function startMessage(
  firstName: string | undefined,
  facts: UiFacts,
  _offerText: string,
  returning = false,
): OutMessage {
  const greeting = returning && firstName
    ? `welcome back ${firstName.toLowerCase()} 👋`
    : 'hey 👋 welcome to samkiel subs. Muse buff tokens go straight to your own Muse account.';
  return {
    text: [
      greeting,
      'choose a buff, send your 6-character Muse invite code, pay, then check your balance. 1B ₦500 · 2B ₦900 · 3B ₦1,200. no account yet? tap below for the setup guide.',
    ].join('\n'),
    keyboard: [
      [{ text: 'choose Muse bundle', data: cb.catalogue }],
      [
        { text: 'prices', data: cb.price() },
        { text: 'how it works', data: cb.help('how') },
      ],
      [{ text: 'no Muse account yet?', data: cb.help('setup') }],
    ],
  };
}

export function catalogueCard(allProducts: CatalogueProduct[]): OutMessage {
  const products = allProducts.filter((p) => p.enabled && p.kind === 'buff-invite');
  return {
    text: 'choose your Muse buff:',
    keyboard: products.map((p) => [{ text: `${p.shortLabel} · ${naira(p.priceNgn)}`, data: cb.buy(p.key) }]),
  };
}

// ---------------------------------------------------------------- summary card (before payment)

export interface SummaryInput {
  order: Pick<Order, 'id' | 'orderNo' | 'quantity' | 'unitPriceNgn' | 'feeNgn' | 'amountNgn' | 'checkoutUrl'> & Partial<Pick<Order,'productLabel' | 'productKey'>>;
  /** Most this buyer can have in this order right now. */
  maxQuantity: number;
  offerText: string;
  facts: UiFacts;
}

export function payLabel(order: Pick<Order, 'amountNgn'>, _facts: UiFacts): string {
  return naira(order.amountNgn);
}

export interface DraftCardInput {
  quantity: number;
  product?: CatalogueProduct;
  products?: CatalogueProduct[];
  unitPriceNgn: number;
  totalNgn: number;
  maxQuantity: number;
  offerText?: string;
  inviteCode?: string | null;
  facts: UiFacts;
}

export function draftCard({ totalNgn, product, products: allProducts = [], inviteCode }: DraftCardInput): OutMessage {
  const products = allProducts.filter((p) => p.enabled && p.kind === 'buff-invite');
  const keyboard: Keyboard = [
    ...products.map((p) => [{ text: `${p.key === product?.key ? '✅ ' : ''}${p.shortLabel} · ${naira(p.priceNgn)}`, data: cb.draftQty(p.key) }]),
    // Only while asking for the code. Once saved, summary is buff options, pay, cancel.
    ...(inviteCode ? [] : [[{ text: 'where do i get the code?', data: cb.inviteCodeHelp }]]),
    [{ text: `${inviteCode ? 'continue to pay' : 'continue'} · ${naira(totalNgn)}`, data: cb.continuePay() }],
    [{ text: 'cancel', data: cb.cancelDraft }],
  ];
  return {
    text: [
      product ? `${product.shortLabel} · ${naira(product.priceNgn)}` : 'choose your Muse buff:',
      'tokens added to your own Muse account.',
      inviteCode ? `invite code ${inviteCode} saved ✅` : 'send your 6-character invite code, then tap continue.',
    ].join('\n'),
    keyboard,
  };
}

export interface PaymentCardInput {
  order: Pick<Order, 'id' | 'orderNo' | 'quantity' | 'amountNgn' | 'checkoutUrl' | 'expiresAt'> & Partial<Pick<Order, 'productLabel'>>;
  facts: UiFacts;
  now?: Date;
}

export function paymentCard({ order, now = new Date() }: PaymentCardInput): OutMessage {
  const expiresAt = order.expiresAt ?? new Date(now.getTime() + 15 * 60 * 1000);
  const total = naira(order.amountNgn);
  const timeWat = watTime(expiresAt);
  const remainingSec = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');
  const keyboard: Keyboard = [];
  if (order.checkoutUrl) {
    keyboard.push([{ text: 'pay now', url: order.checkoutUrl }]);
  }
  keyboard.push([{ text: 'cancel', data: cb.cancel(order.id) }]);
  return {
    text: [
      `order ${order.orderNo} · ${order.productLabel ?? 'Muse tokens'}`,
      total,
      `⏳ pay before ${timeWat} wat · ${mm}:${ss} left`,
    ].join('\n'),
    keyboard,
  };
}

export function gateCard(channelUrl: string): OutMessage {
  return {
    text: 'join our channel to continue 👇',
    keyboard: [
      [{ text: 'join channel', url: channelUrl }],
      [{ text: 'i have joined ✅', data: cb.gateJoined }],
    ],
  };
}

export function summaryCard({ order, maxQuantity, facts }: SummaryInput): OutMessage {
  const q = order.quantity;
  const keyboard: Keyboard = [
    [
      { text: '−', data: q > 1 ? cb.qty(order.id, q - 1) : cb.noop },
      { text: `${q}`, data: cb.noop },
      { text: '+', data: q < maxQuantity ? cb.qty(order.id, q + 1) : cb.noop },
    ],
  ];
  if (order.checkoutUrl) {
    keyboard.push([{ text: `pay · ${payLabel(order, facts)}`, url: order.checkoutUrl }]);
  } else {
    keyboard.push([{ text: `continue · ${payLabel(order, facts)}`, data: cb.continuePay(order.id) }]);
  }
  keyboard.push([{ text: 'cancel', data: cb.cancel(order.id) }]);
  return {
    text: [
      `${order.productLabel ?? 'Muse tokens'}`,
      `${naira(order.unitPriceNgn)} each`,
      isBuffInviteKey(order.productKey) || order.productLabel?.toLowerCase().includes('buff') ? 'tokens land on your own Muse account. check your balance when done. no warranty, no refund.' : 'use VPN US/Canada. do not change account info or password. no warranty, no refund.',
    ].join('\n'),
    keyboard,
  };
}

export type SummaryOutcome = 'getting' | 'delivered' | 'late' | 'held' | 'expired' | 'cancelled' | 'refunded';

/** Outcomes after which the card never changes again. */
export const FINAL_OUTCOMES: readonly SummaryOutcome[] = ['delivered', 'expired', 'cancelled', 'refunded'];

export const EXPIRED_TEXT = 'expired ⌛ send /buy to start again. if you already paid, wait a minute, your delivery will still arrive.';

/**
 * What the payment card becomes once paid or closed, with no buttons. The same message goes
 * "✅ paid, getting your delivery…" then "🎉 delivered": no separate checklist or receipt.
 */
export function summaryResolved(order: Pick<Order, 'orderNo' | 'quantity'>, outcome: SummaryOutcome): OutMessage {
  const q = order.quantity;
  const head = `order ${order.orderNo} · ${q} ${plural(q, 'bundle', 'bundles')}`;
  const text = {
    getting: `${head}\n✅ paid, getting your ${plural(q, 'bundle', 'bundles')}…`,
    delivered: `${head}\n🎉 delivered`,
    late: `${head}\n✅ paid, being sorted. we'll send your ${plural(q, 'bundle', 'bundles')} here.`,
    held: `payment received, being checked · order ${order.orderNo}`,
    expired: EXPIRED_TEXT,
    cancelled: 'cancelled',
    refunded: `${head}\nrefunded.`,
  }[outcome];
  return { text };
}

// ---------------------------------------------------------------- live status and receipt

export type StatusOrder = Pick<
  Order,
  'orderNo' | 'status' | 'quantity' | 'amountNgn' | 'paidAt' | 'deliveredAt' | 'createdAt'
> &
  Partial<Pick<Order, 'source' | 'productKey'>>;

const isFree = (order: Partial<Pick<Order, 'source'>>) => order.source === 'referral_reward';
const amountLine = (order: StatusOrder, _facts: UiFacts, paid = '') =>
  isFree(order) ? 'free referral bundle 🎁' : `${naira(order.amountNgn)}${paid}`;

export function renderStatus(order: StatusOrder, facts: UiFacts): OutMessage {
  const q = order.quantity;
  const getting = `getting your ${plural(q, 'bundle', 'bundles')}`;
  const steps = ['order created', 'waiting for payment', 'payment received', getting, 'delivered'];
  const tick = (marks: string[], extra: string[] = []) =>
    [`order ${order.orderNo}`, ...steps.map((s, i) => `${marks[i] ?? '⬜'} ${s}`), ...extra].join('\n');

  let text: string;
  switch (order.status) {
    case 'created':
    case 'awaiting_payment':
      text = tick(['✅', '⏳'], [`pay within ${facts.paymentWindowMinutes} minutes.`]);
      break;
    case 'paid':
    case 'fulfilling':
      text = tick(['✅', '✅', '✅', '⏳']);
      break;
    case 'partial':
      text = tick(['✅', '✅', '✅', '⏳'], ["part of your delivery is ready, the rest is being sorted. we'll message you here."]);
      break;
    case 'delivered':
      text = tick(['✅', '✅', '✅', '✅', '✅'], [
        '',
        `receipt: ${q} ${plural(q, 'bundle', 'bundles')} · ${amountLine(order, facts, ' paid')}`,
        order.paidAt ? `paid ${watDateTime(order.paidAt)}` : '',
      ].filter(Boolean));
      break;
    case 'needs_attention':
      text = order.paidAt
        ? tick(['✅', '✅', '✅', '⚠️'], [
            `your order needs a quick check by support. we'll message you here, or whatsapp ${facts.supportLocal}.`,
          ])
        : `order ${order.orderNo}\n✅ order created\n⚠️ we're checking your payment. support will message you here, or whatsapp ${facts.supportLocal}.`;
      break;
    case 'expired':
      text = `order ${order.orderNo}\n✅ order created\n⌛ payment window closed. send /buy to start again.`;
      break;
    case 'cancelled':
      text = `order ${order.orderNo}\ncancelled.`;
      break;
    case 'refunded':
      text = `order ${order.orderNo}\nrefunded.`;
      break;
  }
  return { text };
}

// ---------------------------------------------------------------- deliveries (delivery and "show my delivery")

export interface LinkItem {
  /** 1-based position in the order; numbers past the quantity are replacements. */
  number: number;
  link: string;
  /** order_items.id. With it, an open link gets its own "i've activated it" button. */
  itemId?: string;
  /** Activated links are closed: shown as done, never as a link again. */
  activatedAt?: Date | null;
}

export type LinksMode = 'first' | 'more' | 'again' | 'replacement';

/** A links message, and the order_items it shows (to edit it when one of them is activated). */
export type LinksMessage = OutMessage & { itemIds: string[] };

/** How a link is named to the buyer: nothing for a lone link, else "link 2 of 3" or "replacement link". */
export function linkLabel(number: number, quantity: number, shown: number): string | undefined {
  if (quantity <= 1 && shown <= 1 && number <= 1) return undefined;
  return number > quantity ? 'replacement link' : `link ${number} of ${quantity}`;
}

/**
 * Tap-to-copy links: each in <code> (escaped), HTML parse mode, no previews, split under 4096
 * characters. Each open link has a button to mark it activated; once activated it is closed and
 * the message is edited to say so. Support and history buttons go on the last part.
 */
export function linksMessages(input: {
  orderNo: string;
  quantity: number;
  links: LinkItem[];
  mode: LinksMode;
  /** Links of this order still on the way. */
  remaining: number;
  facts: UiFacts;
  isReward?: boolean;
  productLabel?: string;
  productKey?: string;
}): LinksMessage[] {
  const { orderNo, quantity, links, mode, remaining, facts, isReward, productLabel, productKey } = input;
  if (isBuffInviteKey(productKey)) {
    const amount = buffBForKey(productKey);
    const pending = links.find((l) => !l.activatedAt && l.itemId);
    return [{
      text: `🎉 buff ${amount}B delivered\ntokens added to your own Muse account.\ncheck your Muse balance.`,
      keyboard: [
        ...(pending ? [[{ text: '✅ token reflected', data: cb.activateYes(pending.itemId as string) }]] : []),
        [{ text: 'need help', url: supportUrl(facts.supportIntl, orderNo) }, { text: 'invite & earn 🎁', data: cb.invite }],
      ],
      itemIds: links.flatMap((l) => (l.itemId ? [l.itemId] : [])),
    }];
  }
  const open = links.filter((l) => !l.activatedAt);
  const tappable = open.filter((l) => l.itemId);
  const label = (l: LinkItem) => linkLabel(l.number, quantity, links.length);
  const header = isReward
    ? '🎁 your free Muse bundle'
    : productLabel && mode === 'first' ? `🎉 order ${orderNo} delivered · ${productLabel}`
    : {
        first: `🎉 order ${orderNo} delivered`,
        more: `more of order ${orderNo} is ready ✅`,
        again: `order ${orderNo}`,
        replacement: `replacement for order ${orderNo} ✅`,
      }[mode];
  const linkBlocks = links.map((l) => {
    const name = label(l);
    if (l.activatedAt) {
      const done = `activated ✅ ${watDate(l.activatedAt)}, closed`;
      return name ? `${name}: ${done}` : `${done}.`;
    }
    const code = `<code>${escapeHtml(l.link)}</code>`;
    const keyLabel = name ? `🔑 ${name}, tap to copy:` : '🔑 tap to copy:';
    return `${keyLabel}\n${code}`;
  });
  const still =
    remaining > 0
      ? [`the other ${remaining === 1 ? 'delivery is' : `${remaining} deliveries are`} being sorted, we'll send ${plural(remaining, 'it', 'them')} here.`]
      : [];
  const footer =
    open.length > 0
      ? [
          "save this delivery now. do not share it.",
          productKey?.startsWith('muse') ? '⚠️ use VPN US/Canada. do not change account info or password. no warranty, no refund.' : '⚠️ activate right away.',
          ...(tappable.length === 1 ? ["once saved, tap ✅ below and i'll close it here."] : []),

          ...still,
        ]
      : ['enjoy your Muse tokens!', ...still];
  const intro =
    open.length === 0
      ? `${plural(links.length, 'this delivery is', 'these deliveries are')} saved and closed ✅`
      : mode === 'first'
        ? undefined
        : `your ${plural(open.length, 'delivery', 'deliveries')}, tap to copy:`;
  const blocks = [intro ? `${header}\n${intro}` : header, ...linkBlocks, footer.join('\n')];
  const groups = packBlocks(blocks);

  return groups.map((group, p) => {
    // Block 0 is the header and the last one the footer; the ones between are links, in order.
    const shown = group.filter((b) => b >= 1 && b <= links.length).map((b) => links[b - 1] as LinkItem);
    const taps = shown
      .filter((l) => !l.activatedAt && l.itemId)
      .map((l) => {
        const name = label(l);
        return { text: name ? `✅ ${name.replace(/ of \d+$/, '')} activated` : "✅ i've activated it", data: cb.activate(l.itemId as string) };
      });
    const keyboard: Keyboard = [];
    for (let i = 0; i < taps.length; i += 2) keyboard.push(taps.slice(i, i + 2));
    if (p === groups.length - 1) {
      // [need help] (WhatsApp) + [invite & earn 🎁] on last message, per Prompt D §5.
      // ✅ per-link buttons are already above; these are the footer actions.
      keyboard.push([{ text: 'need help', url: supportUrl(facts.supportIntl, orderNo) }, { text: 'invite & earn 🎁', data: cb.invite }]);
    }
    return {
      text: group.map((b) => blocks[b]).join('\n'),
      html: true,
      ...(keyboard.length > 0 && { keyboard }),
      itemIds: shown.flatMap((l) => (l.itemId ? [l.itemId] : [])),
    };
  });
}

/** Swaps a link's ✅ button for a confirmation: closing a link cannot be undone. */
export function activationConfirm(itemId: string, name: string | undefined): Keyboard {
  const what = name ? name.replace(/ of \d+$/, '') : 'it';
  return [
    [{ text: `yes, ${what} is activated. close it`, data: cb.activateYes(itemId) }],
    [{ text: 'not yet', data: cb.activateNo(itemId) }],
  ];
}

/** Sent once when a paid order could not be fulfilled at all on the first try. */
export function delayedMessage(order: Pick<Order, 'orderNo' | 'quantity'>, facts: UiFacts): OutMessage {
  const one = order.quantity === 1;
  return {
    text: [
      `payment confirmed ✅ order ${order.orderNo}`,
      `${one ? 'your delivery is' : 'your deliveries are'} taking a little longer than usual. we're on it and will send ${one ? 'it' : 'them'} here, no need to pay again.`,
    ].join('\n'),
    keyboard: [[supportButton(facts, order.orderNo)]],
  };
}

// ---------------------------------------------------------------- history and order card

export type HistoryOrder = Pick<Order, 'id' | 'orderNo' | 'quantity' | 'status' | 'createdAt' | 'paidAt'> &
  Partial<Pick<Order, 'activatedConfirmedAt' | 'source' | 'productKey' | 'productLabel'>>;

export function statusLabel(order: Pick<Order, 'status' | 'paidAt'> & Partial<Pick<Order, 'activatedConfirmedAt' | 'productKey'>>): string {
  switch (order.status) {
    case 'delivered':
      return order.activatedConfirmedAt && productBehaviourForKey(order.productKey).supportsActivation ? 'activated ✅' : order.activatedConfirmedAt ? 'token reflected ✅' : 'delivered ✅';
    case 'created':
    case 'awaiting_payment':
      return 'waiting for payment ⏳';
    case 'paid':
    case 'fulfilling':
      return 'paid, preparing ⏳';
    case 'partial':
      return 'partly sent ⏳';
    case 'needs_attention':
      return order.paidAt ? 'being checked ⚠️' : 'payment being checked ⚠️';
    case 'expired':
      return 'expired';
    case 'cancelled':
      return 'cancelled';
    case 'refunded':
      return 'refunded';
  }
}

export function historyList({ orders, page, hasNext }: { orders: HistoryOrder[]; page: number; hasNext: boolean }): OutMessage {
  if (orders.length === 0 && page === 1) {
    return {
      text: "you haven't bought anything yet. tap below to choose a bundle.",
      keyboard: [[{ text: 'choose bundle', data: cb.catalogue }]],
    };
  }
  const keyboard: Keyboard = orders.map((o) => [
    {
      text: `${o.orderNo} · ${isFree(o) ? 'free bundle 🎁' : o.productKey || o.productLabel ? productShortLabelForKey(o.productKey, o.productLabel) : `${o.quantity} ${plural(o.quantity, 'bundle', 'bundles')}`} · ${watDate(o.createdAt)} · ${statusLabel(o)}`,
      data: cb.order(o.id, page),
    },
  ]);
  const nav: Button[] = [];
  if (page > 1) nav.push({ text: '‹ newer', data: cb.history(page - 1) });
  if (hasNext) nav.push({ text: 'older ›', data: cb.history(page + 1) });
  if (nav.length > 0) keyboard.push(nav);
  return { text: `your orders${page > 1 ? ` (page ${page})` : ''}. tap one to see it.`, keyboard };
}

export function orderCard({
  order,
  page,
  openLinks,
  activatedLinks = 0,
  facts,
}: {
  order: StatusOrder & Pick<Order, 'id' | 'checkoutUrl'>;
  page: number;
  /** Delivered links not activated yet: only these can be shown again. */
  openLinks: number;
  activatedLinks?: number;
  facts: UiFacts;
}): OutMessage {
  const keyboard: Keyboard = [];
  if (openLinks > 0) keyboard.push([{ text: 'show my delivery', data: cb.links(order.id) }]);
  if ((order.status === 'awaiting_payment' || order.status === 'created') && order.checkoutUrl) {
    keyboard.push([{ text: `pay ${payLabel(order, facts)}`, url: order.checkoutUrl }]);
  }
  keyboard.push([supportButton(facts, order.orderNo)]);
  keyboard.push([{ text: '‹ back to my orders', data: cb.history(page) }]);
  return {
    text: [
      renderStatus(order, facts).text,
      '',
      `${order.quantity} ${plural(order.quantity, 'bundle', 'bundles')} · ${amountLine(order, facts)}`,
      `ordered ${watDateTime(order.createdAt)}`,
      ...(activatedLinks > 0 && productBehaviourForKey(order.productKey).supportsActivation ? [`activated: ${activatedLinks} ${plural(activatedLinks, 'bundle', 'bundles')} ✅ (closed)`] : []),
    ].join('\n'),
    keyboard,
  };
}

// ---------------------------------------------------------------- help hub

export function helpHub(facts: UiFacts): OutMessage {
  const topics = HELP_TOPICS.map((t) => ({ text: t.label, data: cb.help(t.page) }));
  const keyboard: Keyboard = [];
  for (let i = 0; i < topics.length; i += 2) keyboard.push(topics.slice(i, i + 2));
  keyboard.push([{ text: 'prices', data: cb.price() }, { text: 'my orders', data: cb.history(1) }]);
  keyboard.push([{ text: 'invite & earn 🎁', data: cb.inviteHere }, supportButton(facts, undefined, 'support')]);
  return { text: HELP_HUB_TEXT, keyboard };
}

// ---------------------------------------------------------------- invite (referral program)

export interface InviteInput {
  link: string;
  threshold: number;
  maxRewards: number;
  qualified: number;
  /** Free links earned so far. */
  earned: number;
  capReached: boolean;
}

export const INVITE_SHARE_TEXT = 'get Muse tokens from samkiel subs, delivered on telegram 👇';

export function inviteView({ link, threshold, maxRewards, qualified, earned, capReached }: InviteInput): OutMessage {
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(INVITE_SHARE_TEXT)}`;
  const inCycle = qualified % threshold;
  const bar = '▰'.repeat(inCycle) + '▱'.repeat(threshold - inCycle);
  const head = capReached
    ? [`you've earned the most free bundles (${maxRewards}) 🎉 thanks for sharing.`, 'friends can still use your link.']
    : [
        `invite ${threshold} friends who buy and get a free Muse 1B bundle 🎁`,
        `progress: ${bar} ${inCycle} of ${threshold} ${plural(threshold, 'friend has', 'friends have')} bought`,
      ];
  return {
    text: [...head, `free bundles earned: ${earned}`, 'your link, tap to copy:', `<code>${escapeHtml(link)}</code>`].join('\n'),
    html: true,
    keyboard: [[{ text: 'share with friends', url: share }], [{ text: 'my orders', data: cb.history(1) }]],
  };
}

// ---------------------------------------------------------------- price (no order yet)

/** Bundle price with a buy button. `totalNgn` already includes the fee when grossed up. */
export function priceView(quantity: number, totalNgn: number, facts: UiFacts, product?: CatalogueProduct): OutMessage {
  const total = facts.grossUp ? `${naira(totalNgn)} in total` : naira(totalNgn);
  return { text: `${product?.label ?? 'Muse buff 1B, your account'} is ${total}. buff lands on your own account after payment.\nbuff 1B ₦500 · buff 2B ₦900 · buff 3B ₦1,200`, keyboard: [[{ text: 'choose bundle', data: cb.catalogue }]] };
}

export function helpView(page: HelpPage, facts: UiFacts, offerText: string): OutMessage {
  const keyboard: Keyboard = [];
  if (page === 'setup' || page === 'how' || page === 'get' || page === 'offer') keyboard.push([{ text: 'choose bundle', data: cb.catalogue }]);
  if (page === 'policy' || page === 'plan') keyboard.push([supportButton(facts)]);
  keyboard.push([{ text: '‹ back', data: cb.help('hub') }]);
  return { text: helpPage(page, helpContext(facts, offerText)), keyboard };
}

// ---------------------------------------------------------------- activation reminder

export function reminderMessage(order: Pick<Order, 'id' | 'orderNo' | 'quantity'>): OutMessage {
  return {
    text: `did you save your Muse delivery? order ${order.orderNo}\nif yes, tap below and i'll close it here.`,
    keyboard: [
      [
        { text: 'yes, activated ✅', data: cb.activated(order.id) },
        { text: 'i need help', data: cb.activationHelp(order.id) },
      ],
    ],
  };
}

export function activatedReply(order: Pick<Order, 'orderNo'>): OutMessage {
  return { text: `great, enjoy your Muse tokens ✅ order ${order.orderNo}` };
}

export function activationHelpReply(order: Pick<Order, 'orderNo'>, facts: UiFacts): OutMessage {
  return {
    text: `no problem. tap below to message support on whatsapp about order ${order.orderNo}, they'll sort you out.`,
    keyboard: [[supportButton(facts, order.orderNo)]],
  };
}

export const STALE_BUTTON = 'this button has expired';


/** Send-code prompt (invalid code / continue too early), with guide button. */
export function inviteCodePrompt(text: string): OutMessage {
  return {
    text,
    keyboard: [[{ text: 'where do i get the code?', data: cb.inviteCodeHelp }]],
  };
}

export function inviteCodeHelpCard(): OutMessage {
  return {
    text: INVITE_CODE_HELP_TEXT,
    keyboard: [[{ text: '‹ back to send code', data: cb.inviteCodeBack }]],
  };
}
