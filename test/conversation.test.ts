import { describe, expect, it } from 'vitest';
import { conversationAnswer, conversationStateLine } from '../src/agent/conversation.js';
import { scriptedTurn } from '../src/agent/fallback.js';
import { facts } from './helpers/telegram.js';

const answer = (text: string, extra = {}) => conversationAnswer(text, { facts, ...extra });

describe('conversational direct answers', () => {
  it.each([
    'where will i see the six digit code',
    'where will i see the six-digit code?',
    'where do i get the 6 character code',
    'where is my invite code',
    'how do i find my Muse invite code',
    'which section is the referral code in',
    'i cant find the code',
  ])('answers code location directly: %s', (text) => {
    const result = answer(text);
    expect(result?.topic).toBe('invite-code-location');
    expect(result?.text).toContain('invite/referral section');
    expect(result?.text).toContain('TunnelBear');
    expect(result?.text).toContain('Mexico');
    expect(result?.text).toContain('muse.ai');
    expect(result?.text).not.toContain('how can i help? tap a topic below');
    expect(result?.keyboard?.flat().map((b) => b.text)).toEqual(['choose buff', 'no Muse account yet?']);
  });

  it('keeps draft context and never echoes the saved invite code', () => {
    const draft = { productKey: 'buff-3b', inviteCode: 'ABC123' };
    const result = answer('where will i see the six digit code', { draft });
    expect(result?.text).toContain('buff 3B is selected');
    expect(result?.text).toContain('invite code is saved');
    expect(result?.text).not.toContain('ABC123');
    expect(conversationStateLine({ draft })).toContain('invite code saved');
    expect(conversationStateLine({ draft })).not.toContain('ABC123');
  });

  it('uses recent conversation for follow-ups', () => {
    const history = [
      { role: 'user' as const, content: 'where will i see the six digit code' },
      { role: 'assistant' as const, content: 'open Muse invite/referral and copy your 6-character invite code' },
    ];
    expect(answer('where exactly?', { history })?.topic).toBe('invite-code-location');
    expect(answer('what next?', { history })?.text).toContain('choose a buff');
    expect(answer("i don't have account", { history })?.text).toContain('TunnelBear');
    expect(answer('i have account already', { history })?.text).toContain('do not need TunnelBear');
  });

  it.each([
    'how to create an account',
    'how do i create an account',
    'how can i create a Muse account',
    'create an account',
    'how to sign up',
    'sign up for Muse',
    'register for Muse',
    'account setup',
    'i need an account',
    'how do i join Muse',
  ])('account creation always keeps Mexico context: %s', (text) => {
    const result = answer(text);
    expect(result?.topic).toBe('setup');
    expect(result?.text).toContain('download TunnelBear');
    expect(result?.text).toContain('connect to Mexico');
    expect(result?.text).toContain('keep VPN on while creating your account');
    expect(result?.text).toContain('go to muse.ai');
    expect(result?.text).toContain('tap join / log in');
    expect(result?.text).toContain('create your Muse account');
    expect(result?.text).toContain('copy your 6-character invite/referral code');
    expect(result?.text).toContain('come back here and send the code');
    expect(result?.text.toLowerCase()).not.toContain('download the muse app');
    expect(result?.text.toLowerCase()).not.toContain('sign up with email');
  });

  it('covers setup, prices, payment, delivery, refunds, referral and support', () => {
    expect(answer('i have no Muse account')?.text).toContain('muse.ai');
    expect(answer('how much is buff 2b')?.text).toContain('buff 2B ₦900');
    expect(answer('how do i pay')?.text).toContain('Bachs checkout');
    expect(answer('when will tokens reflect')?.text).toContain('do not have an order');
    expect(answer('can i get a refund')?.text).toContain('no replacement link');
    expect(answer('how do i refer friends and earn')?.topic).toBe('referral');
    expect(answer('i need support, talk to a human')?.notifySupport).toBe(true);
  });

  it('answers from latest order state with dynamic buff language', () => {
    const latestOrder = { orderNo: 'GP-1003', status: 'delivered', productKey: 'buff-1b', productLabel: 'Muse buff 1B', paidAt: new Date() };
    const result = answer('my tokens have not reflected', { latestOrder });
    expect(result?.text).toContain('GP-1003');
    expect(result?.text).toContain('check your Muse balance');
    expect(result?.text).toContain('do not pay again');
    expect(result?.text.toLowerCase()).not.toContain('activation link');
    expect(result?.notifySupport).toBe(true);
  });

  it('scripted fallback also answers instead of opening help/referral', () => {
    const result = scriptedTurn('where will i see the six digit code', { lang: 'en', facts, pick: (o) => o[0] ?? '' });
    expect(result.kind).toBe('reply');
    expect(result.kind === 'reply' && result.text).toContain('invite/referral section');
    const setup = scriptedTurn('how to create an account', { lang: 'en', facts, pick: (o) => o[0] ?? '' });
    expect(setup.kind).toBe('reply');
    expect(setup.kind === 'reply' && setup.text).toContain('connect to Mexico');
    expect(setup.kind === 'reply' && setup.text).toContain('keep VPN on while creating your account');
  });
});
