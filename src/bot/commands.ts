// The command menus Telegram shows (registered by `pnpm webhook:set`). Buyers see exactly five;
// admins also see the admin list, in their own chats only.

export const BUYER_COMMANDS = [
  { command: 'start', description: 'welcome and main menu' },
  { command: 'buy', description: 'choose a Muse buff' },
  { command: 'history', description: 'your orders' },
  { command: 'invite', description: 'invite friends, earn free Muse' },
  { command: 'help', description: 'how it works and support' },
];

export const ADMIN_COMMANDS = [
  { command: 'admin', description: 'admin panel' },
  { command: 'balance', description: 'supplier balances (Unicodes buff / link reseller)' },
  { command: 'stats', description: 'users, funnel, sales and product stats' },
  { command: 'allorders', description: 'last 10 orders' },
  { command: 'order', description: 'one order: /order GP-1042' },
  { command: 'resend', description: 'resend a delivery: /resend GP-1042' },
  { command: 'replace', description: 'link products only: /replace GP-1042' },
  { command: 'pause', description: 'stop sales' },
  { command: 'resume', description: 'restart sales' },
  { command: 'offertext', description: 'show or set the offer line' },
  { command: 'leads', description: 'latest business inquiries' },
  { command: 'proofs', description: 'proof screenshots: list and remove' },
  { command: 'addproof', description: 'add proof screenshots: send this, then the photos' },
  { command: 'delproof', description: 'remove a proof screenshot by id: /delproof 1' },
];

/** Shown before /start, on the bot profile / empty chat screen (BotFather description). */
export const BOT_DESCRIPTION = [
  'welcome to samkiel subs 🛍️',
  '',
  'get Muse buff tokens straight to your own Muse account, at a lower rate.',
  '',
  'how it works:',
  '1. tap start and choose your buff (1B, 2B or 3B)',
  '2. send your 6-character Muse invite code',
  '3. pay, watch it fund, then check your Muse balance. token reflected ✅',
  '',
  'no Muse account yet? tap start, the bot shows you how to set one up (TunnelBear, Mexico, muse.ai join).',
].join('\n');

/** Short profile line (max 120 chars). */
export const BOT_SHORT_DESCRIPTION = 'Muse buff tokens to your own account. choose buff, send invite code, pay, token reflected.';

export interface BotProfileApi {
  setMyDescription(description: string): Promise<unknown>;
  setMyShortDescription(shortDescription: string): Promise<unknown>;
  setMyCommands(commands: typeof BUYER_COMMANDS, other?: { scope: { type: 'chat'; chat_id: number } }): Promise<unknown>;
  getMyDescription(): Promise<{ description: string }>;
  getMyShortDescription(): Promise<{ short_description: string }>;
  getMyCommands(): Promise<Array<{ command: string; description: string }>>;
}

/**
 * Sets description, short description and command menus, then reads them back to verify.
 * Safe to run on every startup: idempotent, no token in logs or return value.
 */
export async function syncBotProfile(api: BotProfileApi, adminIds: number[] = []): Promise<{
  description: string;
  shortDescription: string;
  commands: string[];
}> {
  await api.setMyDescription(BOT_DESCRIPTION);
  await api.setMyShortDescription(BOT_SHORT_DESCRIPTION);
  await api.setMyCommands(BUYER_COMMANDS);
  for (const chatId of adminIds) {
    await api.setMyCommands([...ADMIN_COMMANDS, ...BUYER_COMMANDS], { scope: { type: 'chat', chat_id: chatId } });
  }
  const [description, short, commands] = await Promise.all([
    api.getMyDescription(),
    api.getMyShortDescription(),
    api.getMyCommands(),
  ]);
  return {
    description: description.description,
    shortDescription: short.short_description,
    commands: commands.map((c) => c.command),
  };
}
