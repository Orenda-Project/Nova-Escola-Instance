'use strict';
/**
 * The picker a coach gets after sending a classroom recording ("Whose
 * observation is this?") was English on a pt-BR deployment — only the outbound
 * guard's on-the-fly translation stood between it and the coach. Every bind_*
 * line now has its own Portuguese copy, with the same placeholders.
 */
const { observeStrings } = require('../../bot/shared/services/observe/observe-strings');
const PT = require('../../bot/shared/services/observe/observe-strings.pt-BR');

const EN = observeStrings('en');
const BIND_KEYS = Object.keys(EN).filter((k) => k.startsWith('bind_'));
const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort();

test('the picker has lines to translate', () => expect(BIND_KEYS.length).toBeGreaterThanOrEqual(20));

test.each(BIND_KEYS)('%s has Portuguese copy with the same placeholders', (key) => {
  expect(PT[key]).toEqual(expect.any(String));
  expect(PT[key]).not.toBe(EN[key]);
  expect(placeholders(PT[key])).toEqual(placeholders(EN[key]));
});

test('the picker prompt reads naturally', () => {
  expect(observeStrings('pt-BR').bind_prompt_body).toMatch(/^Recebi a gravação/);
});
