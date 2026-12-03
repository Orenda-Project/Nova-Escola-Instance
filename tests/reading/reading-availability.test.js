'use strict';
/**
 * Reading assessment runs only where the pipeline has a path for the language
 * (passages, letter names, scoring): English, Urdu and Brazilian Portuguese
 * (pt-BR scores against CAEd-style reader profiles). A single-language
 * deployment forced to another language (e.g. FORCED_LANGUAGE=fr) tells the
 * teacher plainly instead of sending them into a flow in the wrong language.
 * Multi-language deployments are unchanged: a teacher of any language can still
 * run an English or Urdu passage.
 */

const R = require('../../bot/shared/services/reading/reading-availability');

describe('reading assessment availability', () => {
  test.each(['en', 'ur'])('%s can always run a reading assessment', (lang) => {
    expect(R.isReadingAvailable(lang, { FORCED_LANGUAGE: 'pt-BR' })).toBe(true);
    expect(R.isReadingAvailable(lang, {})).toBe(true);
  });

  test('a deployment forced to pt-BR can (Portuguese passages, CAEd profiles)', () => {
    expect(R.READING_LANGUAGES).toContain('pt-BR');
    expect(R.isReadingAvailable('pt-BR', { FORCED_LANGUAGE: 'pt-BR' })).toBe(true);
  });

  test('a deployment forced to a language without a reading path cannot', () => {
    expect(R.isReadingAvailable('fr', { FORCED_LANGUAGE: 'fr' })).toBe(false);
  });

  test('the pt-BR menu shows "Avaliação de leitura"', () => {
    const prev = process.env.FORCED_LANGUAGE;
    process.env.FORCED_LANGUAGE = 'pt-BR';
    try {
      jest.isolateModules(() => {
        const { featureMenuFor } = require('../../bot/shared/services/messaging/feature-menu-copy');
        const titles = featureMenuFor('pt-BR').options.map((o) => o.title);
        expect(titles).toContain('Avaliação de leitura');
      });
    } finally {
      if (prev === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = prev;
    }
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
