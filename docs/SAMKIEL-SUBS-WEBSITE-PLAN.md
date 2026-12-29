# samkiel subs website plan

Status: approved by samkiel 29 Dec 2026 09:21 WAT with changes below. No code build in this update.
Domain: samkielsubs.cv
Colour direction selected: D Redline. Reference image: `workspace/your_files/samkiel-subs-colour-tests/d-redline.png`

## 1. Vision

samkiel subs is a full shop for cheap subscriptions, not a landing page.

One shop, two doors:
- Website at samkielsubs.cv: browse, create account, pay, track delivery, history, referrals, balance.
- Telegram bot @samkielsubsbot: same catalogue, same prices, same orders, same balance.

A buyer can start on one door and finish on the other. Account, order history, referral balance and delivery status are shared. Nothing is website-only or bot-only except the surface itself.

Available now: Muse buff tokens, topped up to the buyer's own Muse account.
- buff 1B: ₦500
- buff 2B: ₦900
- buff 3B: ₦1,200

Other products are listed as coming soon until a supplier route is proven live. No fake prices, no fake stock, no fake testimonials. Coming soon cards come from real supplier catalogues (Unicodes, Gemini/Renqis and later suppliers), each card only goes live when fulfilment is tested end to end.

Trust position, stated plainly on site: tested by samkiel himself, token reflected, proof screenshots shown, delivery status visible, support on Telegram and WhatsApp channel. No invented reviews. Testimonials section stays hidden until real buyers give real words with permission.

## 2. Users

Primary:
- samkiel WhatsApp channel and Telegram audience. They already trust the name, need speed and proof.
- Students. Price sensitive, phone first, patchy data, need setup guide because many have no Muse account yet.
- Devs. They understand buff tokens fast, care about delivery speed, invite code flow, repeat buying.

Secondary:
- Referrers who bring friends and spend referral balance.
- samkiel as admin. Manages everything from `/lighthouse` without touching code.

Design consequences: mobile first, fast on slow data, prices visible early, buy button never more than one tap away, setup guide written for a first timer, no jargon without explanation.

## 3. Sitemap

### Public
- `/` home. Hero, live products, coming soon, how it works, setup teaser, proof, referral teaser, FAQ teaser, footer.
- `/shop` full catalogue. Filters by category (Muse, Gemini, others as they land), available vs coming soon, price shown on every card.
- `/product/[slug]` product page. What it is, what you get, how delivery works, price, buy on site, buy on Telegram, setup link if needed, related products.
- `/how-it-works` buy flow explained for site and bot, delivery times, token reflected meaning.
- `/setup/muse` Muse account setup guide. TunnelBear, Mexico, muse.ai join/log in, find 6-character invite code, where the code lives in Muse app invite/referral section, screenshots.
- `/proof` proof wall. samkiel token reflected screenshots, delivery examples with private details cropped, order counts from real stats when numbers are worth showing.
- `/referrals` how referral balance works, earn rates per product, rules, join CTA.
- `/faq` pricing, delivery, refunds, failed delivery, account safety, VPN questions.
- `/about` who runs samkiel subs, samkiel, contact routes.
- `/terms`, `/privacy`, `/refunds` legal pages, plain language.
- `/support` contact, Telegram bot link, WhatsApp channel, response expectations.

### Auth
- `/login` email/password, Google, Telegram, email code/link.
- `/register` same routes, username required and unique, referral username captured from `/r/[username]` or `?ref=` and stored. Username is the website referral link slug.
- `/forgot-password`, `/reset-password`
- `/verify-email` code entry.
- `/connect-telegram` link Telegram account to website account, also reachable from dashboard.

### Dashboard, logged in
- `/dashboard` balance, recent orders, referral summary, quick buy.
- `/dashboard/orders` full history, site and bot orders together, status per order.
- `/dashboard/orders/[id]` order detail, live delivery status, invite code used (masked), token reflected confirmation, support button.
- `/dashboard/checkout/[product]` buy flow. Invite code entry for buff, where-do-I-get-the-code help inline, balance apply toggle, Bachs payment.
- `/dashboard/balance` referral balance ledger, earn and spend history, expiry warnings.
- `/dashboard/referrals` personal website referral link using username (`samkielsubs.cv/r/[username]`), Telegram referral code shown separately, invites list, paid invites, earnings, share buttons WhatsApp/Telegram/X. Website and Telegram referral identifiers do not need to tally.
- `/dashboard/settings` profile, connected accounts (Google, Telegram), password, email, notifications, delete account.
- `/dashboard/support` open a support request tied to an order.

### Admin
- `/lighthouse` admin entry. 4-digit code gate plus stronger security behind it, see section 13.
- `/lighthouse/products` add/edit/hide/show products, availability toggle, prices, coming soon toggle, supplier mapping, sort order. Hidden products vanish from shop/bot immediately, existing orders unaffected.
- `/lighthouse/orders` all orders, filters, order detail, resend delivery, manual fulfil, refund mark, notes.
- `/lighthouse/users` users, connected Telegram, balances, ban/unban, order history per user.
- `/lighthouse/referrals` referral ledger, manual credit/debit with reason, abuse flags.
- `/lighthouse/suppliers` all suppliers list, each supplier products/catalogue, account status, balance (Unicodes IDR and approx USDT, others in native currency), buffs/units left, low balance alerts and thresholds. `/lighthouse/balance` redirects here.
- `/lighthouse/proof` upload/crop/order proof screenshots, publish toggle.
- `/lighthouse/content` edit FAQ, setup guide text, announcements banner, coming soon cards.
- `/lighthouse/stats` full analytics, not light: website + bot funnel, traffic sources, conversion, revenue, referral, product, retention. See section 14.
- `/lighthouse/settings` shop pause, payment toggle, referral rates, announcement, admin security.

## 4. Core flows

### Buy on website, buff
1. Browse shop, tap buff size. Prices visible, no account needed to look.
2. Tap buy. If not logged in, register/login first, return to same product after auth. Referral code from link survives auth.
3. Checkout card: product, price, referral balance apply toggle if balance exists, final amount.
4. Enter 6-character Muse invite code. Inline button: where do I get the code? Opens guide panel without losing checkout. No Muse account route inside panel: TunnelBear Mexico, muse.ai join/log in, copy code, come back.
5. Pay with Bachs. If referral balance covers full amount, no Bachs step, confirm spend instead.
6. Live status screen: payment confirmed, funding your account with animated progress, done, token reflected, check your Muse balance. Same states as bot delivery card.
7. Order saved to history. Telegram notification if account connected. Referrer credit triggers on paid and delivered, see section 11.

### Buy on Telegram bot
Existing flow stays: choose buff, send invite code, where-do-I-get-the-code button before code entered, continue to pay, Bachs, funding animation, token reflected. Bot orders appear in website history once Telegram is connected, and immediately in admin either way.

### Connect Telegram
Seamless, Zox WhatsApp-connect style: one tap, auto update both places, no manual codes typed by user.
1. Dashboard/checkout: tap Connect Telegram.
2. Website creates short-lived signed connect token, opens bot deep link `t.me/samkielsubsbot?start=connect_[token]` (app on phone, web fallback).
3. Bot receives token, verifies signature/expiry, links Telegram id to website account automatically, replies connected with account email masked and username. No second confirm tap unless conflict.
4. Website polls/SSE connect status and updates in place without refresh: connected badge, bot orders/balance/referral history appear, dashboard re-renders. Bot immediately reads same account, balance, orders, username.
5. Unlink in settings, warning history splits. Reconnect same flow.
Edge cases: Telegram already linked to another website account, block with dynamic reason shown and support/admin override route. Website account already has different Telegram, require unlink first. Expired token: website regenerates one tap. Never merge balances silently, admin resolves conflicts. Some Telegram users have no username: store telegram id + display name, username nullable, never block connect/referral on missing Telegram username.

### Referral flow
1. Website: share `samkielsubs.cv/r/[username]`. Username required at registration, unique, change rules in settings (old link redirects for a grace period, admin can lock abusive names).
2. Telegram: share bot referral code/link separately. Codes do not need to match website username; both resolve to same account balance once attributed/linked.
3. New user registers with referral username stored, or starts bot with code.
4. When referred user pays and delivery succeeds, referrer earns credit. Pending until delivery confirmed, then available.
5. Referrer sees credit in balance ledger, bot and site, spends on any product at checkout.
Rules and rates in section 11.

### Setup flow, no Muse account
Guide page and checkout panel share one source of truth:
1. Download TunnelBear, connect to Mexico.
2. Keep it on, go to muse.ai, tap join/log in, create Muse account.
3. Copy 6-character invite code from Muse invite/referral section.
4. Come back, choose buff, send code, pay, check balance.
Screenshots for each step, added when samkiel supplies or approves captures.

## 5. Design system, Redline

Selected palette D:
- Warm black base: `#120A0A`
- Red primary: `#FF3B30`
- Amber secondary: `#FFB340`
- Cream text: `#FFF7ED`
Derived, to confirm in build:
- Surface: `#1C1111`, raised surface `#261616`, border `rgba(255,247,237,0.10)`
- Muted text: `rgba(255,247,237,0.62)`
- Success: keep semantic green only for token reflected and paid states, small use.
- Danger and red primary are close, so errors use amber border plus plain text, not red alone.

Feel: madly crazy, sleek, vote.samkiel.dev energy. Dark, glow, motion, big type, music. Separate samkiel subs identity, not SAMKIEL Ember. Redline is close to Ember warmth but red-led and louder, that separation is intentional and must stay visible in logo, type and motion so the two brands do not blur.

Typography proposal:
- Display: a heavy grotesk with tight tracking for hero and prices. Candidates to test in build: Clash Display, Space Grotesk bold, or Archivo Expanded. Pick one, self-host.
- Body/UI: Inter or Geist, clean at small sizes on phones.
- Mono accents: prices, order numbers, invite codes, balance figures. JetBrains Mono or Geist Mono.
- Lowercase casual voice in marketing copy, normal case in legal, checkout errors and admin.

Motion:
- Hero entrance stagger, price cards tilt/glow on hover, marquee strip for products and proof words.
- Scroll reveals, section numbers, big outlined background words.
- Checkout funding animation mirrors bot: dots cycling, then done state.
- Custom cursor on desktop only, never blocks taps on mobile.
- Respect `prefers-reduced-motion`, and a motion toggle in footer. Crazy must not mean unusable on a Tecno on 3G.
- Performance budget: hero interactive fast, images compressed, no heavy video autoplay. Music and motion load after first paint.

Music:
- Autoplay intent, browser reality: browsers block audible autoplay before interaction. Plan: start muted-safe, first tap/click anywhere fades music in, visible mute/unmute pill always on screen, choice remembered.
- Vibe: Tekcify-type phonk energy, not exact song. Source for samkiel select: Pixabay Music phonk https://pixabay.com/music/search/phonk/ or Uppbeat phonk https://uppbeat.io/music/category/phonk (check licence per track, commercial use, attribution). Licence saved in repo docs/admin, no ripped audio.
- Volume low by default, pause when tab hidden, never restart on every page change. Single audio element across navigation.

Components:
- Nav: logo, shop, how it works, setup, proof, referrals, login/dashboard, buy CTA, music pill.
- Hero: introducing something guys, subs at less rate, live product cards, proof chip token reflected, dual CTA buy on site / Telegram bot.
- Product card: category tag, name, what you get in one line, price, delivery type, buy button, coming soon state with notify me.
- Price selector: buff 1B/2B/3B segmented control, selected state red glow.
- Invite code input: 6 boxes or single field with example ABC123, where-do-I-get-the-code button, validation states.
- Status tracker: paid, funding, delivered, token reflected. Same words bot and site.
- Balance card: referral balance in naira value, ledger rows, 60-day expiry countdown.
- Proof card: screenshot, caption, date, cropped private details.
- FAQ accordion, announcement banner, toast system, empty states with next action.
- Admin tables: dense, filterable, mobile usable for order checks on the go.

Accessibility: contrast checked on cream over warm black, focus rings amber, tap targets 44px minimum, forms labelled, status never colour alone.

## 6. Data model

Reuse existing Neon Postgres and bot tables where they exist: `users`, `orders`, `order_items`, `events`, `messages`, `settings`, `leads`, `proof_items`, `order_drafts`, `referrals`. Website adds account layer on top, does not fork order truth.

New/changed tables, proposed:
- `accounts`: id, email unique, username unique required (website referral slug), password hash nullable, display name, avatar url, email verified at, created at, banned at.
- `auth_identities`: account id, provider (google, telegram, email-code), provider subject id, linked at. Unique per provider subject.
- `sessions`: account id, token hash, expires at, device label, last seen.
- `email_codes`: email, code hash, purpose (login, verify, reset), expires at, attempts.
- `telegram_links`: account id, telegram id unique, username, linked at, unlinked at.
- `products`: key, slug, category, kind (`buff-invite`, `ready-account`, future kinds), label, short label, price ngn, cost reference, supplier, supplier product id, enabled, coming soon, sort order, delivery note, updated by/at. Moves catalogue from code to DB so admin edits without deploy. Code catalogue becomes seed/fallback.
- `orders` additions: account id nullable (bot-only buyers), channel (web, telegram), invite code masked/hash handling per security section, referral balance applied ngn, cash paid ngn, referrer account id.
- `referral_codes`: account id, telegram code unique, created at. Website referral uses `accounts.username`; Telegram code is separate and need not tally. Both credit same balance ledger.
- `referral_attributions`: referred account/telegram id, referrer account id, source (web, bot), captured at, locked at first paid order.
- `balance_ledger`: account id, type (referral credit, spend, refund reversal, manual credit, manual debit, expiry), amount ngn signed, order id nullable, referral order id nullable, status (pending, available, spent, reversed, expired), expires at, reason, created at. Balance is sum of available ledger, never a naked editable number.
- `proof_items` reuse: image url, caption, sort, published.
- `content_blocks`: key, title, body, updated by/at. FAQ, setup, announcement.
- `admin_audit_log`: admin action, target, before/after summary, at. Every money or product change logged.
- `support_requests`: account id, order id nullable, message, status, created at.
- `suppliers`: key, name, kind, account label, enabled, balance cache + currency, low-balance threshold, last checked at, catalogue snapshot. Admin suppliers page reads this plus live API where available.
- `abuse_signals`: account/telegram id, hashed IP, device/browser fingerprint hash where consented, signal type, reason code, created at, expires at. Raw IP retention minimised, see section 11/13.
- `analytics_events`: full first-party events, see section 14.

Money stored as integer naira. Supplier costs stored separately in their currency, never mixed into customer price fields.

## 7. APIs

Website is Next.js, API routes or server actions, one backend truth shared with bot service.

Public:
- `GET /api/products` enabled and coming soon products, prices.
- `GET /api/proof` published proof.
- `GET /api/content/[key]` FAQ, setup, announcement.
- `POST /api/leads/notify` coming soon notify me, email or Telegram handle.

Auth:
- `POST /api/auth/register`, `POST /api/auth/login` email/password.
- `GET /api/auth/google` and callback.
- `POST /api/auth/email-code/request`, `POST /api/auth/email-code/verify` login link/code.
- `POST /api/auth/telegram/start` returns connect code and bot deep link.
- `POST /api/auth/telegram/confirm` called by bot service with signed payload.
- `POST /api/auth/logout`, `GET /api/auth/me`.

Customer:
- `GET /api/me/orders`, `GET /api/me/orders/[id]` with live status polling or SSE.
- `POST /api/checkout` create order, validate invite code for buff, apply balance, return Bachs checkout or balance-paid confirmation.
- `POST /api/webhooks/bachs` payment confirmation, idempotent, signature verified.
- `GET /api/me/balance`, `GET /api/me/referrals`, `POST /api/me/referrals/share` tracking optional.
- `PATCH /api/me/settings`, `POST /api/me/telegram/unlink`.

Admin, all behind admin auth:
- Products CRUD, orders list/detail/actions, users, referrals ledger manual entries, supplier balances, proof upload, content edit, stats, settings.
- Every write writes `admin_audit_log`.

Bot integration:
- Bot reads products, prices, balance, Telegram referral code from same DB. Website referral username resolves to same account.
- Bot order creation writes channel telegram, account id if linked.
- Internal service auth between website and bot for telegram confirm and notifications. Shared secret in env, never in client.

## 8. Auth

Routes in: email/password, Google, Telegram login/connect, email code or magic link.
- Username required on website registration (all routes: if Google/Telegram signup, pick username before first purchase/dashboard referral). Unique, lowercase slug rules, reserved names blocked (admin, lighthouse, samkiel, support, shop, etc).
- Email via **Resend**, sending domain samkielsubs.cv (SPF/DKIM/DMARC in DNS, see section 15). From address e.g. `samkiel subs <hello@samkielsubs.cv>`, reply-to support. Templates Redline, plain-text fallback: welcome, verify email, login code/link, password reset, order paid, funding/delivered/token reflected, referral credit earned, credit expiry warnings (30/7/1 days), Telegram connected, support reply. Transactional only in MVP, marketing only with explicit opt-in + unsubscribe.
- Passwords hashed with argon2 or bcrypt, never stored plain.
- Email codes short lived, attempt limited, hashed at rest.
- Google OAuth, verified email required, account linking by verified email only with user confirmation.
- Telegram: Login Widget for web login where suitable, plus connect-code flow for linking existing bot users. Verify Telegram hash server side.
- Sessions httpOnly secure cookies, rotating, logout everywhere in settings.
- Account required before purchase. Browsing, prices, proof, guide open to all.
- Referral code captured pre-auth in cookie and local storage, attached at registration, first code wins, cannot change after first paid order.
- Rate limits on login, code request, checkout, invite code attempts.

## 9. Payments, Bachs

- Bachs checkout same provider as bot, website return URL plus webhook as truth. Return page never marks paid by itself.
- Order states: draft, awaiting payment, paid, fulfilling, delivered, token reflected, failed/needs attention, refunded, expired.
- Balance plus cash split: ledger spend reserved at checkout creation, released if payment expires, committed on paid. Full balance payment skips Bachs.
- Idempotency keys on checkout create and webhook handling. Duplicate webhook never double fulfils or double credits referral.
- Amounts server computed from DB product price. Client price ignored.
- Failed payment keeps invite code and product selected, retry button, no new account friction.
- Refunds manual via admin in MVP, recorded in ledger and order notes. Automatic refund only if Bachs route proven.

## 10. Supplier fulfilment

Dynamic by product kind, same rule as bot admin fix:
- `buff-invite`: Unicodes Reseller API. Order with product `muse-token-1b`, target invite code, quantity equals B. Poll status, persist supplier order id, never repost unknown outcome, no double buy. Delivery done equals token reflected message.
- `ready-account`: link/account delivery flow, activation tracking, replace link admin action. Only for products where this is real.
- Future kinds added as catalogue kind plus fulfilment handler, admin and stats adapt by kind. No link language on buff anywhere: admin, stats, history, emails, notifications.
- Supplier balance checks: Unicodes `GET /balance`, IDR plus approx USDT with labelled rate, buffs left at current per-1B cost. Low balance alert to samkiel before it blocks sales, threshold set in admin.
- Shop pause switch stops new checkouts site and bot, existing paid orders still fulfil or refund path shown.
- Fulfilment failure: buyer sees honest status and support button, admin alert, retry only when safe, refund or manual fulfil from admin.

## 11. Referral balance, the legal tender

Name proposal: **Subs Credit**, shown as balance in naira. Alternatives for samkiel pick: samkiel credit, redline credit, subs balance. Recommendation: Subs Credit, clear to first timers, works across products. Unit is naira value, 1 credit equals ₦1 at checkout. No cash withdrawal, no transfer between users in MVP.

Earning rule, clarified by samkiel 29 Dec 2026: refer 3 people who bought = earn equivalent of what they bought. Not a one-time first-order-only scheme in wording; design as per-purchase earning:
- **Proposed, flag decision:** every paid, delivered order by a referred user earns referrer one third of that product price, credited after delivery. Three referred buff 1B purchases (₦500 each) earn ~₦167 x3 = ~₦500, one free buff 1B. Three referred ₦3,500 purchases earn ~₦3,500. Repeat purchases by same referred user also earn one third under this proposal, capped by anti-abuse/margin admin settings (per-referrer daily/monthly cap, per-referred cap, product referral rate toggle). Admin can switch to first-order-only per product if margin requires, default proposed is every delivered order.
- Rounding floor whole naira, ledger per credit. Pending payment to delivered/token reflected, then available. Refund/failed delivery reverses.
- No buying credits. Credits are referral-earned only; direct purchase is Bachs cash. Buying credits would add steps, rejected by samkiel.

Spending:
- Partial use, any amount up to total, rest Bachs. Every product, site and bot, same balance.
- **Expiry 60 days** from credit date (samkiel approved 29 Dec, not 180). Any paid purchase by credit holder extends all their available credits to 60 days from that purchase. Warnings dashboard/bot/email 30/7/1 days before expiry via Resend + bot.
- No cash out/transfer/selling, admin manual adjustment with reason/audit.

Anti-abuse, IP/device/account:
- No self-referral: same account, Telegram id, email, username, payment identity, Muse invite code pattern, device, or IP where detectable. Second Telegram account on same phone/IP referring first is blocked.
- IP marking: store hashed IP + timestamp on register, referral attribution, checkout, bot connect where available. Same hashed IP/device across referrer and referred within risk window flags/blocks credit, dynamic reason shown to user e.g. "referral credit blocked: same network/device as referrer" with appeal/support route. Reasons are dynamic codes (same_ip, same_device, same_telegram, same_payment, velocity, refund_pattern), admin sees signal detail, user sees plain reason, not raw IP of other person.
- Shared networks (school/hostel/NAT) false positives: block is credit-level first, not account ban; admin override/appeal in `/lighthouse/referrals`, override logged. Privacy: hash IPs with salt, short retention (propose 90 days abuse signals), disclose in privacy page, never sell/share.
- One referrer per referred account locked at attribution/first paid order, velocity flags, freeze balance pending review with support route.
- Margin guard per product in admin: referral earn amount, supplier cost, estimated margin; disable earn per product if needed.

Open referral decision: confirm every-delivered-order earning (proposed) vs first-order-only, and caps. Name decision in section 18.

## 12. Admin, /lighthouse

Entry: `/lighthouse`. samkiel logs in with his hello@samkiel.dev account (admin role) plus 4-digit PIN gate he supplied privately. PIN value never written in plan/docs/code/chat summaries. Stored hashed in env/DB, changeable in settings.

PIN alone is not enough security for money controls. Layered plan:
- Account login (hello@samkiel.dev, admin role) first, then PIN gate to enter `/lighthouse`. Sensitive actions re-enter PIN; optional Telegram confirm later.
- Rate limit and lockout on PIN attempts, alert on repeated failures.
- Session short lived, re-enter PIN for refunds, manual balance credit, product price change, shop pause.
- Admin audit log on every write.
- Noindex, no public links to `/lighthouse`, robots disallow, generic 404 for non-admin probing where feasible.

Admin can do without codebase:
- Products: add, hide/show, availability toggle, edit price, coming soon, supplier mapping, sort, delivery note. Changes reflect site+bot immediately.
- Orders: search, filter by status/channel/product, view invite code masked with reveal logged, resend delivery, manual fulfil, mark refunded, notes.
- Users: view, ban, balance, linked Telegram, orders.
- Referrals: ledger, manual credit/debit with reason, freeze.
- Suppliers: list all suppliers, their products/catalogue, account status, balances (Unicodes IDR/USDT approx + buffs left, others native), low-balance alerts/thresholds, last checked, enable/disable supplier route.
- Proof: upload, caption, crop guidance, publish order.
- Content: FAQ, setup guide, announcement banner, coming soon text, music track and licence note.
- Stats: funnel, sales, product breakdown, referral cost, supplier spend estimate.
- Settings: shop pause, referral rate/expiry, announcement, PIN change.

## 13. Security

- Secrets in env only: Bachs, Unicodes, Google OAuth, Telegram bot token, DB, session secret, admin PIN hash. Never client, never docs.
- Invite codes: needed for fulfilment, store encrypted or masked after delivery, admin reveal logged, never in analytics or logs plain.
- Webhooks signature verified, idempotent.
- CSRF protection on cookie auth mutations, secure httpOnly sameSite cookies.
- Rate limits: auth, email code, checkout, PIN, support.
- Input validation server side on every API, product price and balance computed server side.
- File uploads proof only, image types, size cap, strip metadata.
- Backups: Neon point in time, export orders/ledger regularly from admin.
- Privacy: collect minimum. Email, Telegram link if connected, order and invite code for delivery. No selling data. Delete account route with order records retained only where payment law requires, explained in privacy page.

## 14. SEO and analytics

Crazy SEO, approved:
- Google Search Console: add samkielsubs.cv domain property (DNS TXT verification), submit sitemaps, monitor indexing/coverage, fix crawl errors. Also Bing Webmaster optional.
- Sitemaps: `sitemap.xml` index plus product, guide/setup, proof, FAQ/legal sitemaps, auto-updated when admin adds/hides products/content. Hidden/coming-soon handling deliberate: coming soon indexable only if real content, hidden excluded.
- `robots.txt`: allow public shop/product/guide/proof/faq/referrals/about/legal; disallow `/lighthouse`, `/dashboard`, `/login`, `/register`, checkout, APIs. Noindex headers/meta on dashboard/admin/auth/checkout/order pages.
- Canonical URLs apex samkielsubs.cv, www redirect, trailing-slash consistency, hreflang not needed MVP (en-NG).
- Per-page title/description, Open Graph/Twitter cards Redline, share image per product, alt text, semantic headings, internal linking shop <-> setup <-> proof <-> FAQ <-> referrals.
- Structured data JSON-LD: Organization, WebSite, Product/Offer (real price/availability only), FAQPage matching visible FAQ, BreadcrumbList. No fake ratings/reviews.
- Indexable landing content: Muse buff Nigeria, Muse setup TunnelBear Mexico guide, how buff tokens work, product pages, proof page. Honest, no keyword stuffing/doorway pages.
- Performance Core Web Vitals budget, image compression, preconnect Resend/Bachs only where needed, music/motion after first paint.
- Analytics full, not light/privacy-light: first-party `analytics_events` + admin dashboard, plus GA4/Search Console if samkiel approves consent banner. Track website + bot: sessions, sources/UTM/referrer, landing page, product views, buy taps, auth starts/completions by method, username/referral attribution, checkout start, invite code saved/guide opened, payment start/paid/failed, funding/delivered/token reflected, repeat purchase, retention cohorts, referral shares/invites/earn/spend/expiry, Telegram connect rate, supplier failures, revenue/refunds/credit cost, funnel conversion by source/product/channel, search terms landing. Bot events merged: start/open, catalogue, draft, code, paid, delivered.
- Consent/privacy: cookie/consent banner for non-essential analytics/ads, honour opt-out, no invite codes/emails/payment details/passwords/PIN in analytics, IP hashed/truncated for analytics, retention stated in privacy page, data export/delete route.
- Weekly summary samkiel: sales, conversion by source, referral cost, supplier balances, failures, SEO impressions/clicks top pages.

## 15. Deployment and domain

- Frontend/backend: Next.js on Vercel, existing samkielteam account route, project samkiel-subs.
- Bot service stays on Render, same Neon DB. Website and bot share DB, not code deploys.
- Domain samkielsubs.cv: when build done, give samkiel exact DNS records to point: Vercel apex/www records, Resend SPF/DKIM/DMARC + return-path, Google Search Console TXT verification. samkiel points DNS at registrar, then verify SSL, email sending, Search Console, sitemap submission. Do not launch public post until DNS/email/SEO verified.
- Env per environment: production, preview with test Bachs/supplier mock where available, never real fulfilment from preview.
- Migrations versioned, seed products from current catalogue, feature flags for shop pause and coming soon.
- Health checks: website `/api/health`, bot health existing, uptime alerts.
- Rollback: Vercel instant rollback, DB migrations backward compatible in MVP.

## 16. Phases

### Phase 0, approval and assets
- samkiel approves this plan, referral name/rules, music route, proof screenshots supplied, supplier coming soon list confirmed.
- DNS access confirmed, Bachs website checkout credentials/return URLs confirmed, Google OAuth app created.

### MVP, sell buff on site and bot as one shop
- Redline design system, home, shop, product, setup, proof, FAQ, legal, support.
- Auth email/password, Google, email code, Telegram connect.
- Checkout buff with invite code, where-do-I-get-the-code panel, Bachs, balance apply, live status.
- Dashboard orders, balance ledger, referrals, settings.
- Referral Subs Credit earn/spend both doors.
- Admin `/lighthouse` products, orders, users, referrals, supplier balance, proof, content, stats, settings.
- Bot reads DB products/balance/referral, orders shared.
- Full analytics, crazy SEO/Search Console/sitemaps/robots/schema, Resend emails, music with mute pill.

### V2, after MVP sales prove flow
- New products live as suppliers proven, ready-account flow on site.
- Repeat purchase referral earning if margin allows.
- Notify me launches, waitlist conversion.
- Support inbox in admin, canned replies.
- Promo codes, bundles, gift purchase for a friend invite code.
- PWA install prompt, push notifications if demand shows.
- Testimonials once real, with permission.

### Later
- Wallet top-up with cash, only if users ask and accounting is ready.
- Affiliate tiers for big referrers.
- API for resellers, only with abuse controls.

## 17. Risks

- Supplier outage or balance empty: low balance alerts, shop pause, honest status, refund path.
- Unicodes product/price change: admin supplier mapping, price check before enabling, margin shown.
- Bachs webhook failure: polling reconciliation job, admin manual verify, never fulfil on return page alone.
- Referral abuse: delivery-gated credit, self referral blocks, velocity flags, freeze.
- Music copyright: licensed track only, licence saved.
- Autoplay annoyance: mute pill, remembered choice, low volume, reduced motion respect.
- Account linking conflicts: block silent merges, admin resolution.
- Muse policy/region changes affecting setup guide: guide versioned in admin content, update fast, no guarantees promised beyond delivery.
- Trust: no fake proof, prices and status honest, support visible.

## 18. Open questions for samkiel approval

1. Referral name: Subs Credit recommended. Approve or pick another.
2. Referral expiry: **60 days approved**, purchase extends all credits to 60 days, warnings 30/7/1 days.
3. Referral earn: proposed every paid delivered referred order earns one third, caps in admin. Confirm vs first-order-only.
4. Coming soon products: confirm exact list from suppliers to display, names only or with expected price hidden until live.
5. Music: pick phonk track from Pixabay/Uppbeat links in section 5, licence checked before use.
6. Proof screenshots: supply token reflected captures, confirm cropping of private details.
7. Admin security: **hello@samkiel.dev account login + PIN gate approved**, PIN never written.
8. Support channel promise: Telegram bot, WhatsApp, email, response time wording.
9. Refund policy wording: failed delivery refund, wrong invite code entered by buyer, delivered buff no refund. Confirm.
10. Launch scope: MVP as above, or cut anything to ship faster.

## 19. Approval gate

Plan approved 29 Dec 2026 with section 18 remaining picks (credit name, earn repeat rule, coming soon list, music track, proof, support/refund wording). Build can start on approved scope; those picks needed before launch/referral go-live.
After approval, build order: design system and pages, auth, catalogue DB, checkout and Bachs, fulfilment status, dashboard, referrals, admin, bot sync, analytics, DNS launch, live test purchase buff 1B end to end before public post.
