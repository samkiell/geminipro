# samkiel subs

Telegram shop ([@samkielsubsbot](https://t.me/samkielsubsbot)) for samkiel subs. It sells Muse token bundles only for now: 1B ₦800, 2B ₦1,500, 10B ₦3,000 and 30-31B ₦5,000, plus checkout fee. Buyers select one bundle, pay in NGN through [Bachs](https://docs.bachs.io), and after the verified webhook the bot orders that exact supplier product through the Gemini Pro reseller API at `https://api.renqis.online/api/reseller/v1` and delivers the ready-made Muse account or OTP login. Delivery warnings shown before payment and on delivery: use VPN US/Canada, do not change account info or password, save it immediately, no warranty and no refund. The catalogue is category-based in `src/catalogue.ts`; the legacy Gemini product is retained disabled for old orders, so other offers can be added later without changing the order flow.

- Product requirements: [docs/PRD.md](docs/PRD.md)
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

Stack: Node.js 22, TypeScript, Fastify, grammY, Drizzle + Neon Postgres, zod, pino, vitest.

## Shop suspended (November 2026)

Sales and owner alerts are disabled by default. `SHOP_PAUSED=true` blocks new checkouts and referral rewards, and suspends scheduled payment nudges, delivery reminders, stock alerts and sales summaries. `OWNER_NOTIFICATIONS_ENABLED=false` stops outgoing **owner** email, Telegram and ntfy alerts, including service-start and crash alerts. Incoming Telegram messages can still receive replies, and existing order history stays accessible.

**Paid orders are not abandoned:** Bachs webhooks, late-payment verification and paid-order recovery/delivery continue to run. No database records or reseller credentials are removed.

To resume later, set `SHOP_PAUSED=false` in the Render environment and redeploy, then use the admin `/resume` command if the database pause is also set. Enable owner notifications separately with `OWNER_NOTIFICATIONS_ENABLED=true` and redeploy. Do not rely on `/resume` alone while `SHOP_PAUSED=true`. For a manually configured Render service, the code defaults still apply even if `render.yaml` is not synced. External service messages (Render/Bachs account emails or UptimeRobot alerts) are controlled in those services, not here.

## Setup

1. Install Node.js 22 or newer and pnpm (`corepack enable`), then install dependencies:

   ```sh
   pnpm install
   ```

2. Create a Neon project and copy the **pooled** connection string (it contains `-pooler` in the host and ends with `?sslmode=require`).

3. Create your env file and fill it in. Every variable is described in `.env.example`.

   ```sh
   cp .env.example .env
   ```

   The app validates the environment at boot and prints every missing or invalid variable, then exits.

4. Create the tables:

   ```sh
   pnpm db:migrate
   ```

   This only needs `DATABASE_URL`, so you can run it before the rest of `.env` is filled in.

5. Start the dev server (restarts on file changes):

   ```sh
   pnpm dev
   ```

   Check it: `curl http://localhost:3000/health` returns `{"ok":true,"db":"ok"}`. It returns 503 if the database is unreachable.

   In development the bot reads Telegram updates by long polling, so you can chat with it without a public URL. Polling removes any webhook set on the same bot, so after testing locally run `pnpm webhook:set` again before relying on the deployed service.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | run `src/index.ts` with reload |
| `pnpm build` | compile to `dist/` |
| `pnpm start` | apply pending migrations, then run the compiled server (what Render runs) |
| `pnpm typecheck` | type check `src` and `test` |
| `pnpm lint` | ESLint |
| `pnpm test` | vitest |
| `pnpm db:generate` | generate a new SQL migration after editing `src/db/schema.ts` |
| `pnpm db:migrate` | apply pending migrations |
| `pnpm mock:reseller` | run the mock reseller API on port 4010 (the app already runs it itself when `RESELLER_MOCK=true`) |
| `pnpm order:test [qty] [telegramId]` | sandbox only: create an order and print its Bachs checkout link; `--cancel` cancels it |
| `pnpm eval:agent [names]` | send scripted buyer messages through the fast path and the real Groq models; checks decisions and replies, prints p50/p95 latency |
| `pnpm proof:optimize` | resize and compress the screenshots in `assets/proof/` (1280px, JPEG, under 1 MB) |
| `pnpm webhook:set` | point Telegram at `PUBLIC_URL`, register the command menus, print the Bachs webhook URL |

## Test mode and live mode

Bachs sandbox keys (`sk_sandbox_`) must run with `RESELLER_MOCK=true`, and live keys (`sk_live_`) with `RESELLER_MOCK=false`. The app refuses to boot otherwise, because a sandbox payment must never spend the real reseller balance and a real payment must never get a mock delivery. The key also picks the Bachs environment: `sk_sandbox_` talks to `sandbox-api.bachs.io`, `sk_live_` to `api.bachs.io`.

## Payments (Bachs)

1. In the Bachs dashboard, set **who pays the processing fee** to the customer (`fee_preference: customer_pays`) and keep `GROSS_UP=false`. Bachs then adds the exact fee at checkout and you receive the full price. If you keep `org_pays`, set `GROSS_UP=true` so the bot adds the fee itself. The app checks this at boot and alerts if they disagree.
2. Add a webhook endpoint at `https://<your service>/bachs/webhook` for the events `checkout.completed`, `collection.succeeded` and `checkout.expired`, and put its signing secret in `BACHS_WEBHOOK_SECRET`. Sandbox and live each need their own endpoint and secret.
3. To receive sandbox webhooks on your machine without a public URL, run `bachs listen --forward-to localhost:3000/bachs/webhook --events checkout.completed,collection.succeeded,checkout.expired` and use the `whsec_` secret it prints.

An order is only marked paid after the signature checks out and Bachs itself reports the checkout as completed, in NGN, for at least the order amount. Anything else holds the order as `needs_attention` and alerts the owner.

The mock reseller keeps everything in memory. While it runs, `POST http://127.0.0.1:4010/__mock/control` changes its behaviour, for example `{"set":{"stock":0}}`, `{"faults":["timeout"]}` or `{"failNthItem":{"n":2}}`. `GET /__mock/state` shows the current state.

## Deploy to Render

The service is a free Render web service described by `render.yaml`: Node 22, build `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build`, start `pnpm start`, health check `/health`. `pnpm start` applies pending migrations, then boots, so a fresh clone with only env vars set deploys on its own. A fresh database gets its tables on first boot, and later boots skip migrations that are already applied.

A service created by hand with Render's defaults also works: build `npm install; npm run build`, start `npm start` (it runs the migrations), even with `NODE_ENV=production` (TypeScript and `@types/node` are regular dependencies for this reason). `/health` shows the deployed commit (`"commit":"2c4d24a"`).

### 1. Neon

1. Use your Neon project (or a separate branch for production) and copy the **pooled** connection string: `-pooler` in the host, `?sslmode=require` at the end. That is `DATABASE_URL`.
2. Nothing else to do: the first deploy creates the tables.

### 2. Render

1. Push the repo to GitHub. In Render: **New > Blueprint**, pick the repo. Render reads `render.yaml`.
2. Render asks for every variable marked `sync: false` (table below). The rest already have values in `render.yaml`.
3. Deploy. When it is live, open `https://<service>.onrender.com/health`: it should say `{"ok":true,"db":"ok"}`.
4. Put that URL in `PUBLIC_URL` on Render if you did not already, and redeploy.
5. On your machine, with the same `PUBLIC_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and `ADMIN_TELEGRAM_IDS` in `.env`, run `pnpm webhook:set`. It points Telegram at `/telegram/webhook`, registers the command menus and prints the Bachs webhook URL.
6. Add that Bachs webhook endpoint in the Bachs developer portal, put its signing secret in `BACHS_WEBHOOK_SECRET` on Render, and redeploy.
7. Local runs stay off the live shop. Once production runs with a live Bachs key it marks its database: `pnpm dev` with that `DATABASE_URL` refuses to start (a run already going stops its reconciler), and local polling never deletes a webhook that is set. For local work use a separate Neon branch and a second bot from BotFather.

| Variable (set in Render) | What to put |
|---|---|
| `PUBLIC_URL` | `https://<service>.onrender.com` |
| `TELEGRAM_BOT_TOKEN` | from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | a long random string, for example `openssl rand -hex 32` |
| `ADMIN_TELEGRAM_IDS` | your Telegram user id, comma separated for more admins |
| `BACHS_SECRET_KEY` | `sk_sandbox_...` to start, `sk_live_...` at launch |
| `BACHS_WEBHOOK_SECRET` | the signing secret of the Bachs webhook endpoint for that environment |
| `BACHS_BASE_URL` | leave empty (the key picks sandbox or live) |
| `RESELLER_MOCK` | `true` with a sandbox key, `false` with a live key |
| `TELEGRAM_BOT_USERNAME` | `samkielsubsbot` after BotFather username change/availability is confirmed |
| `RESELLER_BASE_URL` | `https://api.renqis.online/api/reseller/v1` |
| `RESELLER_API_KEY` | existing supplier API key already in Render; keep it there, never commit or print it (any value while `RESELLER_MOCK=true`) |
| `RESELLER_PRODUCT_ID` | legacy Gemini supplier product id for old orders; keep until no old orders are open |
| `RESELLER_MUSE_1B_PRODUCT_ID` | live supplier id for Muse 1B from authenticated `GET /api/reseller/v1/products`, verified by name/price/stock |
| `RESELLER_MUSE_2B_PRODUCT_ID` | live supplier id for Muse 2B from authenticated `GET /api/reseller/v1/products`, verified by name/price/stock |
| `RESELLER_MUSE_10B_PRODUCT_ID` | live supplier id for Muse 10B from authenticated `GET /api/reseller/v1/products`, verified by name/price/stock |
| `RESELLER_MUSE_30B_PRODUCT_ID` | live supplier id for Muse 30-31B from authenticated `GET /api/reseller/v1/products`, verified by name/price/stock |
| `SHOP_PAUSED` | keep `true` until supplier ids, bot username, Bachs webhook/return URL, Telegram webhook and proof screenshots are verified and samkiel tests |
| `GROQ_API_KEY` | from the Groq console |
| `DATABASE_URL` | the Neon pooled connection string |
| `ALERT_EMAIL`, `ALERT_EMAIL_FROM`, `RESEND_API_KEY` | where alerts go and who sends them (Resend, verified domain) |
| `NTFY_TOPIC` | a long, hard to guess topic; subscribe to it in the ntfy app |
| `SALES_CUTOFF` | optional, leave empty |

### 3. Keep it awake (UptimeRobot)

Free Render services sleep after 15 idle minutes and take about a minute to wake (Telegram and Bachs retry meanwhile, and the reconciler catches up). In [UptimeRobot](https://uptimerobot.com) add an **HTTP(s)** monitor on `https://<service>.onrender.com/health` every **10 minutes**. It keeps the service awake and alerts you if `/health` fails (it returns 503 when the database is unreachable). One always-on free service fits in Render's monthly free hours.

### 4. Sandbox first, then live

With `sk_sandbox_` and `RESELLER_MOCK=true` the deployed bot runs end to end with no real money: sandbox payments, mock deliveries from the built in mock reseller (it runs inside the app on 127.0.0.1). To go live:

1. In Bachs, create the **live** webhook endpoint (same URL, live mode) and copy its signing secret. Check the live account's fee setting (`customer_pays` with `GROSS_UP=false`).
2. Confirm BotFather display name `samkiel subs` and username `@samkielsubsbot` availability/change first. Set `TELEGRAM_BOT_USERNAME=samkielsubsbot`, `RESELLER_BASE_URL=https://api.renqis.online/api/reseller/v1`, keep the existing `RESELLER_API_KEY` in Render, keep legacy `RESELLER_PRODUCT_ID`, and set all four `RESELLER_MUSE_*_PRODUCT_ID` values from authenticated `GET /api/reseller/v1/products` after verifying each name, price and stock. Keep `SHOP_PAUSED=true` during this step.
3. On Render set `BACHS_SECRET_KEY=sk_live_...`, `BACHS_WEBHOOK_SECRET=<live signing secret>` and `RESELLER_MOCK=false` in one go (the app refuses to boot with a mismatched pair), then redeploy. Confirm Bachs webhook/return URL and Telegram webhook after the rename.
4. Replace or disable Gemini-era proof screenshots and check any stored offer text. Only then set `SHOP_PAUSED=false`, redeploy, use `/resume` if the database pause is set, and make one small real purchase after samkiel tests.

### 5. Reseller balance

Supplier costs currently recorded in the catalogue are $0.21 for 1B, $0.45 for 2B, $1.05 for 10B and $1.46 for 30-31B. Top up the supplier balance before launch. `/balance` still reports the legacy/default supplier product, so verify each Muse product ID, name, price and stock from authenticated `GET /api/reseller/v1/products` before unpausing. Paid orders that waited on balance or stock are retried by the reconciler.

## What buyers see

- **Commands**: `/start`, `/buy`, `/history`, `/invite`, `/help`. `/myid` (unlisted) answers anyone with their Telegram id. Everything else is chat ("i need 30b", "where is my delivery", "who made you").
- **Buying**: `/buy` shows the four Muse bundles. Selecting one opens a draft card with all bundle choices, the selected price, delivery warning, [continue] and [cancel]. No order exists until [continue]. Then the same message becomes the Bachs payment card with [pay now] and countdown, then paid/getting delivery, then delivered. One order is one bundle and one supplier purchase.
- **Channel gate**: [continue] only works for members of @samkieldevtg (`GATE_CHANNEL`). Others are asked to join and tap [i have joined ✅]; the selected bundle is kept. The bot must be an admin of the channel. If the check itself fails, buyers are let through and you get an alert.
- **Delivery**: the account/OTP value in a tap-to-copy code block, with VPN/no-password-change/no-warranty warning, [need help] and [invite & earn 🎁].
- **Referrals**: `/invite` shows the buyer's link (`?start=ref_<code>`), progress and free bundles earned. Every 3 friends whose first paid order is delivered earn 1 free Muse 1B bundle, up to 3 (`REFERRAL_THRESHOLD`, `REFERRAL_MAX_REWARDS`). Free bundles are bought and delivered like normal orders and show in /history.
- **Saving delivery**: the buyer taps ✅ after saving it and confirms; the delivery is closed in every message that showed it and never shown again.
- **History**: orders as buttons, each with its card and [show my delivery] while open.
- **Buttons disappear** once their job is done; stale taps say "this button has expired".
- **One model call per message at most**: the model only picks an intent and writes a short reply, code shows everything else. Greetings, "how much", "buy", "my orders", "is this real", "help" and "support" cost no call at all. When Groq is rate limited, the bot answers instantly with scripted replies that still open the card, history, help pages and proof, in english or pidgin.
- **Proof**: "is this real" gets a fixed honest text and the proof album. Replace or disable Gemini-era screenshots before Muse launch.

> Groq's free tier (about 8,000 tokens a minute per model) is not enough for launch traffic: one call costs about 750 tokens, so roughly 10 messages a minute per model. Upgrade the Groq plan before launch and check its limits page in the Groq console.

Admins (ids in `ADMIN_TELEGRAM_IDS`; send `/myid` to the bot to get yours, and check the boot log line "admin ids configured") also get `/admin`, `/balance`, `/stats`, `/allorders`, `/order`, `/resend`, `/replace`, `/pause`, `/resume`, `/offertext`, `/leads`. Nobody else sees or can run them. `/admin` opens a panel with a button for every one of them: orders open with a tap, "find an order" and "change offer text" ask for a reply, and replace asks to confirm because it costs money. Run `pnpm webhook:set` to register both menus.

The offer line ("offer ending very soon") is a setting, not code: change it with `/offertext last 50 bundles left`. Buyer facing text never states an end date.

## Alerts and the reconciler

Every alert goes out at once to email (Resend, from `ALERT_EMAIL_FROM` to `ALERT_EMAIL`), to each admin's Telegram chat, and to the ntfy topic in `NTFY_TOPIC` (install the ntfy app and subscribe to it). A channel that fails is logged and the others still go. Alerts never contain a link.

- **Always, per order**: a paid order that could not be fulfilled, a payment held for review.
- **Any error or crash in production**, within seconds: every line logged at error level (failed reconciler steps, request errors, database unreachable, unhandled rejections, crashes) becomes an alert with its message, context and cause. The same error comes at most once per 30 minutes, with a count of its repeats, and at most 10 error alerts per 30 minutes. Never in development.
- **At most once per 30 minutes per trigger** (remembered across restarts): low stock or low reseller balance, reseller key rejected, bad webhook signatures, more than 5 scripted replies in 5 minutes (Groq rate limited), no proof screenshots yet, fee setup mismatch, service restarted.
- **Sales summary every 5 hours** (`SUMMARY_EVERY_HOURS`), none from 23:00 to 07:00 WAT (the 07:00 one covers the night): sales since the last summary, today and all time, open orders, the reseller balance and stock, activations, referrals and AI usage.
- **Also**: channel gate check failing (failed open), free referral bundles waiting on a pause or on stock.

The reconciler runs at boot and then every 30 seconds (balance every 5 minutes). It expires unpaid orders and retires their cards, deletes draft carts older than a day, grants referral rewards that were waiting, asks Bachs about unpaid checkouts up to a day old in case a webhook was lost, finishes paid orders that never started or whose fulfilment died mid way (the reseller idempotency keys make that safe), retries paid orders stuck for lack of balance or stock every 10 minutes, and sends payment nudges and delivery reminders.

## Review before launch

samkiel must read these two files line by line; the bot says what they say.

- [ ] `src/knowledge/owner.ts`: every fact about samkiel is true and public, nothing private (no matric number, birth date, family, church, finances, supplier, costs, margins, balance).
- [ ] `src/content/help.ts`: how it works, what you get, delivery steps, before-you-buy answer, and the no-warranty/no-refund policy are exactly what you will honour.
- [ ] `src/agent/prompt.ts` and `src/bot/views.ts`: the price, fee wording and support number read right.
- [ ] `/offertext` set to what you want buyers to see.
- [ ] `pnpm eval:agent` passes (it costs about 15 Groq calls).
- [ ] Proof screenshots in `assets/proof/` (or sent with `/addproof`): every one real, unedited apart from blurring, with emails, names and phone numbers blurred. Run `pnpm proof:optimize`. See `assets/proof/README.md`.
- [ ] Groq plan upgraded from the free tier (see above).

## Changing the database schema

1. Edit `src/db/schema.ts`.
2. `pnpm db:generate` writes a new SQL file to `src/db/migrations/`. Read it before committing.
3. `pnpm db:migrate` applies it.

Never edit a migration that has already been applied to a real database. Add a new one.
