import type { TelegramPort } from './telegram.js';

const FRAMES = [
  '⏳ funding your account.',
  '⏳ funding your account..',
  '⏳ funding your account...',
] as const;

export interface FundingAnimation {
  finish(success: boolean): Promise<void>;
}

const noop: FundingAnimation = { finish: async () => {} };

/**
 * One live funding message, edited in place while Unicodes polls.
 * Default 2.5s between edits keeps well under Telegram edit limits for a private chat.
 * A failed edit backs off one tick; a gone message or repeated failures stop the animation.
 * finish() always clears the interval and waits for any in-flight edit before the final edit,
 * so a late frame can never overwrite the done/failed state.
 */
export async function startFundingAnimation(
  port: TelegramPort,
  chatId: number,
  tickMs = 2_500,
): Promise<FundingAnimation> {
  let messageId: number;
  try {
    messageId = await port.send(chatId, { text: FRAMES[0] });
  } catch {
    return noop;
  }

  let frame = 0;
  let stopped = false;
  let failures = 0;
  let cooldownTicks = 0;
  let editing: Promise<void> | undefined;
  let finished: Promise<void> | undefined;

  const timer = setInterval(() => {
    if (stopped || editing) return;
    if (cooldownTicks > 0) {
      cooldownTicks--;
      return;
    }
    frame = (frame + 1) % FRAMES.length;
    const text = FRAMES[frame] as string;
    editing = port
      .edit(chatId, messageId, { text })
      .then((outcome) => {
        if (outcome === 'ok') {
          failures = 0;
        } else if (outcome === 'gone') {
          stopped = true;
          clearInterval(timer);
        } else {
          failures++;
          cooldownTicks = 1; // back off one tick after a failed/rate-limited edit
          if (failures >= 3) {
            stopped = true;
            clearInterval(timer);
          }
        }
      })
      .catch(() => {
        failures++;
        cooldownTicks = 1;
        if (failures >= 3) {
          stopped = true;
          clearInterval(timer);
        }
      })
      .finally(() => {
        editing = undefined;
      });
  }, Math.max(1, tickMs));
  timer.unref?.();

  return {
    finish(success: boolean): Promise<void> {
      finished ??= (async () => {
        clearInterval(timer);
        const wasStopped = stopped;
        stopped = true;
        await editing;
        if (wasStopped) return;
        await port
          .edit(chatId, messageId, {
            text: success
              ? '✅ done, check your Muse account.'
              : "⚠️ funding is taking longer than usual. we'll keep checking and message you here.",
          })
          .catch(() => {});
      })();
      return finished;
    },
  };
}
