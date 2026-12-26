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

export const POLICY_TEXT = 'delivery is a ready-made Muse account or OTP login. use VPN US/Canada, do not change account info or password, and save it immediately. no warranty, no refund. report a delivery problem on whatsapp right away.';

export function helpPage(page: HelpPage, c: HelpContext): string {
  switch (page) {
    case 'how':
      return ['how it works','1. choose 1B, 2B, 10B or 30-31B','2. pay on the secure Bachs checkout','3. your Muse delivery lands here after payment','1B ₦800 · 2B ₦1,500 · 10B ₦3,000 · 30-31B ₦5,000 + fee'].join('\n');
    case 'get':
      return ['what you get','a ready-made Muse account or OTP login for your selected token bundle.','use VPN US/Canada.','do not change account info or password.','no warranty, no refund.'].join('\n');
    case 'activate':
      return ['how to use your delivery','1. save the account or OTP login immediately.','2. turn on VPN US/Canada.','3. sign in with the delivery details.','4. do not change account info or password.'].join('\n');
    case 'plan':
      return ['before you buy','this is a ready-made account or OTP login, not tokens added to your personal account.',`not sure? whatsapp ${c.supportLocal} before you buy.`].join('\n');
    case 'policy':
      return ['refunds and expiry', POLICY_TEXT, `support: whatsapp ${c.supportLocal}`].join('\n');
    case 'offer':
      return ['offer status', `🔥 ${c.offerText}.`, 'save your delivery as soon as it arrives.'].join('\n');
  }
}
