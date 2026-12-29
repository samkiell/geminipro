import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Bot, Context } from 'grammy';
import type { Db } from '../db/client.js';
import { events, orderItems, orders, users, type Order } from '../db/schema.js';
import { latestLeads } from '../services/leads.js';
import type { Notify } from '../services/notifier.js';
import { findOrderByNo, recordLinkMessage, reservedUnits } from '../services/orders.js';
import type { ResellerClient } from '../services/reseller.js';
import { activeProof, addProof, MAX_PROOF, removeProof, type Proof } from '../services/proof.js';
import { getOfferText, isOperatorPaused, isPaused, setOfferText, setPaused } from '../services/settings.js';
import { referralStats } from '../services/referrals.js';
import { blocksHtml, salesStats, statsBlocks } from '../services/stats.js';
import type { Logger } from '../util/logger.js';
import type { Flows } from './flows.js';
import { escapeHtml, type Keyboard, type OutMessage, type TelegramPort } from './telegram.js';
import { linksMessages, naira, watDateTime, type UiFacts } from './views.js';
import {
  buffBForKey, maskInviteCode, productBehaviourForKey, productShortLabelForKey, type CatalogueProduct,
} from '../catalogue.js';
import type { UnicodesSupplier } from '../suppliers/unicodes.js';

// Admin commands (docs/PRD.md 8.8), only for ADMIN_TELEGRAM_IDS. For anyone else these commands
// do not exist: they fall through to the buyer side, which answers like any unknown command.
// Everything is also reachable from the /admin panel; actions that need a value ask for a reply.

export interface AdminDeps {
  db: Db;
  port: TelegramPort;
  logger: Logger;
  facts: UiFacts;
  adminIds: number[];
  reseller: Pick<ResellerClient, 'getBalance' | 'getProduct' | 'createOrder'>;
  productId: number;
  /** Buff supplier (Unicodes). Balance view is dynamic per enabled product kind. */
  unicodes?: Pick<UnicodesSupplier, 'configured' | 'buffBalance'>;
  catalogue?: CatalogueProduct[];
  flows: Pick<Flows, 'orderChanged'>;
  notify: Notify;
  /** Shows the album's photos above /proofs. */
  proof?: Pick<Proof, 'showAll'>;
}

const PANEL_TEXT = [
  'admin panel. tap a button, or type a command:',
  '/order GP-1042 · /resend GP-1042 · /replace GP-1042 (link products only)',
  '/offertext <text> · /pause · /resume',
  '/stats · /balance · /allorders · /leads · /proofs',
].join('\n');
const PANEL: Keyboard = [
  [
    { text: 'balance', data: 'ad:p:balance' },
    { text: 'stats', data: 'ad:p:stats' },
  ],
  [
    { text: 'all orders', data: 'ad:p:orders' },
    { text: 'find an order', data: 'ad:ask:order' },
  ],
  [
    { text: 'leads', data: 'ad:p:leads' },
    { text: 'offer text', data: 'ad:p:offer' },
  ],
  [{ text: 'proof screenshots', data: 'ad:p:proofs' }],
  [
    { text: 'pause sales', data: 'ad:p:pause' },
    { text: 'resume sales', data: 'ad:p:resume' },
  ],
];
const BACK: Keyboard = [[{ text: '‹ panel', data: 'ad:p:home' }]];

// Prompts that open the reply box; the admin's reply is matched back to them by their text.
const ASK = {
  order: 'find an order: reply to this message with its number, like GP-1042.',
  offer: 'new offer line: reply to this message with the text. no dates.',
};

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const DATE_LIKE = new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+${MONTH}\\b|\\b${MONTH}\\s+\\d{1,2}\\b|\\b\\d{1,2}/\\d{1,2}\\b|\\b20\\d{2}\\b`, 'i');

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function plainSupplierError(err: unknown): string {
  const e = err as { code?: unknown; message?: unknown };
  if (e.code === 'invalid_api_key') return 'api key rejected. check the key on Render.';
  if (e.code === 'not_configured') return 'not configured.';
  const msg = String(e.message ?? err ?? 'unknown error');
  // Never echo anything key-shaped.
  return msg.replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[redacted]').slice(0, 160);
}

export function registerAdmin(bot: Bot, deps: AdminDeps): void {
  const { db, port } = deps;
  const admin = bot.filter((ctx): ctx is Context & { from: NonNullable<Context['from']> } =>
    ctx.from !== undefined && deps.adminIds.includes(ctx.from.id),
  );
  const reply = (ctx: Context, message: OutMessage) => port.send(ctx.chat?.id ?? 0, message);

  // ------------------------------------------------------------ views

  async function balanceView(): Promise<string> {
    const paused = await isPaused(db).catch(() => false);
    const enabled = (deps.catalogue ?? []).filter((p) => p.enabled);
    const wantBuff = enabled.some((p) => p.kind === 'buff-invite') || (!enabled.length && Boolean(deps.unicodes?.configured()));
    const wantLink = !deps.catalogue || enabled.some((p) => p.kind === 'ready-account');
    const lines: string[] = [];
    if (wantBuff) {
      if (!deps.unicodes?.configured()) {
        lines.push('unicodes (buff): not configured. set UNICODES_API_KEY on Render.');
      } else {
        try {
          const b = await deps.unicodes.buffBalance();
          const usdt = b.balanceUsdt < 1 ? b.balanceUsdt.toFixed(4) : b.balanceUsdt.toFixed(2);
          const rate = b.idrPerUsdt ? `Rp${Math.round(b.idrPerUsdt).toLocaleString('en-US')}/USDT` : 'rate n/a';
          const rateNote = b.usdtRateSource === 'unicodes-api'
            ? 'from Unicodes API'
            : b.usdtRateSource === 'frankfurter-live'
              ? `rate ${rate}, Frankfurter ECB USD/IDR${b.usdtRateDate ? ` ${b.usdtRateDate}` : ''}, USDT≈USD`
              : `approx rate ${rate}, ECB ${b.usdtRateDate ?? '28 Dec 2026'}, live rate unavailable, USDT≈USD`;
          lines.push(
            `unicodes balance: Rp${b.balanceIdr.toLocaleString('en-US')} (IDR)`,
            `approx USDT: ~${usdt} USDT (${rateNote})`,
            `buff price: Rp${b.buffPriceIdr.toLocaleString('en-US')} per 1B${b.priceLive ? '' : ' (documented price, live price unavailable)'}`,
            `buffs left: about ${b.buffsLeft}B`,
          );
        } catch (err) {
          lines.push(`unicodes balance unavailable: ${plainSupplierError(err)}`);
        }
      }
    }
    if (wantLink) {
      try {
        const [balance, product, reserved] = await Promise.all([
          deps.reseller.getBalance(),
          deps.reseller.getProduct(deps.productId),
          reservedUnits(db),
        ]);
        const covers = product.priceCents > 0 ? Math.floor(balance.balanceCents / product.priceCents) : 0;
        lines.push(
          `link reseller balance: $${(balance.balanceCents / 100).toFixed(2)} (covers ${covers} links at $${(product.priceCents / 100).toFixed(2)})`,
          `stock: ${product.stock}${product.inStock ? '' : ' (out of stock)'}`,
          `links promised to open orders: ${reserved}`,
          `links you can still sell: ${Math.max(0, Math.min(covers, product.stock) - reserved)}`,
        );
      } catch (err) {
        lines.push(`link reseller balance unavailable: ${plainSupplierError(err)}`);
      }
    }
    if (!lines.length) lines.push('no supplier balance to show: no enabled products configured.');
    lines.push(`sales: ${paused ? 'paused' : 'on'}`);
    return lines.join('\n');
  }

  async function statsView(): Promise<OutMessage> {
    const [s, refs] = await Promise.all([salesStats(db), referralStats(db)]);
    // Referral reward cost is a link-product figure; only ask that reseller when rewards exist.
    const priceCents = refs.rewardsGranted > 0
      ? await deps.reseller.getProduct(deps.productId).then((p) => p.priceCents).catch(() => undefined)
      : undefined;
    return { text: `<b>stats</b> · ${escapeHtml(watDateTime(new Date()))}\n${blocksHtml(statsBlocks(s, refs, priceCents))}`, html: true };
  }

  /** The last 10 paid orders, each a button that opens it. */
  async function ordersView(): Promise<OutMessage> {
    const rows = await db
      .select({ order: orders, username: users.username })
      .from(orders)
      .leftJoin(users, eq(users.telegramId, orders.telegramId))
      .where(isNotNull(orders.paidAt))
      .orderBy(desc(orders.createdAt))
      .limit(10);
    if (rows.length === 0) return { text: 'no paid orders yet.', keyboard: BACK };
    const status = (o: Order) => `${o.status.replace('_', ' ')}${o.activatedConfirmedAt ? `, ${productBehaviourForKey(o.productKey).confirmationLabel}` : ''}`;
    return {
      text: [
        'last 10 paid orders. tap one to open it.',
        ...rows.map(
          ({ order: o, username }) =>
            `${o.orderNo} · ${productShortLabelForKey(o.productKey, o.productLabel)} · ${naira(o.amountNgn)} · ${status(o)} · ${username ? `@${username}` : o.telegramId} · ${watDateTime(o.createdAt)}`,
        ),
      ].join('\n'),
      keyboard: [...rows.map(({ order: o }) => [{ text: `${o.orderNo} · ${status(o)}`, data: `ad:o:${o.id}` }]), ...BACK],
    };
  }

  async function leadsView(): Promise<string> {
    const rows = await latestLeads(db, 10);
    if (rows.length === 0) return 'no leads yet.';
    return rows
      .map((l) => `${l.username ? `@${l.username}` : l.telegramId}: ${l.summary} · ${watDateTime(l.createdAt)}`)
      .join('\n');
  }

  /** The album by id (ids never shift when one is removed), with a remove button for each. */
  async function proofsView(note?: string): Promise<OutMessage> {
    const items = await activeProof(db);
    const head = note ? [note] : [];
    if (items.length === 0) {
      return { text: [...head, 'no proof screenshots yet. send /addproof, then the screenshots as photos.'].join('\n'), keyboard: BACK };
    }
    return {
      text: [
        ...head,
        `proof album (${items.length} of ${MAX_PROOF}), in order:`,
        ...items.map((p) => `#${p.id} ${p.key.startsWith('tg:') ? 'sent in telegram' : p.key}${p.fileId ? '' : ' (not uploaded yet)'}`),
        'tap one to remove it, or send /delproof <id>. add more with /addproof.',
      ].join('\n'),
      keyboard: [...items.map((p) => [{ text: `🗑 remove #${p.id}`, data: `ad:pd:${p.id}` }]), ...BACK],
    };
  }

  /** /proofs: the photos themselves (each captioned #id), then the list with remove buttons. */
  async function showProofs(chat: number): Promise<number> {
    try {
      return (await deps.proof?.showAll(chat)) ?? 0;
    } catch (err) {
      deps.logger.warn({ err: (err as Error).message }, 'proof album not shown to admin');
      return 0;
    }
  }

  async function deleteProof(id: number): Promise<OutMessage> {
    const removed = Number.isInteger(id) && id > 0 ? await removeProof(db, id) : undefined;
    return proofsView(removed ? `removed #${id}.` : `there is no screenshot #${id}.`);
  }

  async function offerView(): Promise<OutMessage> {
    return {
      text: `offer line: "${await getOfferText(db)}"\nchange it with the button or /offertext <text> (no dates).`,
      keyboard: [[{ text: 'change offer text', data: 'ad:ask:offer' }], ...BACK],
    };
  }

  /** One order, dynamic by product kind. Link values are never shown here. */
  async function orderView(order: Order): Promise<OutMessage> {
    const behaviour = productBehaviourForKey(order.productKey);
    const [user] = await db.select().from(users).where(eq(users.telegramId, order.telegramId));
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.idx));
    const confirmed = order.activatedConfirmedAt || items.some((i) => i.activatedAt);
    const lines: string[] = [
      `${order.orderNo} · ${order.status.replace('_', ' ')}${confirmed ? ` · ${behaviour.confirmationLabel} ✅` : ''}`,
      `buyer: ${user?.username ? `@${user.username}` : (user?.firstName ?? '')} (${order.telegramId})${user?.blocked ? ' · blocked the bot' : ''}`,
    ];
    const keyboard: Keyboard = [];
    if (behaviour.deliveryMode === 'invite-topup') {
      const buffB = buffBForKey(order.productKey) * order.quantity;
      lines.push(
        `product: ${productShortLabelForKey(order.productKey, order.productLabel)} · ${buffB}B tokens · ${naira(order.amountNgn)}`,
        `invite code: ${maskInviteCode(order.inviteCode) ?? 'not sent yet'}`,
      );
      for (const i of items) {
        lines.push(
          `supplier order: ${i.resellerOrderCode ?? 'not created yet'} · ${i.status}` +
          `${i.deliveredAt ? ', delivered' : ''}` +
          `${i.activatedAt ? `, token reflected ${watDateTime(i.activatedAt)}` : ''}` +
          `${i.error ? ` (${i.error})` : ''}`,
        );
      }
      if (items.some((i) => i.activationLink)) {
        keyboard.push([{ text: 'resend delivery to buyer', data: `ad:resend:${order.id}` }]);
      }
    } else {
      lines.push(
        `product: ${productShortLabelForKey(order.productKey, order.productLabel)} · ${order.quantity} ${plural(order.quantity, behaviour.unitSingular, behaviour.unitPlural)} · ${naira(order.amountNgn)}`,
      );
      for (const i of items) {
        lines.push(
          `link ${i.idx + 1}${i.idx >= order.quantity ? ' (replacement)' : ''}: ${i.status}` +
          `${i.deliveredAt ? ', delivered' : ''}` +
          `${i.activatedAt ? `, activated ${watDateTime(i.activatedAt)}` : ''}` +
          `${i.error ? ` (${i.error})` : ''}`,
        );
      }
      if (items.some((i) => i.activationLink)) {
        keyboard.push([
          { text: 'resend to buyer', data: `ad:resend:${order.id}` },
          { text: 'send me the links', data: `ad:links:${order.id}` },
        ]);
      }
      if (order.paidAt && behaviour.supportsReplacement) {
        keyboard.push([{ text: 'replace a link', data: `ad:replace:${order.id}` }]);
      }
    }
    lines.push(
      `ordered ${watDateTime(order.createdAt)}${order.paidAt ? ` · paid ${watDateTime(order.paidAt)}` : ''}${order.deliveredAt ? ` · delivered ${watDateTime(order.deliveredAt)}` : ''}`,
      ...(order.error ? [`error: ${order.error}`] : []),
      ...(order.checkoutId ? [`checkout: ${order.checkoutId}`] : []),
    );
    keyboard.push([
      { text: '‹ all orders', data: 'ad:p:orders' },
      { text: '‹ panel', data: 'ad:p:home' },
    ]);
    return { text: lines.join('\n'), keyboard };
  }

  async function orderFromArg(ctx: Context, arg: string): Promise<Order | undefined> {
    const order = await findOrderByNo(db, arg);
    if (!order) await reply(ctx, { text: arg.trim() ? `no order ${arg.trim()}.` : 'which order? for example /order GP-1042' });
    return order;
  }

  // ------------------------------------------------------------ actions

  /**
   * Sends the order's open links (bought ones not yet delivered too) to the buyer again. Links the
   * buyer marked activated are closed and never resent.
   */
  async function resend(order: Order): Promise<string> {
    const items = await db
      .select()
      .from(orderItems)
      .where(and(eq(orderItems.orderId, order.id), isNotNull(orderItems.activationLink)))
      .orderBy(asc(orderItems.idx));
    const behaviour = productBehaviourForKey(order.productKey);
    if (items.length === 0) return behaviour.deliveryMode === 'invite-topup'
      ? `${order.orderNo} has no delivery yet.`
      : `${order.orderNo} has no links yet.`;
    const open = behaviour.deliveryMode === 'invite-topup' ? items : items.filter((i) => !i.activatedAt);
    if (open.length === 0) return `every link of ${order.orderNo} is activated and closed. nothing to resend.`;
    const parts = linksMessages({
      orderNo: order.orderNo,
      quantity: order.quantity,
      links: open.map((i) => ({ number: i.idx + 1, link: i.activationLink as string, itemId: i.id })),
      mode: 'again',
      remaining: Math.max(0, order.quantity - items.filter((i) => i.idx < order.quantity).length),
      facts: deps.facts, productLabel: order.productLabel, productKey: order.productKey,
    });
    try {
      for (const part of parts) await recordLinkMessage(db, part.itemIds, await port.send(order.telegramId, part));
    } catch (err) {
      return `could not send to the buyer: ${(err as Error).message}`;
    }
    // Everything ordered is now delivered: close out an order that was stuck on delivery.
    if (items.filter((i) => i.idx < order.quantity).length === order.quantity) {
      await db
        .update(orders)
        .set({ status: 'delivered', deliveredAt: sql`coalesce(${orders.deliveredAt}, now())`, error: null })
        .where(and(eq(orders.id, order.id), isNotNull(orders.paidAt), inArray(orders.status, ['needs_attention', 'partial', 'paid'])));
    }
    await db.update(users).set({ blocked: false }).where(eq(users.telegramId, order.telegramId));
    deps.flows.orderChanged(order.id);
    const closed = items.length - open.length;
    if (behaviour.deliveryMode === 'invite-topup') return `resent delivery for ${order.orderNo} (${productShortLabelForKey(order.productKey, order.productLabel)}) to the buyer.`;
    return `sent ${open.length} ${plural(open.length, 'link', 'links')} of ${order.orderNo} to the buyer.${
      closed > 0 ? ` ${closed} activated (closed) ${plural(closed, 'was', 'were')} not resent.` : ''
    }`;
  }

  /**
   * Buys one more link through the normal reseller path, sends it to the buyer and records it.
   * The key comes from the admin's command or confirm button, so a repeat can never buy twice.
   */
  async function replace(order: Order, requestKey: string): Promise<string> {
    if (!productBehaviourForKey(order.productKey).supportsReplacement) {
      return `${order.orderNo} is ${productShortLabelForKey(order.productKey, order.productLabel)}: no link to replace. use /resend ${order.orderNo} to resend the delivery message.`;
    }
    if (!order.paidAt) return `${order.orderNo} is not paid.`;
    const idempotencyKey = `${order.id}-r-${requestKey}`;
    let bought: { orderCode: string; value: string };
    try {
      bought = await deps.reseller.createOrder(order.supplierProductId ?? deps.productId, idempotencyKey);
    } catch (err) {
      return `could not buy a replacement: ${(err as Error).message}`;
    }
    const [{ next } = { next: order.quantity }] = await db
      .select({ next: sql<number>`greatest(coalesce(max(${orderItems.idx}) + 1, 0), ${order.quantity})::int` })
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));
    const [item] = await db
      .insert(orderItems)
      .values({
        orderId: order.id,
        idx: next,
        idempotencyKey,
        status: 'completed',
        resellerOrderCode: bought.orderCode,
        activationLink: bought.value,
      })
      .onConflictDoNothing()
      .returning({ id: orderItems.id, idx: orderItems.idx });
    if (!item) return `that replacement for ${order.orderNo} was already bought. use /resend ${order.orderNo} if the buyer did not get it.`;
    await db.insert(events).values({
      kind: 'replacement',
      ref: order.id,
      payload: { orderNo: order.orderNo, idx: item.idx, orderCode: bought.orderCode },
    });
    const [message] = linksMessages({
      orderNo: order.orderNo,
      quantity: order.quantity,
      links: [{ number: item.idx + 1, link: bought.value, itemId: item.id }],
      mode: 'replacement',
      remaining: 0,
      facts: deps.facts, productLabel: order.productLabel, productKey: order.productKey,
    });
    try {
      if (message) await recordLinkMessage(db, message.itemIds, await port.send(order.telegramId, message));
    } catch (err) {
      return `bought a replacement for ${order.orderNo} but could not send it: ${(err as Error).message}. use "send me the links".`;
    }
    deps.logger.info({ orderId: order.id, orderCode: bought.orderCode }, 'replacement link sent');
    return `replacement for ${order.orderNo} bought and sent to the buyer.`;
  }

  /** The links in the admin's own chat (to pass on by WhatsApp). Activated ones stay closed. */
  async function linksToAdmin(ctx: Context, order: Order): Promise<void> {
    if (!productBehaviourForKey(order.productKey).supportsDeliveryLinks) {
      await reply(ctx, { text: `${order.orderNo} is ${productShortLabelForKey(order.productKey, order.productLabel)}: tokens go to the buyer's own account, there are no links.` });
      return;
    }
    const items = await db
      .select()
      .from(orderItems)
      .where(and(eq(orderItems.orderId, order.id), isNotNull(orderItems.activationLink)))
      .orderBy(asc(orderItems.idx));
    if (items.length === 0) {
      await reply(ctx, { text: `${order.orderNo} has no links yet.` });
      return;
    }
    const parts = linksMessages({
      orderNo: order.orderNo,
      quantity: order.quantity,
      links: items.map((i) => ({ number: i.idx + 1, link: i.activationLink as string, activatedAt: i.activatedAt })),
      mode: 'again',
      remaining: 0,
      facts: deps.facts, productLabel: order.productLabel, productKey: order.productKey,
    });
    for (const part of parts) await reply(ctx, { text: part.text, html: true });
  }

  async function changeOffer(text: string): Promise<string> {
    if (!text) return `offer line: "${await getOfferText(db)}"\nchange it with /offertext <text> (no dates).`;
    if (DATE_LIKE.test(text)) return 'the offer line must not contain a date. try something like "last 30 bundles left".';
    await setOfferText(db, text.toLowerCase());
    return `offer line is now: "${await getOfferText(db)}"`;
  }

  // ------------------------------------------------------------ commands

  admin.command('admin', async (ctx) => {
    await reply(ctx, { text: PANEL_TEXT, keyboard: PANEL });
  });
  admin.command('balance', async (ctx) => {
    await reply(ctx, { text: await balanceView() });
  });
  admin.command('stats', async (ctx) => {
    await reply(ctx, await statsView());
  });
  admin.command('allorders', async (ctx) => {
    await reply(ctx, await ordersView());
  });
  admin.command('leads', async (ctx) => {
    await reply(ctx, { text: await leadsView() });
  });
  admin.command('order', async (ctx) => {
    const order = await orderFromArg(ctx, ctx.match);
    if (order) await reply(ctx, await orderView(order));
  });
  admin.command('resend', async (ctx) => {
    const order = await orderFromArg(ctx, ctx.match);
    if (order) await reply(ctx, { text: await resend(order) });
  });
  admin.command('replace', async (ctx) => {
    const order = await orderFromArg(ctx, ctx.match);
    if (order) await reply(ctx, { text: await replace(order, `m${ctx.msg?.message_id ?? Date.now()}`) });
  });
  admin.command('pause', async (ctx) => {
    await setPaused(db, true);
    await reply(ctx, { text: 'sales paused. buyers are told to check back shortly. /resume to restart.' });
  });
  admin.command('resume', async (ctx) => {
    if (isOperatorPaused()) {
      await reply(ctx, { text: 'shop is paused at deployment level. set SHOP_PAUSED=false on Render and redeploy before using /resume.' });
      return;
    }
    await setPaused(db, false);
    await reply(ctx, { text: 'sales are on again.' });
  });
  admin.command('offertext', async (ctx) => {
    await reply(ctx, { text: await changeOffer(ctx.match.trim()) });
  });

  // Proof screenshots: real, with personal details blurred (README checklist). Never generated.
  // /addproof (or a photo captioned /addproof) opens a 10 minute window in which every photo the
  // admin sends is added: an album arrives one photo at a time, with the caption only on the first.
  const ADD_PROOF_WINDOW_MS = 10 * 60_000;
  const addingProof = new Map<number, number>();
  const wantsProof = (adminId: number, caption: string | undefined) =>
    /^\/addproof\b/i.test(caption ?? '') || (addingProof.get(adminId) ?? 0) > Date.now();

  admin.command('addproof', async (ctx) => {
    addingProof.set(ctx.from.id, Date.now() + ADD_PROOF_WINDOW_MS);
    await reply(ctx, { text: 'send the screenshots now, as photos (not files). real activations only, with emails, names and numbers blurred.' });
  });
  admin.on('message:photo', async (ctx, next) => {
    if (!wantsProof(ctx.from.id, ctx.message.caption)) return next();
    addingProof.set(ctx.from.id, Date.now() + ADD_PROOF_WINDOW_MS);
    const photo = ctx.message.photo.at(-1);
    if (!photo) return;
    const result = await addProof(db, photo.file_id, photo.file_unique_id);
    await reply(ctx, {
      text: {
        added: `added. the album now has ${(await activeProof(db)).length} of ${MAX_PROOF}. check it with /proofs.`,
        exists: 'that screenshot is already in the album.',
        full: `the album is full (${MAX_PROOF}). remove one with /proofs first.`,
      }[result],
    });
  });
  // An image sent as a file has no photo file_id, and the album can only send photos.
  admin.on('message:document', async (ctx, next) => {
    if (!ctx.message.document.mime_type?.startsWith('image/') || !wantsProof(ctx.from.id, ctx.message.caption)) return next();
    await reply(ctx, { text: "that came as a file. send it as a photo (compressed) and i'll add it." });
  });
  admin.command('proofs', async (ctx) => {
    await showProofs(ctx.from.id);
    await reply(ctx, await proofsView());
  });
  admin.command('delproof', async (ctx) => {
    const arg = ctx.match.trim().replace(/^#/, '');
    await reply(ctx, arg ? await deleteProof(Number(arg)) : await proofsView('which one? tap it below, or send /delproof <id>.'));
  });

  // Replies to the panel's "find an order" and "change offer text" prompts.
  admin.on('message:text', async (ctx, next) => {
    const asked = ctx.message.reply_to_message;
    if (!asked || asked.from?.id !== ctx.me.id) return next();
    const answer = ctx.message.text.trim();
    if (asked.text === ASK.order) {
      const order = await orderFromArg(ctx, answer);
      if (order) await reply(ctx, await orderView(order));
      return;
    }
    if (asked.text === ASK.offer) {
      await reply(ctx, { text: await changeOffer(answer), keyboard: BACK });
      return;
    }
    return next();
  });

  // ------------------------------------------------------------ panel and order buttons

  admin.callbackQuery(/^ad:/, async (ctx) => {
    const [, kind = '', arg = '', extra = ''] = ctx.callbackQuery.data.split(':');
    const chat = ctx.from.id;
    const messageId = ctx.callbackQuery.message?.message_id;
    await port.answer(ctx.callbackQuery.id);

    // Panel views edit the panel message in place.
    const show = async (message: OutMessage) => {
      if (messageId && (await port.edit(chat, messageId, message)) === 'ok') return;
      await port.send(chat, message);
    };

    if (kind === 'p') {
      if (arg === 'home') return show({ text: PANEL_TEXT, keyboard: PANEL });
      if (arg === 'balance') return show({ text: await balanceView(), keyboard: BACK });
      if (arg === 'stats') return show({ ...(await statsView()), keyboard: BACK });
      if (arg === 'orders') return show(await ordersView());
      if (arg === 'leads') return show({ text: await leadsView(), keyboard: BACK });
      if (arg === 'offer') return show(await offerView());
      if (arg === 'proofs') {
        // With photos, the list goes below them as a new message rather than editing the panel above.
        if ((await showProofs(chat)) > 0) return void (await port.send(chat, await proofsView()));
        return show(await proofsView());
      }
      if (arg === 'pause' || arg === 'resume') {
        if (arg === 'resume' && isOperatorPaused()) {
          return show({ text: 'shop is paused at deployment level. set SHOP_PAUSED=false on Render and redeploy before resuming.', keyboard: BACK });
        }
        await setPaused(db, arg === 'pause');
        return show({ text: arg === 'pause' ? 'sales paused.' : 'sales are on again.', keyboard: BACK });
      }
      return;
    }
    if (kind === 'pd') return show(await deleteProof(Number(arg)));
    if (kind === 'ask') {
      if (arg === 'order') await port.send(chat, { text: ASK.order, forceReply: 'GP-1042' });
      if (arg === 'offer') await port.send(chat, { text: ASK.offer, forceReply: await getOfferText(db) });
      return;
    }

    if (!/^[0-9a-f-]{36}$/i.test(arg)) return;
    const [order] = await db.select().from(orders).where(eq(orders.id, arg));
    if (!order) return;
    if (kind === 'o') return show(await orderView(order));
    if (kind === 'resend') await port.send(chat, { text: await resend(order) });
    if (kind === 'links') await linksToAdmin(ctx, order);
    if (kind === 'replace' && messageId && !productBehaviourForKey(order.productKey).supportsReplacement) {
      await port.send(chat, { text: `${order.orderNo} has no link to replace.` });
    } else if (kind === 'replace' && messageId) {
      // A replacement costs money: one more tap to confirm. The nonce makes a double tap one purchase.
      await port.setButtons(chat, messageId, [
        [{ text: `yes, buy and send 1 replacement for ${order.orderNo}`, data: `ad:rk:${order.id}:${Date.now().toString(36)}` }],
        [{ text: 'cancel', data: `ad:o:${order.id}` }],
      ]);
    }
    if (kind === 'rk' && extra) {
      const result = await replace(order, `p${extra}`);
      await show(await orderView(order));
      await port.send(chat, { text: result });
    }
  });
}
