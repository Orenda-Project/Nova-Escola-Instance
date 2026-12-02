'use strict';
/**
 * A Brazilian teacher asks in Portuguese. The intent classifier knew only
 * English and Urdu examples, and its keyword fallback (when the model call
 * fails) had no Portuguese at all, so "Plano de aula sobre frações" could end
 * up as general chat instead of a lesson plan.
 */
function load() {
  jest.resetModules();
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  const service = require('../../bot/shared/services/openai.service');
  const create = jest.fn(async () => ({ choices: [{ message: { content: 'lesson_plan' } }] }));
  service.openai = { chat: { completions: { create } } };
  return { service, create };
}

describe('intent detection in Portuguese', () => {
  test('the classifier is shown Portuguese examples', async () => {
    const { service, create } = load();
    await service.detectIntent('Plano de aula sobre frações para o 4º ano');
    const system = create.mock.calls[0][0].messages[0].content;
    expect(system).toMatch(/Portuguese/);
    expect(system).toMatch(/"Plano de aula sobre frações para o 4º ano" → lesson_plan/);
    expect(system).toMatch(/→ presentation/);
  });

  test.each([
    ['Plano de aula sobre frações para o 4º ano', 'lesson_plan'],
    ['Preciso de um planejamento de ciências', 'lesson_plan'],
    ['Faz uma apresentação sobre o ciclo da água', 'presentation'],
    ['Quero slides sobre o sistema solar', 'presentation'],
  ])('keyword fallback: "%s" → %s', (message, type) => {
    const { service } = load();
    expect(service._fallbackIntentDetection(message).type).toBe(type);
  });
});
