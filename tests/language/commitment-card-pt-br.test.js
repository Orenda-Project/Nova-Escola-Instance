'use strict';
/**
 * The commitment card a teacher gets after the reflective questions. Its
 * language was cut to two letters ('pt-BR' -> 'pt'), a key neither the prompt
 * rules nor the card labels have, so the model was told "write in English"
 * and the card was drawn with English labels.
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../bot/shared/services/gpt5-mini.service', () => ({
  openai: { chat: { completions: { create: jest.fn(async () => ({ choices: [{ message: { content: JSON.stringify({ commitment: 'c', action: 'a', lesson_label: 'l', highlights: [] }) } }] })) } } },
}));
const GPT5 = require('../../bot/shared/services/gpt5-mini.service');
const { generateCommitmentCard } = require('../../bot/shared/services/coaching/coaching-card/commitment-card.service');
const { buildCardHtml } = require('../../bot/shared/services/coaching/coaching-card/card-template');

const ANALYSIS = { framework: 'oecd', strengths: [{ title: 'Elogios específicos' }], growth_opportunities: [{ area: 'Perguntas abertas' }] };
const CONVERSATION = { questions: [{ question_number: 3, question: 'Q3?', answer: 'Quero fazer mais perguntas abertas.' }] };

describe('commitment card in pt-BR', () => {
  test('the model is asked for Brazilian Portuguese, with no "keep terms in English" rule', async () => {
    await generateCommitmentCard(ANALYSIS, CONVERSATION, 'pt-BR', { teacherName: '' });
    const prompt = GPT5.openai.chat.completions.create.mock.calls[0][0].messages[0].content;
    expect(prompt).toMatch(/IN BRAZILIAN PORTUGUESE/);
    expect(prompt).not.toMatch(/MUST appear in ENGLISH/);
  });

  test('the card is drawn with Portuguese labels', () => {
    const html = buildCardHtml({ commitment: 'c', action: 'a', highlights: [], lesson_label: 'l' }, { language: 'pt-BR' });
    expect(html).toMatch(/Seu compromisso · Próxima aula/);
    expect(html).not.toMatch(/Your commitment/);
  });

  test('two-letter languages still work as before', () => {
    expect(buildCardHtml({ commitment: 'c', action: 'a', highlights: [] }, { language: 'sw-KE' })).toMatch(/Ahadi yako/);
  });
});
