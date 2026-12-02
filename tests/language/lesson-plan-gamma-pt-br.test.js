'use strict';
/**
 * Gamma lays a lesson plan out in "preserve" mode: it keeps the section
 * headings it is given. Given English headings ("## 1. LEARNING OBJECTIVES"),
 * a pt-BR teacher's PDF came out with English titles. A pt-BR plan gets its
 * whole framework — headings, bullets, instructions — in Portuguese, with the
 * same nine sections.
 */
const { buildLessonPlanPrompt, SECTION_COUNT } = require('../../bot/shared/services/lesson-plan-template.service');
const { getLanguageConfig } = require('../../bot/shared/config/gamma-languages.config');

const headingsOf = (text) => text.match(/^## \d+\. .+$/gm) || [];

describe('pt-BR lesson-plan framework', () => {
  const pt = buildLessonPlanPrompt({ language: 'pt-BR' });

  test('keeps the nine sections, every heading in Portuguese', () => {
    const headings = headingsOf(pt.inputText);
    expect(headings).toHaveLength(SECTION_COUNT);
    expect(headings[0]).toMatch(/OBJETIVOS DE APRENDIZAGEM/);
    expect(headings[8]).toMatch(/DIFERENCIAÇÃO/);
    expect(pt.inputText).not.toMatch(/LEARNING OBJECTIVES|DIFFERENTIATION|Throughout the lesson plan/);
  });

  test('the instructions to Gamma are Portuguese and quote the same section count', () => {
    expect(pt.additionalInstructions).toMatch(new RegExp(`todas as ${SECTION_COUNT} seções`));
    expect(pt.additionalInstructions).toMatch(/português do Brasil/);
    expect(pt.sectionCount).toBe(SECTION_COUNT);
  });

  test('other languages keep the English framework unchanged', () => {
    expect(headingsOf(buildLessonPlanPrompt({ language: 'en' }).inputText)[0]).toMatch(/LEARNING OBJECTIVES/);
    expect(headingsOf(buildLessonPlanPrompt({ language: 'ur' }).inputText)[0]).toMatch(/LEARNING OBJECTIVES/);
  });

  test('the request is introduced in Portuguese, not "based on this request"', () => {
    expect(getLanguageConfig('pt-BR').requestLead).toBe('a partir deste pedido:');
    expect(getLanguageConfig('en').requestLead).toBe('based on this request:');
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../bot/shared/services/content.service.js'), 'utf8');
    expect(src).not.toMatch(/based on this request/);
  });
});
