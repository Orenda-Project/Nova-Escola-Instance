'use strict';
/**
 * Which teacher languages can run a reading assessment.
 *
 * Scoring needs language-specific norms that only exist for English and Urdu
 * today: WCPM/LCPM benchmarks (config/reading-benchmarks.js and the
 * check_benchmark_status SQL function), letter names, and passage generation.
 * Any other language would be pushed into an English/Urdu-only flow, so the
 * entry points ask here first and tell the teacher plainly instead.
 */

const { getForcedLanguage } = require('../../config/supported-languages');

const READING_LANGUAGES = Object.freeze(['en', 'ur']);

const UNAVAILABLE_MESSAGES = Object.freeze({
  'pt-BR': '📖 A avaliação de leitura ainda não está disponível em português. Enquanto isso, posso ajudar com planos de aula, quiz e retorno sobre a sua aula — é só pedir!',
  en: '📖 The reading assessment is not available in your language yet. In the meantime I can help with lesson plans, quizzes and feedback on your lessons — just ask!',
});

/**
 * Can this teacher start a reading assessment? English and Urdu always can.
 * A deployment forced to one language without reading norms (FORCED_LANGUAGE,
 * e.g. pt-BR) cannot. Otherwise unchanged: in a multi-language deployment a
 * teacher of any language can still assess an English or Urdu passage.
 *
 * @param {string|null|undefined} language teacher's language code
 * @param {Object<string, string|undefined>} [env=process.env]
 * @returns {boolean}
 */
function isReadingAvailable(language, env = process.env) {
  if (typeof language === 'string' && READING_LANGUAGES.includes(language)) return true;
  return !getForcedLanguage(env);
}

/**
 * @param {string|null|undefined} language teacher's language code
 * @returns {string} the "not available" notice, in that language when we have it
 */
function readingUnavailableMessage(language) {
  return UNAVAILABLE_MESSAGES[language] || UNAVAILABLE_MESSAGES.en;
}

module.exports = { READING_LANGUAGES, isReadingAvailable, readingUnavailableMessage };
