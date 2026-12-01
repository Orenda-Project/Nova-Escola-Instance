'use strict';
/**
 * The /menu feature list in languages other than English.
 *
 * Every channel driver carries its own English menu (wording differs slightly
 * per channel and is pinned by their tests). A language listed here replaces
 * that English menu; any other language keeps the driver's English, unchanged.
 * Reading is left out where a reading assessment cannot run (a deployment
 * forced to a language without reading norms, e.g. pt-BR).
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
      Object.freeze({ id: 'menu_coaching', title: 'Retorno sobre a aula', description: 'Devolutiva a partir da gravação da sua aula' }),
      Object.freeze({ id: 'menu_reading', title: 'Avaliação de leitura', description: 'Fluência leitora da turma' }),
      Object.freeze({ id: 'menu_video', title: 'Vídeos com IA', description: 'Vídeos educativos gerados por IA' }),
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
function featureMenuFor(language) {
  const menu = MENUS[language];
  if (!menu) return null;
  const options = menu.options.filter((o) => o.id !== 'menu_reading' || isReadingAvailable(language));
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
