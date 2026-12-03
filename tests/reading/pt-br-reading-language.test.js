'use strict';
/**
 * Brazilian Portuguese as a reading-assessment language: the pure helpers
 * every pipeline stage shares — which label means which language, how a
 * Portuguese passage and transcript are split into words, and the lenient
 * key two words are compared by (case, accents and punctuation never count as
 * a reading error, because ASR is not consistent about them).
 */

const L = require('../../bot/shared/services/reading/reading-language');

describe('reading language codes', () => {
  test('the Flow label parses to a language code', () => {
    expect(L.readingLanguageFromLabel('English')).toBe('en');
    expect(L.readingLanguageFromLabel('Urdu')).toBe('ur');
    expect(L.readingLanguageFromLabel('Portuguese')).toBe('pt-BR');
    expect(L.readingLanguageFromLabel('Português')).toBe('pt-BR');
    expect(L.readingLanguageFromLabel('portugues')).toBe('pt-BR');
  });

  test('an unknown label keeps the historical Urdu fallback', () => {
    expect(L.readingLanguageFromLabel('Klingon')).toBe('ur');
    expect(L.readingLanguageFromLabel('')).toBe('ur');
  });

  test('the "index_Label" id parses the same way flow-response.handler splits it', () => {
    expect(L.readingLanguageFromFlowValue('0_English')).toBe('en');
    expect(L.readingLanguageFromFlowValue('1_Urdu')).toBe('ur');
    expect(L.readingLanguageFromFlowValue('2_Portuguese')).toBe('pt-BR');
  });

  test('pt-BR is a supported reading language, and only Portuguese counts as Portuguese', () => {
    expect(L.READING_LANGUAGE_CODES).toEqual(['en', 'ur', 'pt-BR']);
    expect(L.isPortugueseReading('pt-BR')).toBe(true);
    expect(L.isPortugueseReading('pt')).toBe(true);
    expect(L.isPortugueseReading('en')).toBe(false);
    expect(L.isPortugueseReading('ur')).toBe(false);
    expect(L.isPortugueseReading(undefined)).toBe(false);
  });

  test('the language pin names the code, and is empty for English and Urdu', () => {
    expect(L.languagePin('pt-BR')).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(L.languagePin('en')).toBe('');
    expect(L.languagePin('ur')).toBe('');
  });
});

describe('Portuguese tokenizing', () => {
  test('keeps accented letters, drops punctuation, lowercases', () => {
    expect(L.tokenizePortuguese('Você já comeu? A mãe de João, não!'))
      .toEqual(['você', 'já', 'comeu', 'a', 'mãe', 'de', 'joão', 'não']);
  });

  test('splits hyphenated words and elisions the same on both sides', () => {
    expect(L.tokenizePortuguese('O guarda-chuva ficou na caixa d’água.'))
      .toEqual(['o', 'guarda', 'chuva', 'ficou', 'na', 'caixa', 'd', 'água']);
  });

  test('NFD input (decomposed accents) tokenizes like NFC', () => {
    const nfd = 'Ação e coração'.normalize('NFD');
    expect(L.tokenizePortuguese(nfd)).toEqual(['ação', 'e', 'coração']);
  });

  test('digits become Portuguese number words', () => {
    expect(L.tokenizePortuguese('Ela tem 3 gatos e 25 figurinhas'))
      .toEqual(['ela', 'tem', 'três', 'gatos', 'e', 'vinte', 'e', 'cinco', 'figurinhas']);
  });

  test('number words cover 0–99 and 100', () => {
    expect(L.portugueseNumberWords(0)).toBe('zero');
    expect(L.portugueseNumberWords(16)).toBe('dezesseis');
    expect(L.portugueseNumberWords(40)).toBe('quarenta');
    expect(L.portugueseNumberWords(99)).toBe('noventa e nove');
    expect(L.portugueseNumberWords(100)).toBe('cem');
    expect(L.portugueseNumberWords(2024)).toBeNull();
  });
});

describe('lenient word key', () => {
  test.each([
    ['Mãe', 'mae'],
    ['você', 'voce'],
    ['é', 'e'],
    ['coração', 'coracao'],
    ['AVÓ', 'avo'],
    ['pé!', 'pe'],
  ])('%s and %s compare equal', (a, b) => {
    expect(L.readingWordKey(a)).toBe(L.readingWordKey(b));
  });

  test('different words stay different', () => {
    expect(L.readingWordKey('pato')).not.toBe(L.readingWordKey('gato'));
  });
});
