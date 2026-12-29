import { describe, expect, it, vi } from 'vitest';
import { parseInviteCode, SupplierError, type Supplier } from '../src/suppliers/types.js';
import { routeOrder } from '../src/suppliers/router.js';
import { UnicodesSupplier } from '../src/suppliers/unicodes.js';
import { CheapToolsSupplier } from '../src/suppliers/cheaptools.js';

describe('invite code', () => {
  it('parses raw and share text', () => {
    expect(parseInviteCode('abc123')).toBe('ABC123');
    expect(parseInviteCode('Join Muse! Invite code: XYZ789 please')).toBe('XYZ789');
    expect(parseInviteCode('hello')).toBeUndefined();
  });
});
describe('router', () => {
  const mk = (id: Supplier['id'], kinds: Supplier['kinds'], fn: Supplier['createOrder']): Supplier => ({ id, kinds, configured: () => true, createOrder: fn });
  it('buff goes to unicodes only', async () => {
    const uni = mk('unicodes', ['buff-invite'], async () => ({ supplier: 'unicodes', orderId: '1', status: 'pending' }));
    const cheap = mk('cheaptools', ['license'], async () => { throw new Error('should not run'); });
    await expect(routeOrder('buff-invite', [cheap, uni], { productId: 'muse-token', quantity: 1, inviteCode: 'ABC123', idempotencyKey: 'k' })).resolves.toMatchObject({ supplier: 'unicodes' });
  });
  it('falls back on definite refusal, not unknown', async () => {
    const a = mk('cheaptools', ['license'], async () => { throw new SupplierError('out_of_stock', 'x'); });
    const b = mk('gemini-renqis', ['license'], async () => ({ supplier: 'gemini-renqis', orderId: '2', status: 'completed' }));
    await expect(routeOrder('license', [a, b], { productId: 'p', quantity: 1, idempotencyKey: 'k' })).resolves.toMatchObject({ orderId: '2' });
    const c = mk('cheaptools', ['license'], async () => { throw new SupplierError('timeout', 'x'); });
    await expect(routeOrder('license', [c, b], { productId: 'p', quantity: 1, idempotencyKey: 'k' })).rejects.toThrow('x');
  });
});
describe('clients guard unconfigured', () => {
  it('refuses without keys (no accidental spend)', async () => {
    await expect(new UnicodesSupplier(undefined).createOrder({ productId: 'muse-token', quantity: 1, inviteCode: 'ABC123', idempotencyKey: 'k' })).rejects.toMatchObject({ code: 'not_configured' });
    await expect(new CheapToolsSupplier(undefined).createOrder({ productId: 'p', quantity: 1, idempotencyKey: 'k' })).rejects.toMatchObject({ code: 'not_configured' });
  });
  it('unicodes balance parses balanceIdr and live buff price', async () => {
    const f = vi.fn(async (url: string) => new Response(JSON.stringify(
      url.endsWith('/balance') ? { ok: true, balanceIdr: 8500 }
        : { ok: true, products: [{ productId: 'muse-token-1b', priceIdr: 850 }] },
    ), { status: 200 }));
    const r = await new UnicodesSupplier('secret-key', 'https://x', f as unknown as typeof fetch).buffBalance();
    expect(r).toEqual({ balanceIdr: 8500, buffPriceIdr: 850, priceLive: true, buffsLeft: 10 });
    expect(f.mock.calls.map((c) => c[0])).toEqual(['https://x/balance', 'https://x/products']);
  });
  it('unicodes sends target invite code, docs shape', async () => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ id: 'o1', status: 'PROCESSING' }), { status: 200 }));
    const r = await new UnicodesSupplier('k', 'https://x', f as unknown as typeof fetch).createOrder({ productId: 'muse-token', quantity: 3, inviteCode: 'ABC123', idempotencyKey: 'ord-1' });
    expect(r).toMatchObject({ orderId: 'o1', status: 'pending' });
    expect(JSON.parse(f.mock.calls[0]![1]!.body as string)).toEqual({ productId: 'muse-token', quantity: 3, target: 'ABC123' });
  });
});
