'use strict';
/**
 * A daily-limit refusal is something a teacher reads: on a pt-BR deployment
 * every one of them (messages, lesson plans, coaching, quiz) is Portuguese.
 */
const { capMessage } = require('../../bot/shared/services/limits/daily-caps');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

const CASES = [
  ['message', { limit: 20, tier: 'unregistered' }],
  ['message', { limit: 50, tier: 'registered' }],
  ['lesson_plan', { limit: 0, tier: 'unregistered' }],
  ['lesson_plan', { limit: 2, tier: 'unregistered' }],
  ['lesson_plan', { limit: 5, tier: 'registered' }],
  ['lesson_plan', { limit: 100, tier: 'registered', scope: 'total' }],
  ['coaching', { limit: 0, tier: 'unregistered' }],
  ['coaching', { limit: 1, tier: 'unregistered' }],
  ['quiz', { limit: 0, tier: 'unregistered' }],
  ['quiz', { limit: 3, tier: 'unregistered' }],
];

const saved = process.env.FORCED_LANGUAGE;
afterEach(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('daily-cap refusals', () => {
  test.each(CASES)('pt-BR: %s %j', (kind, res) => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const text = capMessage(kind, res);
    expect(looksEnglish(text)).toBe(false);
    expect(text).toMatch(/hoje|cadastro/);
  });

  test('without a forced language they stay English', () => {
    delete process.env.FORCED_LANGUAGE;
    expect(capMessage('lesson_plan', { limit: 5, tier: 'registered' })).toMatch(/daily limit/);
  });
});
