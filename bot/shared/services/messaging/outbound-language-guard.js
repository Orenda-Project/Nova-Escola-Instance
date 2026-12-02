'use strict';
/**
 * Outbound language guard — the safety net for single-language deployments.
 *
 * With FORCED_LANGUAGE set (e.g. pt-BR), a teacher must never read English.
 * Copy is localized at its source, but much of the bot was written English
 * first, so a missed string, an 'en' fallback or an LLM answering in English
 * would still reach the teacher. Every outbound text passes through ensure()
 * just before it is sent: a paragraph that reads as English makes the whole
 * message go through one translation call (parts already in the deployment's
 * language are kept as they are), and a `language.leak` line is logged so the
 * source can be fixed. It never blocks or fails a send: on any error, timeout
 * or a deployment without FORCED_LANGUAGE (or forced to English), the text is
 * returned unchanged.
 *
 * Detection is a stopword count, not a model: English function words that are
 * not also words in Portuguese or Spanish ("a", "no", "me", "for", "use",
 * "time" are left out on purpose). A paragraph is English when at least
 * MIN_ENGLISH_HITS of its words — and at least ENGLISH_RATIO of them — are on
 * the list; real Portuguese scores ~0. Command words ("menu", "quiz") and URLs
 * never count.
 */
const { getForcedLanguage, LANGUAGES } = require('../../config/supported-languages');
const { COMMAND_WORDS } = require('./command-words');
const { logToFile } = require('../../utils/logger');

const MIN_WORDS = 4;
const MIN_ENGLISH_HITS = 2;
const ENGLISH_RATIO = 0.2;
const TRANSLATE_TIMEOUT_MS = 10000;
const CACHE_LIMIT = 500;
const MAX_TRANSLATION_TOKENS = 4000;
const DEFAULT_MODEL = 'openai/gpt-4.1-mini';

const ENGLISH_WORDS = new Set([
  'the', 'and', 'you', 'your', 'yours', 'is', 'are', 'was', 'were', 'to', 'of', 'with', 'this', 'that',
  'these', 'those', 'will', 'would', 'have', 'has', 'had', 'please', 'i', "i'm", "i'll", 'my', 'we', 'our',
  'can', 'could', 'what', 'which', 'who', 'when', 'where', 'how', 'it', "it's", 'its', 'be', 'been', 'from',
  'by', 'on', 'at', 'an', 'or', 'if', 'not', 'all', 'any', 'there', 'their', 'they', 'them', 'here',
  'about', 'into', 'than', 'then', 'just', 'also', 'should', 'may', 'might', "don't", "can't", "couldn't",
  "you're", "you'll", "let's", 'get', 'got', 'like', 'want', 'need', 'send', 'sent', 'reply', 'try', 'again',
  'sorry', 'thank', 'thanks', 'ready', 'lesson', 'teacher', 'students', 'student', 'class', 'now', 'only',
  'some', 'more', 'one', 'each', 'every', 'after', 'before', 'while', 'until', 'because', 'did', 'does',
  'done', 'make', 'made', 'see', 'help', 'start', 'started', 'still', 'yet', 'very', 'great', 'good',
]);

const translations = new Map(); // text -> translated text (insertion order = eviction order)

function targetLanguage() {
  const forced = getForcedLanguage();
  if (!forced || forced.toLowerCase().startsWith('en')) return null;
  return forced;
}

function wordsOf(paragraph) {
  const lowered = String(paragraph)
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*_~>#[\]()]/g, ' ')
    .toLowerCase()
    .replace(/[’]/g, "'");
  return lowered.match(/[a-zà-ÿ']+/g) || [];
}

function paragraphLooksEnglish(paragraph) {
  const words = wordsOf(paragraph).filter((w) => !COMMAND_WORDS.includes(w));
  if (words.length < MIN_WORDS) return false;
  const hits = words.filter((w) => ENGLISH_WORDS.has(w)).length;
  return hits >= MIN_ENGLISH_HITS && hits / words.length >= ENGLISH_RATIO;
}

/**
 * @param {string} text
 * @returns {boolean} true when any paragraph of the text reads as English
 */
function looksEnglish(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return text.split(/\n\s*\n|\n(?=\s*\d+[.)️⃣])/).some(paragraphLooksEnglish);
}

function systemPrompt(language) {
  const name = (LANGUAGES[language] && LANGUAGES[language].english) || language;
  return [
    `You translate chat messages that a teaching assistant sends to a teacher into ${name}.`,
    `Translate every English part. Leave any part already in ${name} exactly as it is.`,
    'Keep the formatting exactly: line breaks, emojis, *bold* and _italic_ markers, numbered options, numbers, '
      + 'dates, names, URLs and file names.',
    `Keep these command words in English, unchanged: ${COMMAND_WORDS.join(', ')}.`,
    'Speak to the teacher warmly and simply, as "você". Reply with the translated message only.',
  ].join('\n');
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`translation timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function translate(text, language) {
  // eslint-disable-next-line global-require -- lazy: the client is only needed when a leak is caught
  const { getClient } = require('../llm-client');
  const response = await withTimeout(getClient().chat.completions.create({
    model: process.env.LANGUAGE_GUARD_MODEL || DEFAULT_MODEL,
    temperature: 0,
    max_tokens: Math.min(MAX_TRANSLATION_TOKENS, Math.ceil(text.length / 2) + 200),
    messages: [
      { role: 'system', content: systemPrompt(language) },
      { role: 'user', content: text },
    ],
  }), TRANSLATE_TIMEOUT_MS);
  const out = response && response.choices && response.choices[0] && response.choices[0].message
    && response.choices[0].message.content;
  return typeof out === 'string' && out.trim() ? out.trim() : null;
}

function remember(text, translated) {
  if (translations.size >= CACHE_LIMIT) translations.delete(translations.keys().next().value);
  translations.set(text, translated);
}

const logsMessageText = () => /^(true|1|on)$/i.test(String(process.env.LOG_MESSAGE_TEXT || '').trim());

function logLeak(text, language, outcome) {
  const detail = { event: 'language.leak', language, outcome, length: text.length };
  if (logsMessageText()) detail.text = text.slice(0, 300);
  logToFile('🌐 language.leak — English outbound text caught', detail);
}

/**
 * The text to actually send: unchanged, or translated into FORCED_LANGUAGE
 * when it reads as English. Never throws.
 *
 * @param {string} text outbound message text or caption
 * @returns {Promise<string>}
 */
async function ensure(text) {
  try {
    const language = targetLanguage();
    if (!language || !looksEnglish(text)) return text;
    if (translations.has(text)) return translations.get(text);
    const translated = await translate(text, language);
    if (!translated) {
      logLeak(text, language, 'empty_translation');
      return text;
    }
    remember(text, translated);
    logLeak(text, language, 'translated');
    return translated;
  } catch (error) {
    logToFile('🌐 language.leak — translation failed, sent as is', { event: 'language.leak', outcome: 'failed', error: error.message });
    return text;
  }
}

module.exports = {
  ensure,
  looksEnglish,
  _clearCache: () => translations.clear(),
};
