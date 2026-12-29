import { describe, expect, it, vi } from 'vitest';
import { BOT_DESCRIPTION, BOT_SHORT_DESCRIPTION, BUYER_COMMANDS, syncBotProfile } from '../src/bot/commands.js';

describe('bot profile', () => {
  it('description explains buff flow and setup guide, short fits Telegram limit', () => {
    expect(BOT_DESCRIPTION).toContain('samkiel subs');
    expect(BOT_DESCRIPTION.length).toBeLessThanOrEqual(512);
    expect(BOT_DESCRIPTION).toContain('own account');
    expect(BOT_DESCRIPTION).toContain('6-character Muse invite code');
    expect(BOT_DESCRIPTION).toContain('token reflected');
    expect(BOT_DESCRIPTION).toContain('download TunnelBear, connect to Mexico, keep VPN on while creating your account, go to muse.ai, tap join / log in, create your Muse account, copy your 6-character invite/referral code, then come back here and send the code');
    expect(BOT_SHORT_DESCRIPTION.length).toBeLessThanOrEqual(120);
    expect(BUYER_COMMANDS.map((c) => c.command)).toEqual(['start', 'buy', 'history', 'invite', 'help']);
  });

  it('sync sets and reads back description, short description and commands', async () => {
    const api = {
      setMyDescription: vi.fn(async () => true),
      setMyShortDescription: vi.fn(async () => true),
      setMyCommands: vi.fn(async (..._args: unknown[]) => true),
      getMyDescription: vi.fn(async () => ({ description: BOT_DESCRIPTION })),
      getMyShortDescription: vi.fn(async () => ({ short_description: BOT_SHORT_DESCRIPTION })),
      getMyCommands: vi.fn(async () => BUYER_COMMANDS),
    };
    const profile = await syncBotProfile(api, [42]);
    expect(api.setMyDescription).toHaveBeenCalledWith(BOT_DESCRIPTION);
    expect(api.setMyShortDescription).toHaveBeenCalledWith(BOT_SHORT_DESCRIPTION);
    expect(api.setMyCommands).toHaveBeenCalledTimes(2);
    expect(api.setMyCommands.mock.calls[1]?.[1]).toEqual({ scope: { type: 'chat', chat_id: 42 } });
    expect(profile.commands).toEqual(['start', 'buy', 'history', 'invite', 'help']);
  });
});
