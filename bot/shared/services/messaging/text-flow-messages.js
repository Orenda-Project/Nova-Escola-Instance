'use strict';
/**
 * The lines the channel adapters send around a text flow (cancelled / retry /
 * continue). Its own module so the adapters can require it directly, without
 * loading — or, in tests, mocking — the whole text-flow engine.
 */

const { getForcedLanguage } = require('../../config/supported-languages');

/**
 * What the channel adapters say around a text flow. English is exactly what
 * the adapters have always sent; FORCED_LANGUAGE=pt-BR selects Portuguese.
 * Command words (/menu, cancel) stay as typed.
 */
const MESSAGES = {
  cancelled: {
    en: 'Okay, cancelled. Type /menu to see what else I can do.',
    'pt-BR': 'Tudo bem, cancelado. Envie "menu" para ver o que mais posso fazer.',
  },
  retry: {
    en: "Sorry, I didn't catch that. Please pick one of these -- or reply **cancel** to stop.",
    'pt-BR': 'Desculpe, não entendi. Escolha uma destas opções -- ou responda **cancelar** para parar.',
  },
  continuePrompt: {
    en: 'Please reply to continue.',
    'pt-BR': 'Responda para continuar.',
  },
};

/**
 * @param {'cancelled'|'retry'|'continuePrompt'} key
 * @param {string} [language] explicit language; defaults to the deployment's forced one
 * @returns {string}
 */
function message(key, language = getForcedLanguage()) {
  const entry = MESSAGES[key];
  if (!entry) return '';
  return entry[language] || entry.en;
}

module.exports = { MESSAGES, message };
