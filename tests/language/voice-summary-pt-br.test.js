'use strict';
/**
 * The spoken summary at the end of coaching. For pt-BR the prompt carried
 * "ENGLISH LANGUAGE NOTES" next to the target language, over English
 * observation data, so the script could drift into English.
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
const GPT5 = require('../../bot/shared/services/gpt5-mini.service');

test('the pt-BR voice summary is asked for in Brazilian Portuguese, with no English notes', async () => {
  const create = jest.fn(async () => ({ choices: [{ message: { content: 'Oi!' } }], usage: { completion_tokens: 3 } }));
  GPT5.openai = { chat: { completions: { create } } };
  await GPT5.summarizeForVoiceDebrief({ strengths: [] }, 'pt-BR');
  const prompt = create.mock.calls[0][0].messages[0].content;
  expect(prompt).toMatch(/BRAZILIAN PORTUGUESE NOTES/);
  expect(prompt).not.toMatch(/ENGLISH LANGUAGE NOTES/);
});

// The first live summary told the teacher "…informe os alunos e reprogramem a
// atividade" — a plural verb for one teacher. The notes say singular, with examples.
test('the pt-BR notes ask for singular verbs for the one teacher', async () => {
  const create = jest.fn(async () => ({ choices: [{ message: { content: 'Oi!' } }], usage: { completion_tokens: 3 } }));
  GPT5.openai = { chat: { completions: { create } } };
  await GPT5.summarizeForVoiceDebrief({ strengths: [] }, 'pt-BR');
  const prompt = create.mock.calls[0][0].messages[0].content;
  expect(prompt).toMatch(/singular/i);
  expect(prompt).toMatch(/reprograme/);
  expect(prompt).toMatch(/never.*reprogramem/i);
});
