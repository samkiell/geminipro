import { describe, expect, it } from 'vitest';
import { packMessages } from '../src/bot/telegram.js';
import {
  activationConfirm,
  catalogueCard,
  draftCard,
  historyList,
  helpHub,
  helpView,
  linksMessages,
  orderCard,
  reminderMessage,
  renderStatus,
  startMessage,
  summaryCard,
  summaryResolved,
  supportUrl,
  type StatusOrder,
} from '../src/bot/views.js';
import { DEFAULT_CATALOGUE } from '../src/catalogue.js';
import { HELP_TOPICS, POLICY_TEXT } from '../src/content/help.js';
import type { OrderStatus } from '../src/db/schema.js';
import { DEFAULT_OFFER_TEXT } from '../src/services/settings.js';
import { facts } from './helpers/telegram.js';

const order = {
  id: '11111111-2222-4333-8444-555555555555',
  orderNo: 'GP-1042',
  quantity: 2,
  unitPriceNgn: 3500,
  feeNgn: 0,
  amountNgn: 7000,
  checkoutUrl: 'https://sandbox-checkout.bachs.io/c/abc',
};
const statusOrder = (status: OrderStatus, paid = true): StatusOrder => ({
  orderNo: 'GP-1042',
  status,
  quantity: 2,
  amountNgn: 7000,
  createdAt: new Date('2026-10-26T13:00:00Z'),
  paidAt: paid ? new Date('2026-10-26T13:05:00Z') : null,
  deliveredAt: status === 'delivered' ? new Date('2026-10-26T13:06:00Z') : null,
});
const ALL_STATUSES: OrderStatus[] = [
  'created',
  'awaiting_payment',
  'paid',
  'fulfilling',
  'partial',
  'delivered',
  'expired',
  'needs_attention',
  'refunded',
  'cancelled',
];
const DASHES = /[–—]/;
const DATES = /\b\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w* \d{4}\b|\b20\d\d-\d\d-\d\d\b/i;

describe('buff catalogue and product cards', () => {
  it('catalogue is one line with buff buttons only', () => {
    const card = catalogueCard(DEFAULT_CATALOGUE);
    expect(card.text).toBe('choose your Muse buff:');
    expect(card.keyboard?.flat().map((b) => b.text)).toEqual(['buff 1B · ₦500', 'buff 2B · ₦900', 'buff 3B · ₦1,200']);
  });

  it('product card is short, then invite summary has continue to pay', () => {
    const product = DEFAULT_CATALOGUE[0]!;
    const before = draftCard({ quantity: 1, product, products: DEFAULT_CATALOGUE, unitPriceNgn: 500, totalNgn: 500, maxQuantity: 1, offerText: 'offer ending soon', facts });
    expect(before.text).toBe('buff 1B · ₦500\ntokens added to your own Muse account.\nsend your 6-character invite code, then tap continue.');
    expect(before.keyboard?.flat().map((b) => b.text)).toEqual(['✅ buff 1B · ₦500', 'buff 2B · ₦900', 'buff 3B · ₦1,200', 'where do i get the code?', 'continue · ₦500', 'cancel']);
    const after = draftCard({ quantity: 1, product, products: DEFAULT_CATALOGUE, unitPriceNgn: 500, totalNgn: 500, maxQuantity: 1, inviteCode: 'ABC123', facts });
    expect(after.text).toContain('invite code ABC123 saved ✅');
    // After code saved: buff options, continue to pay, cancel only. No code guide button.
    expect(after.keyboard?.flat().map((b) => b.text)).toEqual(['✅ buff 1B · ₦500', 'buff 2B · ₦900', 'buff 3B · ₦1,200', 'continue to pay · ₦500', 'cancel']);
    expect(after.text).not.toMatch(/ready|fee|offer ending/i);
  });
});

describe('summary card', () => {
  it('shows the breakdown and buttons without fee or offer text', () => {
    const card = summaryCard({ order, maxQuantity: 5, offerText: DEFAULT_OFFER_TEXT, facts });
    expect(card.text).toBe(
      [
        'Muse tokens',
        '\u20a63,500 each',
        'use VPN US/Canada. do not change account info or password. no warranty, no refund.',
      ].join('\n'),
    );
    expect(card.keyboard).toEqual([
      [
        { text: '\u2212', data: `q:${order.id}:1` },
        { text: '2', data: 'n' },
        { text: '+', data: `q:${order.id}:3` },
      ],
      // Order has checkoutUrl so it shows the direct pay button.
      [{ text: 'pay \u00b7 \u20a67,000', url: order.checkoutUrl }],
      [{ text: 'cancel', data: `x:${order.id}` }],
    ]);
    for (const row of card.keyboard ?? []) for (const b of row) if ('data' in b) expect(b.data.length).toBeLessThanOrEqual(64);
  });

  it('the stepper stops at 1 and at what is available', () => {
    const one = summaryCard({ order: { ...order, quantity: 1 }, maxQuantity: 5, offerText: 'x', facts });
    expect(one.keyboard?.[0]?.[0]).toEqual({ text: '\u2212', data: 'n' });
    const top = summaryCard({ order: { ...order, quantity: 5 }, maxQuantity: 5, offerText: 'x', facts });
    expect(top.keyboard?.[0]?.[2]).toEqual({ text: '+', data: 'n' });
  });

  it('with gross up the fee is in the total', () => {
    const card = summaryCard({
      order: { ...order, quantity: 1, feeNgn: 72, amountNgn: 3572 },
      maxQuantity: 5,
      offerText: 'x',
      facts: { ...facts, grossUp: true },
    });
    // §1: simplified copy deck, no fee breakdown line in draft card.
    expect(card.text).toContain('Muse tokens');
    expect(card.text).toContain('\u20a63,500 each');
    expect(card.text).not.toContain('+ fee');
    // Direct pay button since order has checkoutUrl.
    expect(card.keyboard?.[1]?.[0]?.text).toBe('pay \u00b7 \u20a63,572');
  });

  it('becomes paid, then delivered, in the same message with no buttons', () => {
    expect(summaryResolved(order, 'getting')).toEqual({ text: 'order GP-1042 \u00b7 2 bundles\n\u2705 paid, getting your bundles\u2026' });
    expect(summaryResolved(order, 'delivered')).toEqual({ text: 'order GP-1042 \u00b7 2 bundles\n\ud83c\udf89 delivered' });
    expect(summaryResolved({ ...order, quantity: 1 }, 'getting').text).toBe('order GP-1042 \u00b7 1 bundle\n\u2705 paid, getting your bundle\u2026');
    expect(summaryResolved(order, 'expired').text).toBe(
      'expired \u231b send /buy to start again. if you already paid, wait a minute, your delivery will still arrive.',
    );
    expect(summaryResolved(order, 'cancelled').text).toBe('cancelled');
    expect(summaryResolved(order, 'held').keyboard).toBeUndefined();
  });
});

describe('status message', () => {
  it('ticks the steps as the order moves', () => {
    expect(renderStatus(statusOrder('awaiting_payment', false), facts).text).toBe(
      [
        'order GP-1042',
        '✅ order created',
        '⏳ waiting for payment',
        '⬜ payment received',
        '⬜ getting your bundles',
        '⬜ delivered',
        'pay within 15 minutes.',
      ].join('\n'),
    );
    expect(renderStatus(statusOrder('fulfilling'), facts).text).toContain('✅ payment received\n⏳ getting your bundles\n⬜ delivered');
  });

  it('the delivered state is the receipt, in WAT', () => {
    const text = renderStatus(statusOrder('delivered'), facts).text;
    expect(text).toContain('✅ delivered');
    expect(text).toContain('receipt: 2 bundles · ₦7,000 paid');
    expect(text).toContain('paid 26 oct, 2:05pm wat');
  });

  it('renders every state in plain words, without dashes or buttons', () => {
    for (const status of ALL_STATUSES) {
      for (const paid of [true, false]) {
        const message = renderStatus(statusOrder(status, paid), facts);
        expect(message.text.startsWith('order GP-1042')).toBe(true);
        expect(message.text).not.toMatch(DASHES);
        expect(message.keyboard).toBeUndefined();
      }
    }
    expect(renderStatus(statusOrder('partial'), facts).text).toContain('part of your delivery is ready, the rest is being sorted');
    expect(renderStatus(statusOrder('needs_attention'), facts).text).toContain('needs a quick check by support');
    expect(renderStatus(statusOrder('needs_attention', false), facts).text).toContain("we're checking your payment");
    expect(renderStatus(statusOrder('expired', false), facts).text).toContain('payment window closed');
  });
});

describe('links messages', () => {
  it('one link: the fixed template with the link in a code block', () => {
    const [message, ...rest] = linksMessages({
      orderNo: 'GP-1042',
      quantity: 1,
      links: [{ number: 1, link: 'https://one.google.com/x' }],
      mode: 'first',
      remaining: 0,
      facts,
    });
    expect(rest).toEqual([]);
    expect(message?.html).toBe(true);
    expect(message?.text).toBe(
      [
        '🎉 order GP-1042 delivered',
        '🔑 tap to copy:',
        '<code>https://one.google.com/x</code>',
        'save this delivery now. do not share it.',
        '⚠️ activate right away.',
      ].join('\n'),
    );
    expect(message?.keyboard).toEqual([
      [
        { text: 'need help', url: supportUrl('2348087357158', 'GP-1042') },
        { text: 'invite & earn \ud83c\udf81', data: 'inv' },
      ],
    ]);
  });

  it('free referral link uses the reward header', () => {
    const [message] = linksMessages({
      orderNo: 'GP-999',
      quantity: 1,
      links: [{ number: 1, link: 'https://one.google.com/free' }],
      mode: 'first',
      remaining: 0,
      facts,
      isReward: true,
    });
    expect(message?.text).toContain('🎁 your free Muse bundle');
    expect(message?.text).toContain('<code>https://one.google.com/free</code>');
  });

  it('several links are numbered, escaped, and never shown as plain urls', () => {
    const [message] = linksMessages({
      orderNo: 'GP-1042',
      quantity: 3,
      links: [
        { number: 1, link: 'https://a.test/1?x=1&y=2' },
        { number: 3, link: 'https://a.test/<3>' },
      ],
      mode: 'first',
      remaining: 1,
      facts,
    });
    expect(message?.text).toContain('🔑 link 1 of 3, tap to copy:\n<code>https://a.test/1?x=1&amp;y=2</code>');
    expect(message?.text).toContain('🔑 link 3 of 3, tap to copy:\n<code>https://a.test/&lt;3&gt;</code>');
    expect(message?.text).toContain("the other delivery is being sorted, we'll send it here.");
    expect(message?.text.replace(/<code>[^<]*<\/code>/g, '')).not.toMatch(/https?:\/\//);
  });

  it('each open link gets its own activated button; closed links show as done, never as a link', () => {
    const [message] = linksMessages({
      orderNo: 'GP-1042',
      quantity: 3,
      links: [
        { number: 1, link: 'https://a.test/1', itemId: 'item-1', activatedAt: new Date('2026-10-26T13:00:00Z') },
        { number: 2, link: 'https://a.test/2', itemId: 'item-2' },
        { number: 3, link: 'https://a.test/3', itemId: 'item-3' },
      ],
      mode: 'again',
      remaining: 0,
      facts,
    });
    expect(message?.text).toContain('link 1 of 3: activated ✅ 26 oct, closed');
    expect(message?.text).not.toContain('https://a.test/1');
    expect(message?.text).toContain('🔑 link 2 of 3, tap to copy:\n<code>https://a.test/2</code>');
    expect(message?.text).toContain("save this delivery now. do not share it.");
    expect(message?.keyboard).toEqual([
      [
        { text: '\u2705 link 2 activated', data: 'v:item-2' },
        { text: '\u2705 link 3 activated', data: 'v:item-3' },
      ],
      [
        { text: 'need help', url: supportUrl('2348087357158', 'GP-1042') },
        { text: 'invite & earn \ud83c\udf81', data: 'inv' },
      ],
    ]);
    expect(message?.itemIds).toEqual(['item-1', 'item-2', 'item-3']);
  });

  it('a lone link has one button, and once activated the message says so', () => {
    const open = linksMessages({ orderNo: 'GP-7', quantity: 1, links: [{ number: 1, link: 'https://a.test/x', itemId: 'i' }], mode: 'first', remaining: 0, facts });
    expect(open[0]?.text).toContain("once saved, tap ✅ below and i'll close it here.");
    expect(open[0]?.keyboard?.[0]).toEqual([{ text: "✅ i've activated it", data: 'v:i' }]);

    const closed = linksMessages({
      orderNo: 'GP-7',
      quantity: 1,
      links: [{ number: 1, link: 'https://a.test/x', itemId: 'i', activatedAt: new Date('2026-10-26T13:00:00Z') }],
      mode: 'again',
      remaining: 0,
      facts,
    });
    expect(closed[0]?.text).toBe('order GP-7\nthis delivery is saved and closed ✅\nactivated ✅ 26 oct, closed.\nenjoy your Muse tokens!');
    expect(closed[0]?.keyboard?.flat().map((b) => b.text)).toEqual(['need help', 'invite & earn \ud83c\udf81']);
    expect(activationConfirm('i', undefined)).toEqual([
      [{ text: 'yes, it is activated. close it', data: 'v:y:i' }],
      [{ text: 'not yet', data: 'v:n:i' }],
    ]);
  });

  it('replacement links are named as such', () => {
    const [message] = linksMessages({ orderNo: 'GP-7', quantity: 1, links: [{ number: 2, link: 'https://a.test/r', itemId: 'r' }], mode: 'replacement', remaining: 0, facts });
    expect(message?.text).toContain('replacement for order GP-7 ✅\nyour delivery, tap to copy:\n🔑 replacement link, tap to copy:\n<code>https://a.test/r</code>');
    expect(message?.keyboard?.[0]).toEqual([{ text: '✅ replacement link activated', data: 'v:r' }]);
  });

  it('packs blocks into messages under the limit without splitting a block', () => {
    const blocks = Array.from({ length: 12 }, (_, i) => `${i}:${'x'.repeat(900)}`);
    const parts = packMessages(blocks);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(4000);
    expect(parts.join('\n').split('\n')).toEqual(blocks);
  });
});

describe('history and order card', () => {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    id: `00000000-0000-4000-8000-00000000000${i}`,
    orderNo: `GP-10${40 + i}`,
    quantity: i + 1,
    status: 'delivered' as const,
    createdAt: new Date('2026-10-26T12:00:00Z'),
    paidAt: new Date('2026-10-26T12:00:00Z'),
  }));

  it('lists orders as buttons with prev and next', () => {
    const view = historyList({ orders: rows, page: 2, hasNext: true });
    expect(view.keyboard?.[0]).toEqual([{ text: 'GP-1040 · 1 bundle · 26 oct · delivered ✅', data: `o:${rows[0]?.id}:2` }]);
    expect(view.keyboard?.at(-1)).toEqual([
      { text: '‹ newer', data: 'h:1' },
      { text: 'older ›', data: 'h:3' },
    ]);
  });

  it('empty history offers to buy', () => {
    expect(historyList({ orders: [], page: 1, hasNext: false })).toEqual({
      text: "you haven't bought anything yet. tap below to choose a bundle.",
      keyboard: [[{ text: 'choose bundle', data: 'cat' }]],
    });
  });

  it('the order card offers links only while some are still open', () => {
    const base = { ...statusOrder('delivered'), id: order.id, checkoutUrl: null };
    const withLinks = orderCard({ order: base, page: 2, openLinks: 1, facts });
    expect(withLinks.keyboard?.flat().map((b) => b.text)).toEqual(['show my delivery', 'need help on whatsapp', '‹ back to my orders']);
    expect(withLinks.keyboard?.at(-1)?.[0]).toEqual({ text: '‹ back to my orders', data: 'h:2' });
    const allClosed = orderCard({ order: base, page: 1, openLinks: 0, activatedLinks: 2, facts });
    expect(allClosed.keyboard?.flat().map((b) => b.text)).not.toContain('show my delivery');
    expect(allClosed.text).toContain('activated: 2 bundles ✅ (closed)');
  });

  it('a fully activated order says so in history', () => {
    const view = historyList({ orders: [{ ...rows[0]!, activatedConfirmedAt: new Date() }], page: 1, hasNext: false });
    expect(view.keyboard?.[0]?.[0]?.text).toBe('GP-1040 · 1 bundle · 26 oct · activated ✅');
  });
});

describe('help, start, support, reminder', () => {
  it('the hub links every topic, my orders and support', () => {
    const hub = helpHub(facts);
    const labels = hub.keyboard?.flat().map((b) => b.text) ?? [];
    for (const topic of HELP_TOPICS) expect(labels).toContain(topic.label);
    expect(labels).toEqual(expect.arrayContaining(['my orders', 'support']));
  });

  it('no help page, start message or card ever states a date, and none uses dashes', () => {
    const texts = [
      ...HELP_TOPICS.map((t) => helpView(t.page, facts, DEFAULT_OFFER_TEXT).text),
      startMessage('Sam', facts, DEFAULT_OFFER_TEXT).text,
      summaryCard({ order, maxQuantity: 5, offerText: DEFAULT_OFFER_TEXT, facts }).text,
      POLICY_TEXT,
    ];
    for (const text of texts) {
      expect(text).not.toMatch(DATES);
      expect(text).not.toMatch(DASHES);
      expect(text).not.toMatch(/29 oct/i);
    }
    expect(helpView('offer', facts, 'last few links left').text).toContain('🔥 last few links left.');
  });

  it('the setup guide covers TunnelBear Mexico and returning for buff', () => {
    const setup = helpView('setup', facts, DEFAULT_OFFER_TEXT);
    expect(setup.text).toContain('download TunnelBear and connect to Mexico');
    expect(setup.text).toContain('keep VPN on while creating your account, go to muse.ai, tap join / log in and create your Muse account');
    expect(setup.text).toContain('6-character invite/referral code');
    expect(setup.text).toContain('come back here, choose a buff');
    expect(setup.keyboard?.flat().map((b) => b.text)).toContain('choose bundle');
  });

  it('the policy is buff only with no warranty or refund', () => {
    expect(POLICY_TEXT).toContain('no warranty, no refund');
    expect(POLICY_TEXT).not.toContain('VPN');
    expect(helpView('policy', facts, 'x').text).not.toMatch(/ready-made|vpn|\+ fee/i);
  });

  it('support links open whatsapp with the order number filled in', () => {
    expect(supportUrl('2348087357158', 'GP-1042')).toBe(
      'https://wa.me/2348087357158?text=hi%2C%20i%20need%20help%20with%20order%20GP-1042',
    );
    expect(supportUrl('2348087357158')).toBe('https://wa.me/2348087357158?text=hi%2C%20i%20need%20help');
  });

  it('the activation reminder asks with two buttons', () => {
    expect(reminderMessage({ id: order.id, orderNo: 'GP-1042', quantity: 1 })).toEqual({
      text: "did you save your Muse delivery? order GP-1042\nif yes, tap below and i'll close it here.",
      keyboard: [
        [
          { text: 'yes, activated ✅', data: `a:y:${order.id}` },
          { text: 'i need help', data: `a:h:${order.id}` },
        ],
      ],
    });
  });
});
