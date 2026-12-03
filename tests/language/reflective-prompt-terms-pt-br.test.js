'use strict';
/**
 * The Portuguese reflective question is read aloud by a Brazilian voice. The
 * prompt told the model to keep subject terms in English ("photosynthesis",
 * "place value"), so the voice read English words in the middle of the
 * question. A pt-BR question keeps the Portuguese terms the teacher used;
 * other languages keep the code-switch rule.
 */
const { resolveProfile } = require('../../bot/shared/services/coaching/reflective-questions/language-profiles');
const { buildQuestionPrompt } = require('../../bot/shared/services/coaching/reflective-questions/question-prompt');
const { buildCorpusPrompt } = require('../../bot/shared/services/coaching/reflective-questions/corpus-prompt');

const CORPUS = { lesson_throughline_en: 'fractions', significant_moments: [], collective_moments: [] };

describe('subject terms in the reflective prompts', () => {
  test('pt-BR: Portuguese terms, never "stay in English"', () => {
    const profile = resolveProfile('pt-BR');
    for (const prompt of [buildQuestionPrompt(1, CORPUS, profile, 'Musha'), buildCorpusPrompt(profile)]) {
      expect(prompt).not.toMatch(/SUBJECT-MATTER TERMS STAY IN ENGLISH/);
      expect(prompt).toMatch(/fotossíntese/);
    }
  });

  test('Urdu keeps the English code-switch rule', () => {
    const profile = resolveProfile('ur');
    expect(buildQuestionPrompt(1, CORPUS, profile, '')).toMatch(/SUBJECT-MATTER TERMS STAY IN ENGLISH/);
    expect(buildCorpusPrompt(profile)).toMatch(/SUBJECT-MATTER TERMS STAY IN ENGLISH/);
  });
});

// A live question 3 asked "o que você quer … perguntar a si mesma" — a feminine
// form for a teacher whose gender Rumi does not know.
test('pt-BR gender rule names reflexive forms and the neutral way to say them', () => {
  const prompt = buildQuestionPrompt(3, CORPUS, resolveProfile('pt-BR'), 'Musha');
  expect(prompt).toMatch(/a si mesma/);
  expect(prompt).toMatch(/se perguntar/);
});
