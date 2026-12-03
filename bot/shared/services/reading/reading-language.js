'use strict';
/**
 * The reading-assessment language helpers every pipeline stage shares.
 *
 * Pure: no IO, no config, no language detector — safe to require anywhere.
 *
 * Brazilian Portuguese ('pt-BR') has its own path through the pipeline; these
 * helpers are the parts of it more than one stage needs:
 *   - which Flow label means which language (the "index_Label" ids
 *     flow-response.handler.js splits on "_")
 *   - how a Portuguese passage or transcript is split into words
 *   - the lenient key two words are compared by: case, accents/diacritics and
 *     punctuation never count as a reading error, because ASR is not consistent
 *     about them ("você"/"voce", "é"/"e", "Mãe"/"mae")
 *   - the "MUST be written entirely in language code" pin for LLM prompts
 */

const PT_BR = 'pt-BR';

/** Every language a reading assessment can run in. */
const READING_LANGUAGE_CODES = Object.freeze(['en', 'ur', PT_BR]);

/** Flow option labels (lower-cased, accents folded) -> language code. */
const LABEL_TO_CODE = Object.freeze({
  english: 'en',
  urdu: 'ur',
  portuguese: PT_BR,
  portugues: PT_BR,
});

/** @param {string|null|undefined} language */
function isPortugueseReading(language) {
  return typeof language === 'string' && /^pt(-|$)/i.test(language);
}

/** Accents/diacritics removed from the letters ("ç" -> "c", "ã" -> "a"). */
function foldDiacritics(text) {
  return String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * The language a Flow option label names. Anything unknown keeps the
 * historical behaviour of flow-response.handler.js: not English means Urdu.
 *
 * @param {string} label e.g. "English", "Urdu", "Portuguese", "Português"
 * @returns {'en'|'ur'|'pt-BR'}
 */
function readingLanguageFromLabel(label) {
  const key = foldDiacritics(label).trim().toLowerCase();
  return LABEL_TO_CODE[key] || 'ur';
}

/**
 * The language of a Flow value in the "index_Label" format ("2_Portuguese").
 * Split on "_" exactly as flow-response.handler.js does.
 *
 * @param {string} raw
 * @returns {'en'|'ur'|'pt-BR'}
 */
function readingLanguageFromFlowValue(raw) {
  const value = String(raw || '');
  const parts = value.split('_');
  const label = parts.length > 1 ? parts.slice(1).join('_') : value;
  return readingLanguageFromLabel(label);
}

/**
 * The line that pins an LLM prompt to the assessment language. Empty for
 * English and Urdu, whose prompts stay exactly as they were.
 *
 * @param {string} language
 * @returns {string}
 */
function languagePin(language) {
  if (!isPortugueseReading(language)) return '';
  return `\n\nCRITICAL: Your entire output MUST be written entirely in language code "${PT_BR}" `
    + '(Brazilian Portuguese, as spoken in Brazil). Do not use English or European Portuguese.';
}

// ── Numbers ──────────────────────────────────────────────────────────────────
// ASR writes "3" where the passage says "três"; both sides are expanded to
// words so a number read correctly is never an error.
const UNITS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove',
  'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const TENS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const MAX_UNIT = 19;
const HUNDRED = 100;

/**
 * @param {number} n
 * @returns {string|null} Portuguese words for 0–100, null outside that range
 */
function portugueseNumberWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > HUNDRED) return null;
  if (n === HUNDRED) return 'cem';
  if (n <= MAX_UNIT) return UNITS[n];
  const tens = TENS[Math.floor(n / 10)];
  const unit = n % 10;
  return unit === 0 ? tens : `${tens} e ${UNITS[unit]}`;
}

/**
 * Words of a Portuguese passage or transcript: NFC, lower-cased, split on
 * anything that is not a letter or digit (punctuation, hyphens, elisions),
 * accents kept so the report shows the word as written; digits 0–100 become
 * number words.
 *
 * @param {string} text
 * @returns {string[]}
 */
function tokenizePortuguese(text) {
  const tokens = String(text == null ? '' : text)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens.flatMap((token) => {
    if (!/^\d+$/.test(token)) return [token];
    const words = portugueseNumberWords(Number(token));
    return words ? words.split(' ') : [token];
  });
}

/**
 * The key two Portuguese words are compared by: lower case, accents folded,
 * only letters and digits.
 *
 * @param {string} word
 * @returns {string}
 */
function readingWordKey(word) {
  return foldDiacritics(String(word == null ? '' : word).toLowerCase()).replace(/[^a-z0-9]/g, '');
}

module.exports = {
  PT_BR,
  READING_LANGUAGE_CODES,
  isPortugueseReading,
  foldDiacritics,
  readingLanguageFromLabel,
  readingLanguageFromFlowValue,
  languagePin,
  portugueseNumberWords,
  tokenizePortuguese,
  readingWordKey,
};
