import { and, count, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { escapeHtml } from '../bot/telegram.js';
import { naira } from '../bot/views.js';
import { orderDrafts, orderItems, orders, users } from '../db/schema.js';
import type { ReferralStats } from './referrals.js';

// Numbers for /stats and the daily summary. "Today" is the calendar day in WAT (UTC+1, no DST).

const WAT_OFFSET_MS = 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Midnight WAT at the start of the day `now` falls in. */
export function startOfWatDay(now: Date): Date {
  return new Date(Math.floor((now.getTime() + WAT_OFFSET_MS) / DAY_MS) * DAY_MS - WAT_OFFSET_MS);
}

/** "2026-10-26": the WAT calendar date. */
export function watDateKey(now: Date): string {
  return new Date(now.getTime() + WAT_OFFSET_MS).toISOString().slice(0, 10);
}

export interface Totals {
  orders: number;
  /** Units sold across product kinds (buffs, links, future products). */
  units: number;
  revenueNgn: number;
}

export interface UserStats {
  totalOpened: number;
  newToday: number;
  new7d: number;
  activeToday: number;
  active7d: number;
}

export interface FunnelStats {
  opened: number;
  ordersCreated: number;
  withInviteCode: number;
  awaitingPayment: number;
  paid: number;
  paidBuyers: number;
  delivered: number;
  failed: number;
}

export interface BuffStats {
  productKey: 'buff-1b' | 'buff-2b' | 'buff-3b';
  label: string;
  paidOrders: number;
  revenueNgn: number;
}

export interface SalesStats {
  today: Totals;
  total: Totals;
  users: UserStats;
  funnelToday: FunnelStats;
  funnelTotal: FunnelStats;
  /** Current pre-order drafts: a snapshot, because drafts are overwritten per user. */
  drafts: { total: number; withInviteCode: number; withoutInviteCode: number };
  buff: BuffStats[];
  /** Paid orders not (fully) delivered: partial or needs attention. */
  failures: number;
  /** Paid and still being bought. */
  inProgress: number;
  /** Unpaid orders still inside their payment window. */
  pending: number;
  /** Link products only: links buyers marked activated, against links delivered. Buff excluded. */
  activation: { delivered: number; activated: number; activatedToday: number };
  /** Buff only: delivered top-ups and buyers who confirmed token reflected. */
  buffConfirmation: { delivered: number; reflected: number; reflectedToday: number };
}

async function totals(db: Db, since?: Date): Promise<Totals> {
  // Sales only: free referral links are reported on their own line.
  const conditions = [isNotNull(orders.paidAt), sql`${orders.status} <> 'refunded'`, eq(orders.source, 'purchase')];
  if (since) conditions.push(gte(orders.paidAt, since));
  const [row] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      units: sql<number>`coalesce(sum(${orders.quantity}), 0)::int`,
      revenueNgn: sql<number>`coalesce(sum(${orders.amountNgn}), 0)::int`,
    })
    .from(orders)
    .where(and(...conditions));
  return { orders: row?.orders ?? 0, units: row?.units ?? 0, revenueNgn: row?.revenueNgn ?? 0 };
}


const countFilter = (condition: ReturnType<typeof sql>) => sql<number>`(count(*) filter (where ${condition}))::int`;

async function userStats(db: Db, now: Date): Promise<UserStats> {
  const today = startOfWatDay(now).toISOString();
  const sevenDays = new Date(startOfWatDay(now).getTime() - 6 * DAY_MS).toISOString();
  const [row] = await db.select({
    totalOpened: sql<number>`count(*)::int`,
    newToday: countFilter(sql`${users.createdAt} >= ${today}::timestamptz`),
    new7d: countFilter(sql`${users.createdAt} >= ${sevenDays}::timestamptz`),
    activeToday: countFilter(sql`${users.lastSeenAt} >= ${today}::timestamptz`),
    active7d: countFilter(sql`${users.lastSeenAt} >= ${sevenDays}::timestamptz`),
  }).from(users);
  return {
    totalOpened: row?.totalOpened ?? 0,
    newToday: row?.newToday ?? 0,
    new7d: row?.new7d ?? 0,
    activeToday: row?.activeToday ?? 0,
    active7d: row?.active7d ?? 0,
  };
}

async function funnelStats(db: Db, now: Date, user: UserStats): Promise<{ today: FunnelStats; total: FunnelStats }> {
  const today = startOfWatDay(now).toISOString();
  const purchase = eq(orders.source, 'purchase');
  const paidCondition = sql`${orders.paidAt} is not null and ${orders.status} <> 'refunded'`;
  const failedCondition = sql`${orders.paidAt} is not null and ${orders.status} in ('partial', 'needs_attention')`;
  const [row] = await db.select({
    ordersCreated: countFilter(sql`true`),
    ordersCreatedToday: countFilter(sql`${orders.createdAt} >= ${today}::timestamptz`),
    withInviteCode: countFilter(sql`${orders.inviteCode} is not null`),
    withInviteCodeToday: countFilter(sql`${orders.createdAt} >= ${today}::timestamptz and ${orders.inviteCode} is not null`),
    awaitingPayment: countFilter(sql`${orders.status} = 'awaiting_payment'`),
    awaitingPaymentToday: countFilter(sql`${orders.createdAt} >= ${today}::timestamptz and ${orders.status} = 'awaiting_payment'`),
    paid: countFilter(paidCondition),
    paidToday: countFilter(sql`${paidCondition} and ${orders.paidAt} >= ${today}::timestamptz`),
    paidBuyers: sql<number>`count(distinct ${orders.telegramId}) filter (where ${paidCondition})::int`,
    paidBuyersToday: sql<number>`count(distinct ${orders.telegramId}) filter (where ${paidCondition} and ${orders.paidAt} >= ${today}::timestamptz)::int`,
    delivered: countFilter(sql`${orders.deliveredAt} is not null or ${orders.status} = 'delivered'`),
    deliveredToday: countFilter(sql`${orders.deliveredAt} >= ${today}::timestamptz`),
    failed: countFilter(failedCondition),
    failedToday: countFilter(sql`${failedCondition} and ${orders.paidAt} >= ${today}::timestamptz`),
  }).from(orders).where(purchase);
  return {
    total: {
      opened: user.totalOpened,
      ordersCreated: row?.ordersCreated ?? 0,
      withInviteCode: row?.withInviteCode ?? 0,
      awaitingPayment: row?.awaitingPayment ?? 0,
      paid: row?.paid ?? 0,
      paidBuyers: row?.paidBuyers ?? 0,
      delivered: row?.delivered ?? 0,
      failed: row?.failed ?? 0,
    },
    today: {
      opened: user.newToday,
      ordersCreated: row?.ordersCreatedToday ?? 0,
      withInviteCode: row?.withInviteCodeToday ?? 0,
      awaitingPayment: row?.awaitingPaymentToday ?? 0,
      paid: row?.paidToday ?? 0,
      paidBuyers: row?.paidBuyersToday ?? 0,
      delivered: row?.deliveredToday ?? 0,
      failed: row?.failedToday ?? 0,
    },
  };
}

async function draftStats(db: Db): Promise<SalesStats['drafts']> {
  const [row] = await db.select({
    total: sql<number>`count(*)::int`,
    withInviteCode: countFilter(sql`${orderDrafts.inviteCode} is not null`),
  }).from(orderDrafts);
  const total = row?.total ?? 0;
  const withInviteCode = row?.withInviteCode ?? 0;
  return { total, withInviteCode, withoutInviteCode: total - withInviteCode };
}

const BUFF_PRODUCTS: Array<Pick<BuffStats, 'productKey' | 'label'>> = [
  { productKey: 'buff-1b', label: 'buff 1B' },
  { productKey: 'buff-2b', label: 'buff 2B' },
  { productKey: 'buff-3b', label: 'buff 3B' },
];

async function buffStats(db: Db): Promise<BuffStats[]> {
  const rows = await db.select({
    productKey: orders.productKey,
    paidOrders: sql<number>`count(*)::int`,
    revenueNgn: sql<number>`coalesce(sum(${orders.amountNgn}), 0)::int`,
  }).from(orders).where(and(
    eq(orders.source, 'purchase'),
    isNotNull(orders.paidAt),
    sql`${orders.status} <> 'refunded'`,
    inArray(orders.productKey, BUFF_PRODUCTS.map((p) => p.productKey)),
  )).groupBy(orders.productKey);
  const byKey = new Map(rows.map((r) => [r.productKey, r]));
  return BUFF_PRODUCTS.map((p) => ({
    ...p,
    paidOrders: byKey.get(p.productKey)?.paidOrders ?? 0,
    revenueNgn: byKey.get(p.productKey)?.revenueNgn ?? 0,
  }));
}

async function activation(db: Db, now: Date): Promise<SalesStats['activation']> {
  const [row] = await db
    .select({
      delivered: sql<number>`count(${orderItems.deliveredAt})::int`,
      activated: sql<number>`count(${orderItems.activatedAt})::int`,
      activatedToday: sql<number>`(count(*) filter (where ${orderItems.activatedAt} >= ${startOfWatDay(now).toISOString()}::timestamptz))::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    // Link-delivery products only; buff top-ups are counted in buffConfirmation.
    .where(sql`${orders.productKey} not like 'buff-%'`);
  return { delivered: row?.delivered ?? 0, activated: row?.activated ?? 0, activatedToday: row?.activatedToday ?? 0 };
}

async function buffConfirmation(db: Db, now: Date): Promise<SalesStats['buffConfirmation']> {
  const [row] = await db
    .select({
      delivered: sql<number>`(count(*) filter (where ${orders.deliveredAt} is not null or ${orders.status} = 'delivered'))::int`,
      reflected: sql<number>`count(${orders.activatedConfirmedAt})::int`,
      reflectedToday: sql<number>`(count(*) filter (where ${orders.activatedConfirmedAt} >= ${startOfWatDay(now).toISOString()}::timestamptz))::int`,
    })
    .from(orders)
    .where(and(eq(orders.source, 'purchase'), sql`${orders.productKey} like 'buff-%'`));
  return { delivered: row?.delivered ?? 0, reflected: row?.reflected ?? 0, reflectedToday: row?.reflectedToday ?? 0 };
}

/** A titled section of /stats and the daily summary. */
export interface StatsBlock {
  title: string;
  lines: string[];
}

const howMany = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const totalsLine = (t: Totals) => `${howMany(t.orders, 'order', 'orders')} · ${howMany(t.units, 'unit', 'units')} · ${naira(t.revenueNgn)}`;

/** Sales, orders open right now, per-kind confirmations and referrals: one block each. */
const pct = (part: number, whole: number) => whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : 'n/a';

function funnelLines(f: FunnelStats, openedLabel: string): string[] {
  return [
    `${openedLabel}: ${f.opened}`,
    `orders created: ${f.ordersCreated}`,
    `orders with invite code: ${f.withInviteCode}`,
    `awaiting payment: ${f.awaitingPayment}`,
    `paid: ${f.paid} (${howMany(f.paidBuyers, 'buyer', 'buyers')})`,
    `delivered: ${f.delivered}`,
    `failed/needs attention: ${f.failed}`,
    `conversion opened to paid: ${pct(f.paidBuyers, f.opened)}`,
    `conversion order to paid: ${pct(f.paid, f.ordersCreated)}`,
  ];
}

export function statsBlocks(s: SalesStats, r: ReferralStats, linkPriceCents?: number): StatsBlock[] {
  const a = s.activation;
  const rate = a.delivered > 0 ? ` (${Math.round((a.activated / a.delivered) * 100)}%)` : '';
  const cost = linkPriceCents !== undefined ? ` ($${((r.rewardLinks * linkPriceCents) / 100).toFixed(2)})` : '';
  return [
    {
      title: 'users',
      lines: [
        `total opened: ${s.users.totalOpened}`,
        `new today: ${s.users.newToday} · new 7d: ${s.users.new7d}`,
        `active today: ${s.users.activeToday} · active 7d: ${s.users.active7d}`,
      ],
    },
    { title: 'funnel all time', lines: funnelLines(s.funnelTotal, 'opened') },
    { title: 'funnel today', lines: funnelLines(s.funnelToday, 'new opened') },
    {
      title: 'current drafts',
      lines: [
        `choosing/invite stage: ${s.drafts.total}`,
        `with invite code: ${s.drafts.withInviteCode} · without: ${s.drafts.withoutInviteCode}`,
      ],
    },
    {
      title: 'buff sales',
      lines: [
        ...s.buff.map((b) => `${b.label}: ${howMany(b.paidOrders, 'paid order', 'paid orders')} · ${naira(b.revenueNgn)}`),
        `delivered: ${s.buffConfirmation.delivered} · token reflected: ${s.buffConfirmation.reflected} (today: ${s.buffConfirmation.reflectedToday})`,
      ],
    },
    { title: 'sales', lines: [`today: ${totalsLine(s.today)}`, `all time: ${totalsLine(s.total)}`] },
    { title: 'right now', lines: [`in progress: ${s.inProgress}`, `waiting for payment: ${s.pending}`, `failures: ${s.failures}`] },
    ...(a.delivered > 0
      ? [{ title: 'link activations', lines: [`${a.activated} of ${a.delivered} delivered links${rate}`, `today: ${a.activatedToday}`] }]
      : []),
    {
      title: 'referrals',
      lines: [`friends who bought: ${r.qualified}`, `free referral bundles granted: ${r.rewardsGranted}`, `cost: ${howMany(r.rewardLinks, 'unit', 'units')}${cost}`],
    },
  ];
}

/** Telegram HTML: each block is a bold title over a quote, so the sections stand apart. */
export function blocksHtml(blocks: StatsBlock[]): string {
  return blocks.map((b) => `<b>${escapeHtml(b.title)}</b>\n<blockquote>${b.lines.map(escapeHtml).join('\n')}</blockquote>`).join('\n');
}

/** Plain text for alerts, which also go to email and ntfy: title, lines, a blank line between. */
export function blocksText(blocks: StatsBlock[]): string {
  return blocks.map((b) => [b.title, ...b.lines].join('\n')).join('\n\n');
}

/** Paid sales since a moment (the previous summary). */
export function salesSince(db: Db, since: Date): Promise<Totals> {
  return totals(db, since);
}

export async function salesStats(db: Db, now = new Date()): Promise<SalesStats> {
  const user = await userStats(db, now);
  const [today, total, failures, inProgress, pending, activated, buffConfirmed, funnel, drafts, buff] = await Promise.all([
    totals(db, startOfWatDay(now)),
    totals(db),
    db
      .select({ n: count() })
      .from(orders)
      .where(and(isNotNull(orders.paidAt), inArray(orders.status, ['partial', 'needs_attention']))),
    db
      .select({ n: count() })
      .from(orders)
      .where(inArray(orders.status, ['paid', 'fulfilling'])),
    db
      .select({ n: count() })
      .from(orders)
      .where(and(eq(orders.status, 'awaiting_payment'), sql`${orders.expiresAt} > now()`)),
    activation(db, now),
    buffConfirmation(db, now),
    funnelStats(db, now, user),
    draftStats(db),
    buffStats(db),
  ]);
  return {
    today,
    total,
    failures: failures[0]?.n ?? 0,
    inProgress: inProgress[0]?.n ?? 0,
    pending: pending[0]?.n ?? 0,
    activation: activated,
    buffConfirmation: buffConfirmed,
    users: user,
    funnelToday: funnel.today,
    funnelTotal: funnel.total,
    drafts,
    buff,
  };
}
