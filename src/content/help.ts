// The /help hub (Prompt A section 9). samkiel must review every line before launch.
// Plain text, lowercase, short, no em dashes. The refund and replacement wording here is the
// one source of truth: the agent and other messages point here instead of restating it.

export type HelpPage = 'setup' | 'how' | 'get' | 'activate' | 'plan' | 'policy' | 'offer';

export interface HelpContext {
  unitPriceNgn: number;
  supportLocal: string;
  offerText: string;
  maxQtyPerOrder: number;
  paymentWindowMinutes: number;
}

export const HELP_HUB_TEXT = "how can i help? tap a topic below.";

export const HELP_TOPICS: { page: HelpPage; label: string }[] = [
  { page: 'setup', label: 'no Muse account yet?' },
  { page: 'how', label: 'how it works' },
  { page: 'get', label: 'what you get' },
  { page: 'activate', label: 'how to activate' },
  { page: 'plan', label: 'before you buy' },
  { page: 'policy', label: 'refunds and expiry' },
  { page: 'offer', label: 'offer status' },
];

export const POLICY_TEXT = 'buff: tokens added to your own Muse account with your 6-character invite code, new accounts max 3B. no warranty, no refund. report a delivery problem on whatsapp right away.';

/** Canonical Muse account creation route. Every setup answer must keep the Mexico context. */
export const MUSE_ACCOUNT_SETUP_TEXT =
  'download TunnelBear, connect to Mexico, keep VPN on while creating your account, go to muse.ai, tap join / log in, create your Muse account, copy your 6-character invite/referral code, then come back here and send the code.';

export const INVITE_CODE_HELP_TEXT = [
  'where do i get the code?',
  'open your Muse account or app, go to the invite/referral section, and copy your 6-character invite code.',
  '',
  'no Muse account yet?',
  '1. download TunnelBear and connect to Mexico',
  '2. keep VPN on while creating your account, go to muse.ai, tap join / log in and create your Muse account',
  '3. copy your 6-character invite/referral code from the invite/referral section',
  '4. come back here and send the code. your selected buff is still saved.',
].join('\n');

export function helpPage(page: HelpPage, c: HelpContext): string {
  switch (page) {
    case 'setup':
      return ['no Muse account yet?','1. download TunnelBear and connect to Mexico','2. keep VPN on while creating your account, go to muse.ai, tap join / log in and create your Muse account','3. copy your 6-character invite/referral code','4. come back here, choose a buff and send the code','5. pay, then check your Muse balance when done'].join('\n');
    case 'how':
      return ['how it works','buff: tokens to your own Muse account','1. choose buff 1B, 2B or 3B','2. send your 6-character Muse invite code','3. pay on the secure Bachs checkout','4. tokens land on your account, check your balance','buff 1B ₦500 · buff 2B ₦900 · buff 3B ₦1,200'].join('\n');
    case 'get':
      return ['what you get','buff: tokens added to your own Muse account using your invite code.','new accounts max 3B.','no warranty, no refund.'].join('\n');
    case 'activate':
      return ['how to use your delivery','wait for done, then check your own Muse account balance.'].join('\n');
    case 'plan':
      return ['before you buy','buff adds tokens to your own Muse account. you need your 6-character Muse invite code, new accounts max 3B.',`not sure? whatsapp ${c.supportLocal} before you buy.`].join('\n');
    case 'policy':
      return ['refunds and expiry', POLICY_TEXT, `support: whatsapp ${c.supportLocal}`].join('\n');
    case 'offer':
      return ['offer status', `🔥 ${c.offerText}.`, 'buff lands on your own account. check your balance when done.'].join('\n');
  }
}
