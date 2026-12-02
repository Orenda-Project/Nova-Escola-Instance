'use strict';
/**
 * When question generation fails twice, a curated fallback question is asked.
 * There was no Portuguese set, so a Brazilian teacher got the English one.
 */
const { buildSafeFallback } = require('../../bot/shared/services/coaching/reflective-questions/guardrails');
const { resolveProfile } = require('../../bot/shared/services/coaching/reflective-questions/language-profiles');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

test.each([1, 2, 3])('pt-BR fallback question %i is Portuguese', (n) => {
  const q = buildSafeFallback(n, {}, resolveProfile('pt-BR'));
  expect(q).toMatch(/você/);
  expect(looksEnglish(q)).toBe(false);
});
