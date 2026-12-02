'use strict';
/**
 * The lesson's topic and subject, inferred from the transcript, are printed on
 * the report (caption, header) and seed the follow-up quiz. The prompts asked
 * for English with Pakistani examples ("Islamiyat"), and the fallback topic
 * was "Classroom Observation".
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
const GPT5 = require('../../bot/shared/services/gpt5-mini.service');

const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

function withModel(reply, fail = false) {
  const create = jest.fn(async () => {
    if (fail) throw new Error('down');
    return { choices: [{ message: { content: reply } }], usage: { completion_tokens: 3 } };
  });
  GPT5.openai = { chat: { completions: { create } } };
  return create;
}

test('topic: asked for in Brazilian Portuguese; fallback is Portuguese', async () => {
  const create = withModel('Frações equivalentes');
  expect(await GPT5.inferLessonTopic('Professora: hoje vamos ver frações')).toBe('Frações equivalentes');
  expect(create.mock.calls[0][0].messages[0].content).toMatch(/Brazilian Portuguese/);
  withModel('', true);
  expect(await GPT5.inferLessonTopic('...')).toBe('Observação de aula');
});

test('subject: Brazilian curriculum subjects in Portuguese, no Pakistani examples', async () => {
  const create = withModel('Matemática');
  await GPT5.inferLessonSubject('Professora: hoje vamos ver frações');
  const prompt = create.mock.calls[0][0].messages[0].content;
  expect(prompt).toMatch(/Matemática/);
  expect(prompt).not.toMatch(/Islamiyat|Pakistani/);
});
