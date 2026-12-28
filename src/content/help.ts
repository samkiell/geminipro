// The /help hub (Prompt A section 9). samkiel must review every line before launch.
// Plain text, lowercase, short, no em dashes. The refund and replacement wording here is the
// one source of truth: the agent and other messages point here instead of restating it.

export type HelpPage = 'how' | 'get' | 'activate' | 'plan' | 'policy' | 'offer';

export interface HelpContext {
  unitPriceNgn: number;
  feeLine: string;
  supportLocal: string;
  offerText: string;
  maxQtyPerOrder: number;
  paymentWindowMinutes: number;
}

export const HELP_HUB_TEXT = "how can i help? tap a topic below.";

export const HELP_TOPICS: { page: HelpPage; label: string }[] = [
  { page: 'how', label: 'how it works' },
  { page: 'get', label: 'what you get' },
  { page: 'activate', label: 'how to activate' },
  { page: 'plan', label: 'before you buy' },
  { page: 'policy', label: 'refunds and expiry' },
  { page: 'offer', label: 'offer status' },
];

export const POLICY_TEXT = 'buff (main): tokens added to your own Muse account with your 6-character invite code, new accounts max 3B. ready-made (secondary): account or OTP login, use VPN US/Canada, do not change account info or password, save it immediately. no warranty, no refund. report a delivery problem on whatsapp right away.';

export function helpPage(page: HelpPage, c: HelpContext): string {
  switch (page) {
    case 'how':
      return ['how it works','buff (main): tokens to your own Muse account','1. choose buff 1B, 2B or 3B','2. send your 6-character Muse invite code','3. pay on the secure Bachs checkout','4. tokens land on your account, check your balance','buff 1B ₦500 · buff 2B ₦900 · buff 3B ₦1,200 + fee','ready-made accounts also available: 1B ₦800 · 2B ₦1,500 · 30-31B ₦5,000 + fee'].join('\n');
    case 'get':
      return ['what you get','buff (main): tokens added to your own Muse account using your invite code.','ready-made (secondary): a Muse account or OTP login for the selected bundle.','ready-made only: use VPN US/Canada, do not change account info or password.','no warranty, no refund.'].join('\n');
    case 'activate':
      return ['how to use your delivery','buff: wait for done, then check your own Muse account balance.','ready-made: save the account or OTP login immediately, turn on VPN US/Canada, sign in, do not change account info or password.'].join('\n');
    case 'plan':
      return ['before you buy','buff is the main option: tokens added to your own Muse account. you need your 6-character Muse invite code, new accounts max 3B.','ready-made is secondary: a separate account or OTP login, not your personal account.',`not sure? whatsapp ${c.supportLocal} before you buy.`].join('\n');
    case 'policy':
      return ['refunds and expiry', POLICY_TEXT, `support: whatsapp ${c.supportLocal}`].join('\n');
    case 'offer':
      return ['offer status', `🔥 ${c.offerText}.`, 'buff lands on your own account. ready-made delivery, save it as soon as it arrives.'].join('\n');
  }
}
