'use strict';
/**
 * "Reprodução para o 2º ano" came back as "Reproduction for 2nd grade": the
 * topic extractor translated it, so a Portuguese teacher read "Tema:
 * Reproduction for 2nd grade" and got an English-named PDF. The topic stays in
 * the language the teacher wrote it in.
 */
function load() {
  jest.resetModules();
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  const service = require('../../bot/shared/services/openai.service');
  const create = jest.fn(async () => ({ choices: [{ message: { content: ' Reprodução para o 2º ano ' } }] }));
  service.openai = { chat: { completions: { create } } };
  return { service, create };
}

describe('extractTopic', () => {
  test('asks for the topic in the language of the message, never a translation', async () => {
    const { service, create } = load();
    const topic = await service.extractTopic('Reprodução para o 2º ano');
    expect(topic).toBe('Reprodução para o 2º ano');
    const system = create.mock.calls[0][0].messages.find((m) => m.role === 'system').content;
    expect(system).toMatch(/same language/i);
    expect(system).toMatch(/never translate/i);
  });

  test('when extraction fails, the teacher\'s own words are the topic (not "General Education Topic")', async () => {
    const { service, create } = load();
    create.mockRejectedValueOnce(new Error('provider down'));
    expect(await service.extractTopic('  Reprodução para o 2º ano  ')).toBe('Reprodução para o 2º ano');
  });
});
