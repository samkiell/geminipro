import { describe, expect, it } from 'vitest';
import { startFundingAnimation } from '../src/bot/funding-animation.js';
import { fakePort } from './helpers/telegram.js';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('funding animation', () => {
  it('cycles dots, then stops on done and makes no further edits', async () => {
    const tg = fakePort();
    const animation = await startFundingAnimation(tg.port, 42, 5);
    await wait(22);
    await animation.finish(true);
    const editsAtFinish = tg.edits.length;

    expect(tg.sent[0]?.text).toBe('⏳ funding your account.');
    expect(tg.edits.map((e) => e.text)).toContain('⏳ funding your account..');
    expect(tg.edits.map((e) => e.text)).toContain('⏳ funding your account...');
    expect(tg.edits.at(-1)?.text).toBe('✅ done, check your Muse account.');

    await wait(20);
    expect(tg.edits).toHaveLength(editsAtFinish);
  });

  it('stops on failure with the longer-than-usual message', async () => {
    const tg = fakePort();
    const animation = await startFundingAnimation(tg.port, 42, 5);
    await animation.finish(false);
    expect(tg.edits.at(-1)?.text).toContain('funding is taking longer than usual');
    const count = tg.edits.length;
    await wait(15);
    expect(tg.edits).toHaveLength(count);
  });

  it('send failure is a no-op, never throws', async () => {
    const tg = fakePort();
    tg.block(42);
    const animation = await startFundingAnimation(tg.port, 42, 5);
    await expect(animation.finish(true)).resolves.toBeUndefined();
    expect(tg.sent).toHaveLength(0);
  });
});
