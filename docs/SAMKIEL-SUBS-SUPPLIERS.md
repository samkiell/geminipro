# samkiel subs supplier build (26 Dec 2026)

## Reality check
- Buff token (invite-code top-up to customer's own Muse account) exists ONLY at Unicodes
  (Rp850/B reseller, approval pending) and Sondev ($50 deposit, rejected).
  CheapTools and Gemini/Renqis sell ready accounts/licenses, no invite top-up found.
  So "CheapTools base + buff" = CheapTools for catalogue, Unicodes for buff. Not interchangeable.
- CheapTools reseller: account + $5+ purchase gate, then application, review 2-4 business
  hours. Docs /docs/api login-gated. Public: POST /api/v1/purchase, Bearer, HMAC webhooks,
  wallet USDT TRC20/BEP20. Tiers start $100/mo volume. Reseller unit prices unconfirmed.
- Unicodes: approval pending, min top-up Rp10,000 (~0.54 USDT), no deposit made.

## Built locally (uncommitted, shop still paused)
- src/suppliers/types.ts: Supplier interface, invite-code parser, buff caps/pricing proposal
- src/suppliers/unicodes.ts: orders/balance/products client, polling map
- src/suppliers/cheaptools.ts: purchase client, refuses without key
- src/suppliers/router.ts: buff->Unicodes; license->CheapTools then Gemini fallback,
  fallback only on definite refusal (no double-buy on timeout)
- config: optional UNICODES_API_KEY, CHEAPTOOLS_API_KEY
- test/suppliers.test.ts: 5 tests pass, typecheck pass
- Site landing: ~/workspace/projects/samkielsubs-site/index.html (Ember, bot CTA)

## Remaining wiring (after approvals)
1. Bot flow: choose buff B (1-3 default, warn new-account 3B cap) -> paste invite code ->
   Bachs checkout -> paid -> Unicodes order (idempotency = order id) -> poll -> delivered msg.
   Needs schema: orders.invite_code, orders.supplier, quantity = B.
2. Catalogue sync from CheapTools once docs/prices confirmed; map product ids, markup rule.
3. Ready accounts stay Renqis until CheapTools price beats $0.21/$0.43/$1.46.
4. Deploy site, point samkielsubs.cv DNS (registrar unknown), Telegram login later.
5. Test 1B buff to samkiel invite code before unpausing SHOP_PAUSED.

## Blockers / approvals needed
- Unicodes approval + ~0.54 USDT top-up approval + 1B test invite code
- CheapTools account + $5 purchase approval (samkiel said no deposit without approval)
- Buff sell prices approval (proposal: 1B N500, 2B N900, 3B N1,200, then N350/B)
- samkielsubs.cv registrar/DNS access
- Push/deploy approval for this code
