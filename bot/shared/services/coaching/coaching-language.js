'use strict';
/**
 * The language a coaching session talks to the teacher in — one answer for
 * the whole pipeline (progress lines, questions, report, card, voice summary).
 *
 * The transcript's language is what the speech engine heard ('pt' from
 * Soniox, 'portuguese' from Whisper), not a key any copy table has, so it is
 * only the last resort, and always normalised. A single-language deployment
 * (FORCED_LANGUAGE) answers before anything on the row.
 */
// Pure on purpose (config only, no cache/DB modules): it sits on every
// coaching path, including ones whose tests replace the language cache.
const { getForcedLanguage, SUPPORTED_LANGUAGES } = require('../../config/supported-languages');

const LANGUAGE_NAMES = Object.freeze({
  english: 'en', urdu: 'ur', portuguese: 'pt-BR', spanish: 'es', arabic: 'ar',
});

// A base code the engines emit -> the regional code the copy tables use
// (as utils/language-detector.js maps them).
const BASE_TO_REGIONAL = Object.freeze({
  pt: 'pt-BR', pa: 'pa-PK', ps: 'ps-PK', sd: 'sd-PK', ta: 'ta-LK', bal: 'bal-PK',
});

/**
 * @param {string} code a language code or engine language name
 * @returns {string|null} a supported language code, or null
 */
function normalizeCoachingLanguage(code) {
  const raw = String(code || '').trim();
  if (!raw) return null;
  const named = LANGUAGE_NAMES[raw.toLowerCase()];
  if (named) return named;
  if (SUPPORTED_LANGUAGES.includes(raw)) return raw;
  const base = raw.split('-')[0].toLowerCase();
  const regional = BASE_TO_REGIONAL[base] || base;
  return SUPPORTED_LANGUAGES.includes(regional) ? regional : null;
}

/**
 * @param {{users?: {preferred_language?: string}, transcript_language?: string}|null} session
 * @returns {string} language code
 */
function coachingLanguageFor(session) {
  return getForcedLanguage()
    || normalizeCoachingLanguage(session && session.users && session.users.preferred_language)
    || normalizeCoachingLanguage(session && session.transcript_language)
    || 'en';
}

module.exports = { coachingLanguageFor, normalizeCoachingLanguage };
