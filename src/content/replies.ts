// Fixed replies the bot sends without the model (fast paths, proof, fallbacks). Lowercase, short,
// no em dashes. Prices and numbers are filled in by code.

/** Sent before the proof album, word for word (Prompt C section 6). */
export const PROOF_INTRO = "samkiel subs adds Muse tokens to your own account (buff, main) and also sells ready-made accounts through a supplier. this shop is not run by Meta or Muse.";

/** On the first photo of the proof album. */
export const PROOF_CAPTION = 'past buyer proof, personal details hidden';

export const PROOF_MISSING =
  "proof screenshots are being added right now. tap below and support will show you on whatsapp, they're quick.";

export const PROOF_AFTER = 'want one? tap below.';

export const GREETINGS = {
  en: [
    'hi! i sell Muse token bundles. want one? tap choose bundle below.',
    'hey, welcome! tap choose a bundle below, or ask me anything.',
    'hello! looking for a Muse token bundle? i can sort you out in a minute. tap below.',
  ],
  pcm: [
    'how far! i dey sell Muse token bundles. tap choose bundle below.',
    'my person! you wan buy Muse token bundle? tap below.',
    'welcome! tap choose bundle below, or ask me anything.',
  ],
} as const;

export const SUPPORT_REPLY = (supportLocal: string) => `support is on whatsapp (${supportLocal}). tap below and they'll help you out.`;

export const ORDER_NOT_FOUND = (orderNo: string) => `i couldn't find order ${orderNo} on your account. tap below to see your orders.`;

export const LEAD_REPLY =
  "samkiel builds websites, apps and ai bots. i've passed your request to him and he'll reach out. you can also email hello@samkiel.dev.";
