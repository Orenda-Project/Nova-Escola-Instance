/**
 * Supported Languages — single source of truth
 *
 * The canonical list of language codes the platform accepts, plus their
 * display names. Historically this list was duplicated across
 * language-cache.js, language-detector.service.js, the WhatsApp language
 * picker, and a DB CHECK constraint, which drifted out of sync. This module
 * consolidates the *code list + display names*; provider-specific routing
 * (Soniox hints, TTS voice IDs) still lives with each provider's config but
 * validates codes against SUPPORTED_LANGUAGES.
 *
 * Support notes:
 * - Full support (conversation + reading assessment): en, ur
 * - Conversation only (coaching/chat/LP/quiz/voice): every other code
 * - Reading-assessment norms (WCPM/LCPM) exist only for en/ur today; the
 *   Indian languages are conversation-only at launch (see the India language
 *   expansion plan).
 *
 * Single-language deployments: FORCED_LANGUAGE=<code> pins every user, reply,
 * detection and STT hint to that one code (see getForcedLanguage below).
 *
 * Tamil disambiguation: `ta-LK` is Sri Lankan Tamil (pre-existing); `ta-IN`
 * is Indian Tamil. Both normalize to Soniox `ta` via `.split('-')[0]`.
 */

// Ordered map: code -> display names. Order is used as the default picker order.
const LANGUAGES = {
  // Full support
  en: { native: 'English', english: 'English' },
  ur: { native: 'اردو', english: 'Urdu' },

  // Pakistan regional (conversation only)
  'pa-PK': { native: 'پنجابی', english: 'Punjabi' },
  'sd-PK': { native: 'سنڌي', english: 'Sindhi' },
  'ps-PK': { native: 'پښتو', english: 'Pashto' },
  'bal-PK': { native: 'بلوچی', english: 'Balochi' },
  'ta-LK': { native: 'தமிழ்', english: 'Tamil (Sri Lanka)' },

  // India (conversation only)
  hi: { native: 'हिन्दी', english: 'Hindi' },
  bn: { native: 'বাংলা', english: 'Bengali' },
  mr: { native: 'मराठी', english: 'Marathi' },
  te: { native: 'తెలుగు', english: 'Telugu' },
  'ta-IN': { native: 'தமிழ்', english: 'Tamil' },
  kn: { native: 'ಕನ್ನಡ', english: 'Kannada' },

  // Other
  ar: { native: 'العربية', english: 'Arabic' },
  es: { native: 'Español', english: 'Spanish' },
  fr: { native: 'Français', english: 'French' },

  // Brazil (conversation only). `pt-BR` is exactly 5 chars, so it also fits the
  // VARCHAR(5) reading-assessment language columns; generic `pt` codes
  // normalise to it.
  'pt-BR': { native: 'Português (Brasil)', english: 'Portuguese (Brazil)' },
};

const SUPPORTED_LANGUAGES = Object.keys(LANGUAGES);
const DEFAULT_LANGUAGE = 'en';

/**
 * The one language a single-language deployment runs in, from FORCED_LANGUAGE
 * (e.g. `pt-BR`). Read at call time so tests and the operator console can change
 * it without a restart. Matching is case-insensitive and resolves to the
 * canonical registry code; anything not in the registry is ignored (null), so a
 * typo can never half-apply a language the platform has no strings for.
 *
 * @param {Object<string, string|undefined>} [env=process.env]
 * @returns {string|null} canonical code, or null when not forced
 */
function getForcedLanguage(env = process.env) {
  const raw = typeof env?.FORCED_LANGUAGE === 'string' ? env.FORCED_LANGUAGE.trim() : '';
  if (!raw) return null;
  const wanted = raw.toLowerCase();
  return SUPPORTED_LANGUAGES.find((code) => code.toLowerCase() === wanted) || null;
}

/**
 * Columns a users row must carry under FORCED_LANGUAGE: the forced language,
 * locked so no auto-detection path can move it. Empty when not forced, so it is
 * safe to spread into any insert/update.
 *
 * @param {Object<string, string|undefined>} [env=process.env]
 * @returns {{preferred_language?: string, language_locked?: boolean}}
 */
function forcedUserFields(env = process.env) {
  const forced = getForcedLanguage(env);
  return forced ? { preferred_language: forced, language_locked: true } : {};
}

// What /language says on a single-language deployment, in that language.
const FORCED_LANGUAGE_NOTICES = {
  'pt-BR': '🌐 Neste serviço, eu converso sempre em português. Pode me mandar sua mensagem!',
};

/**
 * The reply to a language-change request when the language is forced.
 * Falls back to English naming the language when no translation exists.
 *
 * @param {string} code the forced language code
 * @returns {string}
 */
function forcedLanguageNotice(code) {
  return FORCED_LANGUAGE_NOTICES[code]
    || `🌐 On this service I always reply in ${getLabel(code)}.`;
}

// Codes whose scripts are right-to-left (Perso-Arabic). Indian (Brahmic)
// scripts are LTR, so they are intentionally excluded.
const RTL_LANGUAGES = ['ur', 'ar', 'pa-PK', 'sd-PK', 'ps-PK', 'bal-PK'];

/**
 * @param {string} code
 * @returns {boolean} whether the code is a supported language
 */
function isSupported(code) {
  return typeof code === 'string' && SUPPORTED_LANGUAGES.includes(code);
}

/**
 * Human-readable label for a code, e.g. "हिन्दी (Hindi)".
 * Falls back to the raw code for unknown values.
 * @param {string} code
 * @returns {string}
 */
function getLabel(code) {
  const entry = LANGUAGES[code];
  if (!entry) return code;
  return entry.native === entry.english
    ? entry.native
    : `${entry.native} (${entry.english})`;
}

/**
 * English name for a code (used in logs / LLM prompts).
 * @param {string} code
 * @returns {string}
 */
function getEnglishName(code) {
  return LANGUAGES[code]?.english || code;
}

/**
 * Build a WhatsApp/settings dropdown ({id,title}) from a list of codes,
 * skipping unknown codes. Order follows the input array.
 * @param {string[]} codes
 * @returns {{id: string, title: string}[]}
 */
function toDropdown(codes) {
  return (Array.isArray(codes) ? codes : [])
    .filter((c) => LANGUAGES[c])
    .map((c) => ({ id: c, title: getLabel(c) }));
}

/**
 * @param {string} code
 * @returns {boolean} whether the code's script is right-to-left
 */
function isRTL(code) {
  return RTL_LANGUAGES.includes(code);
}

module.exports = {
  LANGUAGES,
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  RTL_LANGUAGES,
  isSupported,
  getLabel,
  getEnglishName,
  toDropdown,
  isRTL,
  getForcedLanguage,
  forcedUserFields,
  forcedLanguageNotice,
};
