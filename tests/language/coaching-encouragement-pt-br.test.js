'use strict';
/**
 * The warm line after the recording is transcribed. Its prompt was English
 * ("a supportive teaching coach in Pakistan", no language asked for) and its
 * fallback was English, so a Brazilian teacher got "Transcription complete,
 * Musha! You taught for 21 minutes - that's great stamina!".
 */
function load({ fail = false } = {}) {
  jest.resetModules();
  const create = jest.fn(async () => {
    if (fail) throw new Error('down');
    return { choices: [{ message: { content: 'Parabéns pela aula!' } }] };
  });
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/services/llm-client', () => ({ getClient: () => ({ chat: { completions: { create } } }) }));
  return { svc: require('../../bot/shared/services/coaching/coaching-helpers.service'), create };
}

const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('encouraging message', () => {
  test('the model is asked for Brazilian Portuguese, with no Pakistan framing', async () => {
    const { svc, create } = load();
    await svc.generateEncouragingMessage('Musha', 1260);
    const system = create.mock.calls[0][0].messages[0].content;
    expect(system).toMatch(/Brazilian Portuguese/);
    expect(system).not.toMatch(/Pakistan/);
  });

  test('the fallback is Portuguese, and a missing name is not printed as "null"', async () => {
    const { svc } = load({ fail: true });
    expect(await svc.generateEncouragingMessage('Musha', 1260)).toBe('✅ Transcrição concluída, Musha! Você deu 21 minutos de aula — que fôlego! 💪');
    expect(await svc.generateEncouragingMessage(null, 1260)).toBe('✅ Transcrição concluída! Você deu 21 minutos de aula — que fôlego! 💪');
  });
});
