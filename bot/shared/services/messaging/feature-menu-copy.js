'use strict';
/**
 * The /menu feature list in languages other than English.
 *
 * Every channel driver carries its own English menu (wording differs slightly
 * per channel and is pinned by their tests). A language listed here replaces
 * that English menu; any other language keeps the driver's English, unchanged.
 * An entry whose feature cannot run here is left out (ENTRY_AVAILABLE): reading
 * on a deployment forced to a language without reading norms, video without
 * its switch and key, the portal without PORTAL_URL.
 */

const { isReadingAvailable } = require('../reading/reading-availability');

const MENUS = Object.freeze({
  'pt-BR': Object.freeze({
    header: 'Veja o que eu posso fazer!',
    body: 'Posso ajudar com planos de aula, retorno sobre as suas aulas e muito mais. Escolha uma opção para começar:',
    footer: 'Toque para ver as opções',
    button: 'Ver opções',
    sectionTitle: 'O que eu faço',
    textIntro: 'Veja o que eu posso fazer!',
    options: Object.freeze([
      Object.freeze({ id: 'menu_lesson_plan', title: 'Planos de aula', description: 'Planos de aula completos em PDF' }),
      Object.freeze({ id: 'menu_pic_lp', title: 'Plano a partir de fotos', description: 'Fotografe páginas do livro e receba o plano' }),
      Object.freeze({ id: 'menu_coaching', title: 'Retorno sobre a aula', description: 'Devolutiva a partir da gravação da sua aula' }),
      Object.freeze({ id: 'menu_exam', title: 'Correção de provas', description: 'Fotografe as provas e eu corrijo' }),
      Object.freeze({ id: 'menu_reading', title: 'Avaliação de leitura', description: 'Fluência leitora da turma' }),
      Object.freeze({ id: 'menu_video', title: 'Vídeos com IA', description: 'Vídeos educativos gerados por IA' }),
      Object.freeze({ id: 'menu_portal', title: 'Meu portal', description: 'Seus planos e relatórios num só lugar' }),
      Object.freeze({ id: 'menu_other', title: 'Pergunte o que quiser', description: 'Tire dúvidas sobre o ensino' }),
    ]),
  }),
});

/**
 * The feature menu for a language, or null when the driver's English menu applies.
 *
 * @param {string|undefined} language
 * @returns {{header: string, body: string, footer: string, button: string, sectionTitle: string,
 *   textIntro: string, options: {id: string, title: string, description: string}[]}|null}
 */
const isOn = (value) => String(value || '').trim().toLowerCase() === 'true';
const isSetVar = (value) => String(value || '').trim() !== '';

/**
 * Whether a menu entry's feature can run on this deployment — the menu never
 * offers a dead end ("Vídeos com IA" with video switched off answered "chega
 * em breve"). Entries not listed are always offered.
 */
const ENTRY_AVAILABLE = Object.freeze({
  menu_reading: (language) => isReadingAvailable(language),
  // Same switches the video orchestrator and image service check.
  menu_video: () => isOn(process.env.VIDEO_GENERATION_ENABLED) && isSetVar(process.env.KIE_API_KEY),
  // Exam checker: on with the core model key unless EXAM_CHECKER_ENABLED turns it off
  // (exam-checker.handler.js#isExamCheckerEnabled).
  menu_exam: () => (isSetVar(process.env.OPENROUTER_API_KEY) || isSetVar(process.env.OPENAI_API_KEY))
    && !['false', '0', 'off'].includes(String(process.env.EXAM_CHECKER_ENABLED || '').trim().toLowerCase()),
  menu_portal: () => isSetVar(process.env.PORTAL_URL),
});

function featureMenuFor(language) {
  const menu = MENUS[language];
  if (!menu) return null;
  const options = menu.options.filter((o) => !ENTRY_AVAILABLE[o.id] || ENTRY_AVAILABLE[o.id](language));
  return { ...menu, options };
}

/**
 * The list-menu payload a driver sends (header + one section of rows): the
 * translated menu when there is one, else exactly the driver's English menu.
 *
 * @param {string|undefined} language
 * @param {{header: string, button: string, sectionTitle: string, options: object[]}} english
 * @returns {{header: string, action: {button: string, sections: {title: string, rows: object[]}[]}}}
 */
function buildFeatureMenuPayload(language, english) {
  const menu = featureMenuFor(language);
  const source = menu
    ? { header: menu.header, button: menu.button, sectionTitle: menu.sectionTitle, options: menu.options.map(({ id, title }) => ({ id, title })) }
    : english;
  return {
    header: source.header,
    action: { button: source.button, sections: [{ title: source.sectionTitle, rows: source.options }] },
  };
}

module.exports = { featureMenuFor, buildFeatureMenuPayload };
