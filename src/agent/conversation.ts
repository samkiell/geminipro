import {
  DEFAULT_CATALOGUE,
  enabledProducts,
  productBehaviourForKey,
  productShortLabelForKey,
  type CatalogueProduct,
} from '../catalogue.js';
import { cb, naira, supportButton, type UiFacts } from '../bot/views.js';
import type { Keyboard } from '../bot/telegram.js';
import { MUSE_ACCOUNT_SETUP_TEXT } from '../content/help.js';
import type { ChatTurn } from './decide.js';

// Direct conversational answers for known shop questions. This runs before the model so a
// clear question never collapses into the generic help menu, and again inside the scripted
// fallback when the model is unavailable. State is the buyer's current draft/latest order and
// recent stored turns, so follow-ups ("where exactly?", "what next?") keep their meaning.

export interface ConversationDraft {
  productKey: string;
  inviteCode?: string | null;
}

export interface ConversationOrder {
  orderNo: string;
  status: string;
  productKey?: string | null;
  productLabel?: string | null;
  paidAt?: Date | null;
}

export interface ConversationContext {
  facts: UiFacts;
  catalogue?: CatalogueProduct[];
  draft?: ConversationDraft | null;
  latestOrder?: ConversationOrder | null;
  history?: ChatTurn[];
}

export interface ConversationAnswer {
  topic: string;
  text: string;
  keyboard?: Keyboard;
  notifySupport?: boolean;
}

const norm = (text: string) =>
  text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

/**
 * Muse account creation/setup intent, including bare phrases like "how to create an account".
 * These must be answered deterministically so the Mexico route is never left to the model.
 */
export function isMuseAccountSetupQuestion(userText: string): boolean {
  const t = norm(userText);
  if (/\b(ready[- ]?made|account login|username and password|otp login)\b/.test(t)) return false;
  // A build request ("create an account system for my app") is a lead, not Muse setup.
  if (!/\bmuse\b/.test(t) && /\b(build|make|create|develop|design)\b.{0,45}\b(app|website|site|webapp|bot|store|platform|software)\b/.test(t)) return false;
  if (/\baccount balance\b/.test(t)) return false;
  return (
    /\b(tunnelbear|mexico|muse\.ai)\b/.test(t) ||
    /\b(no|don'?t have|do not have|haven'?t got|never get|need|want)\b.{0,35}\b(muse )?account\b/.test(t) ||
    /\bhow (do i|to|can i|can someone|can we)? ?(create|open|set ?up|get|join|sign ?up for|register for)\b.{0,35}\b(muse )?account\b/.test(t) ||
    /\b(create|open|set ?up|get|join|sign ?up for|register for)\b.{0,25}\b(muse )?account\b/.test(t) ||
    /\baccount (creation|setup|set ?up|sign ?up|registration)\b/.test(t) ||
    /\b(sign ?up|register|join)\b.{0,20}\b(for |on )?muse\b/.test(t) ||
    /\bhow (do i|to|can i) (sign ?up|register|join|get|start using)( muse)?\b/.test(t) ||
    /^(sign ?up|register|join muse)[?.! ]*$/.test(t) ||
    /\b(not available|unavailable|not supported)\b.{0,30}\b(country|nigeria|region)\b|\b(country|nigeria|region)\b.{0,30}\b(not available|unavailable|not supported)\b/.test(t) ||
    /\b(do i need|need|use|which|what) (a )?vpn\b/.test(t)
  );
}

function draftLine(draft?: ConversationDraft | null): string {
  if (!draft) return '';
  const label = productShortLabelForKey(draft.productKey);
  return draft.inviteCode
    ? `\nyour ${label} is selected and your invite code is saved. tap continue to pay on the card when you're ready.`
    : `\nyour ${label} is selected. send the 6-character code here and i'll save it to that draft.`;
}

function orderState(order?: ConversationOrder | null): string {
  if (!order) return 'you do not have an order on this account yet.';
  const label = productShortLabelForKey(order.productKey, order.productLabel ?? undefined);
  const buff = productBehaviourForKey(order.productKey).deliveryMode === 'invite-topup';
  switch (order.status) {
    case 'created':
    case 'awaiting_payment':
      return `your latest order ${order.orderNo} (${label}) is waiting for payment. use the pay button on its payment card. do not start another payment for the same order.`;
    case 'paid':
    case 'fulfilling':
      return buff
        ? `your latest order ${order.orderNo} (${label}) is paid and being funded to your Muse account. do not pay again. i'll message you here when it is done, then check your Muse balance.`
        : `your latest order ${order.orderNo} (${label}) is paid and being prepared. do not pay again. i'll message you here when it is ready.`;
    case 'partial':
      return `your latest order ${order.orderNo} (${label}) is partly delivered and the rest is being sorted. do not pay again.`;
    case 'delivered':
      return buff
        ? `your latest order ${order.orderNo} (${label}) is delivered. the tokens were added to your own Muse account, so check your Muse balance and tap token reflected on the delivery card.`
        : `your latest order ${order.orderNo} (${label}) is delivered. open my orders below if you need to see it again.`;
    case 'needs_attention':
      return order.paidAt
        ? `your latest order ${order.orderNo} (${label}) is paid and needs a quick support check. do not pay again. tap support below and send the order number.`
        : `your latest order ${order.orderNo} (${label}) is having its payment checked. do not pay again yet. tap support below if it stays like this.`;
    case 'expired':
      return `your latest order ${order.orderNo} (${label}) expired before payment completed. send /buy to start again. if money left your account, tap support below with the order number.`;
    case 'cancelled':
      return `your latest order ${order.orderNo} (${label}) is cancelled. send /buy if you want to start again.`;
    case 'refunded':
      return `your latest order ${order.orderNo} (${label}) is refunded.`;
    default:
      return `your latest order is ${order.orderNo} (${label}), status ${order.status.replaceAll('_', ' ')}.`;
  }
}

/** One line for the model context block: current draft/order, never the invite code itself. */
export function conversationStateLine(c: Omit<ConversationContext, 'facts'>): string {
  const draft = c.draft
    ? `draft: ${productShortLabelForKey(c.draft.productKey)} selected, invite code ${c.draft.inviteCode ? 'saved' : 'not sent yet'}.`
    : 'draft: none.';
  const order = c.latestOrder
    ? `latest order: ${c.latestOrder.orderNo}, ${productShortLabelForKey(c.latestOrder.productKey, c.latestOrder.productLabel ?? undefined)}, kind ${productBehaviourForKey(c.latestOrder.productKey).kind}, status ${c.latestOrder.status}.`
    : 'latest order: none.';
  return `current state: ${draft} ${order}`;
}

export function conversationAnswer(userText: string, c: ConversationContext): ConversationAnswer | undefined {
  const t = norm(userText);
  if (!t || t.startsWith('/') || /\b(cancel|stop (the |my )?order)\b/.test(t)) return undefined;
  const products = enabledProducts(c.catalogue ?? DEFAULT_CATALOGUE);
  const buffs = products.filter((p) => p.kind === 'buff-invite');
  const priceLine = (buffs.length ? buffs : products).map((p) => `${p.shortLabel} ${naira(p.priceNgn)}`).join(' · ');
  const support = supportButton(c.facts, c.latestOrder?.orderNo);
  const choose = { text: 'choose buff', data: cb.catalogue };
  const setupBtn = { text: 'no Muse account yet?', data: cb.help('setup') };
  const ordersBtn = { text: 'my orders', data: cb.history(1) };
  const historyText = (c.history ?? []).map((h) => h.content.toLowerCase()).join('\n');
  const lastAssistant = [...(c.history ?? [])].reverse().find((h) => h.role === 'assistant')?.content.toLowerCase() ?? '';

  const codeLocation = () => ({
    topic: 'invite-code-location',
    text:
      `open your Muse app or account, go to the invite/referral section, and copy your 6-character invite code from there. send that code here, not your referral link or order number.` +
      draftLine(c.draft) +
      `\nno Muse account yet? ${MUSE_ACCOUNT_SETUP_TEXT}`,
    keyboard: [[choose, setupBtn]],
  });
  const setup = () => ({
    topic: 'setup',
    text:
      `no wahala. ${MUSE_ACCOUNT_SETUP_TEXT} after payment the tokens land on that same account.` +
      draftLine(c.draft),
    keyboard: [[choose, setupBtn]],
  });

  // Follow-ups first: they only make sense against the previous turn/current state.
  if (/^(where exactly|where precisely|which section|where in the app|where do i tap|i can'?t find it|i cant find it|not seeing it|i don'?t see it|i no see am|e no dey there)[?.! ]*$/.test(t)) {
    if (/invite|referral|6-character|six digit|code/.test(lastAssistant + historyText)) return codeLocation();
    if (/tunnelbear|mexico|muse\.ai|account/.test(lastAssistant + historyText)) return setup();
  }
  if (/^(what next|and then|then what|next step|what do i do now|so what now|okay then|ok then)[?.! ]*$/.test(t)) {
    if (c.latestOrder && ['paid', 'fulfilling', 'partial', 'delivered', 'needs_attention'].includes(c.latestOrder.status)) {
      return { topic: 'order-status', text: orderState(c.latestOrder), keyboard: [[ordersBtn, support]] };
    }
    if (c.draft?.inviteCode) {
      return { topic: 'next-step', text: `your ${productShortLabelForKey(c.draft.productKey)} and invite code are saved. next is tap continue to pay on the draft card and complete the Bachs checkout.`, keyboard: [[choose, support]] };
    }
    if (c.draft) return codeLocation();
    if (/invite|referral|code/.test(lastAssistant)) {
      return { topic: 'next-step', text: `copy that 6-character code, choose a buff here, send the code, then pay. prices: ${priceLine}.`, keyboard: [[choose, setupBtn]] };
    }
    if (/tunnelbear|mexico|muse\.ai/.test(lastAssistant)) return setup();
    return { topic: 'next-step', text: `choose a buff, send your 6-character Muse invite code, then pay. prices: ${priceLine}.`, keyboard: [[choose, setupBtn]] };
  }
  if (/^(i have (an? )?account( already)?|i already have (an? )?account|yes i have one|i get account)[?.! ]*$/.test(t)) {
    return {
      topic: 'has-account',
      text: `perfect, you do not need TunnelBear setup. open Muse, go to invite/referral, copy your 6-character invite code, choose a buff here and send the code.` + draftLine(c.draft),
      keyboard: [[choose]],
    };
  }
  if (/^(i (don'?t|do not|no) have (an? )?account|no account( yet)?|i never get account)[?.! ]*$/.test(t)) return setup();

  // Wrong/changed code before generic code-location wording.
  if (/\b(wrong|incorrect|mistake|change|replace|edit)\b.{0,30}\b(code|invite)\b|\b(code|invite)\b.{0,30}\b(wrong|incorrect|mistake)\b/.test(t)) {
    if (c.latestOrder && ['paid', 'fulfilling', 'partial', 'delivered', 'needs_attention'].includes(c.latestOrder.status)) {
      return {
        topic: 'wrong-code-paid',
        text: `that order is already ${c.latestOrder.status.replaceAll('_', ' ')}, so i cannot safely change its invite code here. tap support now with order ${c.latestOrder.orderNo} so it can be checked before anything else happens.`,
        keyboard: [[support, ordersBtn]],
        notifySupport: true,
      };
    }
    return {
      topic: 'wrong-code-draft',
      text: `send the correct 6-character Muse invite code here on its own and i'll replace the saved one on your draft. copy it from Muse invite/referral, not from a referral link.`,
      keyboard: [[setupBtn, support]],
    };
  }
  if (/\b(code|invite)\b.{0,35}\b(not working|invalid|rejected|not accepted|no dey work|doesn'?t work)\b|\binvalid code\b/.test(t)) {
    return {
      topic: 'invalid-code',
      text: `check it is exactly 6 letters/numbers from your own Muse invite/referral section, with no spaces. do not send a referral link, order number or someone else's code. send the correct code here on its own and i'll save it.` + draftLine(c.draft),
      keyboard: [[setupBtn, support]],
    };
  }

  // The screenshot case and variants. This must beat referral/invite handling.
  if (
    /\b(six|6)[ -]?(digit|character|letter|chars?)\b/.test(t) ||
    /\b(where|how|which section|find|get|see|locate|copy)\b.{0,45}\b(invite code|referral code|my code|the code)\b/.test(t) ||
    /\b(invite code|referral code)\b.{0,35}\b(where|find|get|see|locate|copy)\b/.test(t) ||
    /^(where is|where'?s|show me) (my |the )?(invite )?code[?.! ]*$/.test(t)
  ) return codeLocation();

  // Setup / no account / VPN / country. Deterministic, with the full Mexico route.
  if (isMuseAccountSetupQuestion(t)) return setup();

  // Order status / delivery / token reflected. A named GP number is left to show_order.
  if (!/\bgp-?\s?\d{3,7}\b/.test(t) && /\b(order status|status of my order|where is my order|where'?s my order|my order|delivery status|where is my delivery|when will (it|my|the|tokens?).{0,25}(arrive|land|reflect|deliver)|how long.{0,30}(delivery|deliver|reflect|fund|take)|token(s)? (not |never )?(reflected|landed|received)|not reflected|haven'?t received|didn'?t receive|never received|i no see (the )?token|balance (not|never) (changed|updated))\b/.test(t)) {
    const extra = c.latestOrder?.status === 'delivered' && productBehaviourForKey(c.latestOrder.productKey).deliveryMode === 'invite-topup'
      ? ' if your Muse balance still has not changed, tap support with the order number and do not pay again.'
      : '';
    return { topic: 'order-status', text: orderState(c.latestOrder) + extra, keyboard: [[ordersBtn, support]], notifySupport: /\b(not reflected|haven'?t received|didn'?t receive|never received|balance (not|never))\b/.test(t) };
  }
  if (/\b(token reflected|tokens reflected|it reflected|has reflected|balance (has )?(changed|updated)|i (have )?seen (it|the token))\b/.test(t)) {
    return { topic: 'token-reflected', text: `nice one ✅ tap token reflected on the delivery card so i know it landed. enjoy your Muse tokens.`, keyboard: [[{ text: 'invite & earn 🎁', data: cb.invite }, ordersBtn]] };
  }

  // Payment.
  if (/\b(how (do|to|can) i pay|payment method|pay with|bachs|checkout|transfer|bank|card payment|paid already|i (have )?paid|payment (failed|pending|not|never)|money (has )?left|debited|charged)\b/.test(t)) {
    if (c.latestOrder && ['paid', 'fulfilling', 'partial', 'delivered'].includes(c.latestOrder.status)) {
      return { topic: 'payment-state', text: orderState(c.latestOrder), keyboard: [[ordersBtn, support]] };
    }
    if (c.latestOrder?.status === 'awaiting_payment' || c.latestOrder?.status === 'created') {
      return { topic: 'payment-state', text: orderState(c.latestOrder) + ' payment is completed on the secure Bachs checkout page from that card.', keyboard: [[ordersBtn, support]] };
    }
    if (c.draft && !c.draft.inviteCode) {
      return { topic: 'payment-next', text: `first send your 6-character Muse invite code here. after i save it, tap continue to pay and complete the secure Bachs checkout. your selected ${productShortLabelForKey(c.draft.productKey)} stays saved.`, keyboard: [[setupBtn, support]] };
    }
    if (c.draft?.inviteCode) {
      return { topic: 'payment-next', text: `your ${productShortLabelForKey(c.draft.productKey)} and invite code are saved. tap continue to pay on the draft card, then complete the secure Bachs checkout.`, keyboard: [[choose, support]] };
    }
    return { topic: 'payment-how', text: `choose a buff, send your 6-character Muse invite code, then tap continue to pay. payment happens on the secure Bachs checkout page. prices: ${priceLine}.`, keyboard: [[choose, setupBtn]] };
  }

  // Refunds/policy.
  if (/\b(refund|money back|warranty|replace|replacement|expire|expiry|expired tokens?|tokens? expire)\b/.test(t)) {
    const buff = !c.latestOrder || productBehaviourForKey(c.latestOrder.productKey).deliveryMode === 'invite-topup';
    return {
      topic: 'policy',
      text: buff
        ? `buff has no warranty and no refund once tokens are added to your account, and there is no replacement link because delivery goes straight to your own Muse account. if payment succeeded but tokens did not reflect, tap support right away with your order number so delivery can be checked.`
        : `there is no warranty and no refund. if delivery failed or did not arrive, tap support right away with your order number so it can be checked.`,
      keyboard: [[support, ordersBtn]],
    };
  }

  // Referral earning, distinct from Muse invite code.
  if (/\b(refer|referral|invite friends?|invite people|earn|free buff|free bundle)\b/.test(t) && !/\binvite code\b/.test(t)) {
    return {
      topic: 'referral',
      text: `tap invite & earn below to get your samkiel subs referral link and see your progress. friends who buy through it count toward a free Muse 1B bundle. this is different from your 6-character Muse invite code, which is where buff tokens are sent.`,
      keyboard: [[{ text: 'invite & earn 🎁', data: cb.invite }, choose]],
    };
  }

  // Prices / product facts / how it works.
  if (/\b(how much|price|prices|cost|amount|naira|hw much|wetin be.*price)\b/.test(t)) {
    return { topic: 'price', text: `buff to your own Muse account: ${priceLine}. choose one, send your 6-character invite code, then pay. new Muse accounts can receive max 3B total.`, keyboard: [[choose, setupBtn]] };
  }
  if (/\b(max|maximum|limit|more than 3b|above 3b|new account.{0,25}(how many|limit|max))\b/.test(t)) {
    return { topic: 'limit', text: `new Muse accounts created on or after 16 december 2026 can receive max 3B total, so buff 3B is the biggest safe choice here. older accounts may have a higher invite limit, but this shop currently sells 1B, 2B and 3B.`, keyboard: [[choose, setupBtn]] };
  }
  if (/\b(how (does|do) (it|this) work|how it works|what (do|will) i get|what is (buff|this)|explain|how to buy)\b/.test(t)) {
    return {
      topic: 'how-it-works',
      text: `buff adds Muse tokens directly to your own account. choose ${priceLine}, send your 6-character invite code from Muse invite/referral, pay on Bachs, then check your Muse balance when i say done. no ready-made account and no delivery link for buff.`,
      keyboard: [[choose, setupBtn]],
    };
  }
  if (/\b(ready[- ]?made|new account for me|account login|username and password|otp login)\b/.test(t)) {
    return { topic: 'ready-made', text: `ready-made accounts are not offered right now. buff is the product here: tokens go to your own Muse account using your 6-character invite code. no account yet? ${MUSE_ACCOUNT_SETUP_TEXT}`, keyboard: [[choose, setupBtn]] };
  }

  // Support/human/problem, after specific topics above have had a chance to answer.
  if (/\b(support|human|real person|talk to someone|whatsapp|complain|complaint|problem|issue|not working|doesn'?t work|no dey work|help me)\b/.test(t)) {
    return {
      topic: 'support',
      text: `i can help here first: tell me if it is about your invite code, payment, or tokens not reflecting. for a human, tap whatsapp support below (${c.facts.supportLocal})${c.latestOrder ? ` and send order ${c.latestOrder.orderNo}` : ''}.`,
      keyboard: [[support, ordersBtn]],
      notifySupport: true,
    };
  }

  return undefined;
}
