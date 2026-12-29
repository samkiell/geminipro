import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { orderDrafts, orders, users } from '../src/db/schema.js';
import { paymentReference } from '../src/services/orders.js';
import { salesStats, statsBlocks } from '../src/services/stats.js';
import { createTestDb } from './helpers/db.js';

let testDb: Awaited<ReturnType<typeof createTestDb>>;
// 29 Dec 2026 08:00 WAT.
const NOW = new Date('2026-12-29T07:00:00.000Z');
const TODAY = new Date('2026-12-29T06:00:00.000Z');
const OLD = new Date('2026-12-01T06:00:00.000Z');
const RECENT = new Date('2026-12-25T06:00:00.000Z');

beforeAll(async () => { testDb = await createTestDb(); });
afterAll(async () => { await testDb.close(); });
beforeEach(async () => { await testDb.reset(); });

async function order(input: {
  telegramId: number;
  productKey: string;
  amountNgn: number;
  status: 'awaiting_payment' | 'delivered' | 'needs_attention';
  inviteCode?: string;
  createdAt: Date;
  paidAt?: Date;
  deliveredAt?: Date;
}) {
  const id = crypto.randomUUID();
  await testDb.db.insert(orders).values({
    id,
    telegramId: input.telegramId,
    quantity: 1,
    productKey: input.productKey,
    productLabel: input.productKey,
    inviteCode: input.inviteCode ?? null,
    unitPriceNgn: input.amountNgn,
    amountNgn: input.amountNgn,
    status: input.status,
    paymentReference: paymentReference(id),
    paidAt: input.paidAt ?? null,
    deliveredAt: input.deliveredAt ?? null,
    createdAt: input.createdAt,
    expiresAt: new Date(NOW.getTime() + 60_000),
  });
}

describe('salesStats analytics', () => {
  it('reports users, funnel, drafts and buff breakdown', async () => {
    await testDb.db.insert(users).values([
      { telegramId: 1, createdAt: TODAY, lastSeenAt: TODAY },
      { telegramId: 2, createdAt: RECENT, lastSeenAt: TODAY },
      { telegramId: 3, createdAt: OLD, lastSeenAt: OLD },
      { telegramId: 4, createdAt: OLD, lastSeenAt: RECENT },
    ]);
    await order({ telegramId: 1, productKey: 'buff-1b', amountNgn: 500, status: 'delivered', inviteCode: 'ABC123', createdAt: TODAY, paidAt: TODAY, deliveredAt: TODAY });
    await order({ telegramId: 2, productKey: 'buff-2b', amountNgn: 900, status: 'needs_attention', inviteCode: 'DEF456', createdAt: RECENT, paidAt: RECENT });
    await order({ telegramId: 3, productKey: 'buff-3b', amountNgn: 1200, status: 'awaiting_payment', inviteCode: 'GHI789', createdAt: TODAY });
    await testDb.db.insert(orderDrafts).values([
      { telegramId: 3, productKey: 'buff-1b', inviteCode: null },
      { telegramId: 4, productKey: 'buff-3b', inviteCode: 'JKL012' },
    ]);

    const s = await salesStats(testDb.db, NOW);
    expect(s.users).toEqual({ totalOpened: 4, newToday: 1, new7d: 2, activeToday: 2, active7d: 3 });
    expect(s.funnelTotal).toEqual({
      opened: 4, ordersCreated: 3, withInviteCode: 3, awaitingPayment: 1,
      paid: 2, paidBuyers: 2, delivered: 1, failed: 1,
    });
    expect(s.funnelToday).toEqual({
      opened: 1, ordersCreated: 2, withInviteCode: 2, awaitingPayment: 1,
      paid: 1, paidBuyers: 1, delivered: 1, failed: 0,
    });
    expect(s.drafts).toEqual({ total: 2, withInviteCode: 1, withoutInviteCode: 1 });
    expect(s.buff).toEqual([
      { productKey: 'buff-1b', label: 'buff 1B', paidOrders: 1, revenueNgn: 500 },
      { productKey: 'buff-2b', label: 'buff 2B', paidOrders: 1, revenueNgn: 900 },
      { productKey: 'buff-3b', label: 'buff 3B', paidOrders: 0, revenueNgn: 0 },
    ]);

    const blocks = statsBlocks(s, { qualified: 0, rewardsGranted: 0, rewardLinks: 0 });
    expect(blocks.map((b) => b.title)).toContain('users');
    expect(blocks.find((b) => b.title === 'funnel all time')?.lines).toContain('conversion opened to paid: 50.0%');
    expect(blocks.find((b) => b.title === 'funnel all time')?.lines).toContain('conversion order to paid: 66.7%');
    expect(blocks.find((b) => b.title === 'buff sales')?.lines[0]).toContain('buff 1B: 1 paid order');
  });
});
