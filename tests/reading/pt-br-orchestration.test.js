'use strict';
/**
 * pt-BR around the pipeline: the automatic-mode welcome, level names and
 * finish words; the "analysing" and "expired" messages of the audio receipt;
 * and the comprehension follow-ups in the handlers (next-question label, the
 * vocabulary-button feedback) — all Portuguese, none generated in English.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const mockCreate = jest.fn(async () => ({ choices: [{ message: { content: 'ok' } }] }));
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClient: () => ({ chat: { completions: { create: (...a) => mockCreate(...a) } } }),
}));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn().mockResolvedValue(true) }));
const mockUpdate = jest.fn(() => ({ eq: async () => ({ error: null }) }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: () => ({ update: mockUpdate }) }));

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const AutoLevel = require('../../bot/shared/services/reading/auto-level-orchestrator.service');
const PtBrCopy = require('../../bot/shared/services/reading/pt-br-reading-copy');

beforeEach(() => { mockCreate.mockClear(); WhatsAppService.sendMessage.mockClear(); });

describe('automatic mode — pt-BR', () => {
  test('the welcome is fixed Portuguese copy, no model call', async () => {
    const r = await AutoLevel.startAutoAssessment('a-1', 'u-1', 'mtx:1', 'pt-BR', 4, 'pt-BR');
    expect(r.passageType).toBe('story');
    expect(mockCreate).not.toHaveBeenCalled();
    expect(WhatsAppService.sendMessage).toHaveBeenCalledWith('mtx:1', PtBrCopy.MESSAGES.autoWelcome);
  });

  test('level messages use Portuguese level names and are pinned to pt-BR', async () => {
    await AutoLevel.generateTransitionMessage('story', 'paragraph', 60, 'pt-BR');
    const prompt = mockCreate.mock.calls[0][0].messages[0].content;
    expect(prompt).toMatch(/leitura de história/);
    expect(prompt).toMatch(/leitura de parágrafo/);
    expect(prompt).toMatch(/MUST be written entirely in language code "pt-BR"/);
  });

  test('Portuguese finish words end an assessment; English and Urdu still do', () => {
    expect(AutoLevel.isFinishCommand('pronto')).toBe(true);
    expect(AutoLevel.isFinishCommand('Terminei!')).toBe(true);
    expect(AutoLevel.isFinishCommand('done')).toBe(true);
    expect(AutoLevel.isFinishCommand('بس')).toBe(true);
  });

  test('English welcome still comes from the model', async () => {
    await AutoLevel.generateWelcomeMessage('en');
    expect(mockCreate).toHaveBeenCalled();
  });
});

describe('fixed Portuguese copy', () => {
  test('every message reads as Portuguese and names the bare "menu" command, never a slash command', () => {
    const texts = Object.values(PtBrCopy.MESSAGES).flatMap((v) => {
      if (typeof v === 'function') return [v(3, 5)];
      if (typeof v === 'object') return Object.values(v);
      return [v];
    });
    for (const t of texts) {
      expect(t).not.toMatch(/\b(the|you|your|please|sorry|reading test)\b/i);
      expect(t).not.toMatch(/(^|\s)\/[a-z]/i);
    }
  });

  test('the results message carries the numbers and the profile', () => {
    const t = PtBrCopy.completionMessage({ teacherName: 'Ana', studentName: 'Kauã', metricLabel: 'palavras corretas por minuto', score: 41.6, accuracy: 92.4, profileLabel: 'Leitor iniciante' });
    expect(t).toBe('Olá, Ana! A avaliação de leitura de Kauã está pronta. Resultado: 42 palavras corretas por minuto e 92% de precisão. '
      + 'Perfil de leitor mais próximo (referência CAEd, 2º ano): Leitor iniciante. No relatório em PDF você encontra os detalhes e as recomendações.');
  });
});
