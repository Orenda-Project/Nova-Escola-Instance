'use strict';
/**
 * Reading assessment is scored only where norms exist (WCPM benchmarks, letter
 * names, passages): English and Urdu. A single-language deployment forced to a
 * language without norms (e.g. FORCED_LANGUAGE=pt-BR) tells the teacher plainly,
 * in that language, instead of sending them into an English/Urdu-only flow.
 * Multi-language deployments are unchanged: a teacher of any language can still
 * run an English or Urdu passage.
 */

const R = require('../../bot/shared/services/reading/reading-availability');

describe('reading assessment availability', () => {
  test.each(['en', 'ur'])('%s can always run a reading assessment', (lang) => {
    expect(R.isReadingAvailable(lang, { FORCED_LANGUAGE: 'pt-BR' })).toBe(true);
    expect(R.isReadingAvailable(lang, {})).toBe(true);
  });

  test('a deployment forced to pt-BR cannot', () => {
    expect(R.isReadingAvailable('pt-BR', { FORCED_LANGUAGE: 'pt-BR' })).toBe(false);
  });

  test.each(['fr', 'hi', 'pt-BR', undefined])('without FORCED_LANGUAGE, %s keeps today\'s behaviour (English/Urdu passages)', (lang) => {
    expect(R.isReadingAvailable(lang, {})).toBe(true);
  });

  test('the pt-BR notice is in Portuguese and offers what does work', () => {
    const msg = R.readingUnavailableMessage('pt-BR');
    expect(msg).toMatch(/leitura/i);
    expect(msg).toMatch(/ainda não/i);
  });

  test('any other language gets the English notice', () => {
    expect(R.readingUnavailableMessage('fr')).toMatch(/reading assessment/i);
  });
});
