'use strict';
/**
 * pt-BR pronunciation falls back to LLM analysis in Portuguese (no provider
 * scores Portuguese reading here): the passage and transcript are compared by a
 * pinned pt-BR prompt, whose strengths/improvements feed the summary and the
 * voice feedback. If the model fails, the text comparison is accent-aware.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const mockCreate = jest.fn();
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClient: () => ({ chat: { completions: { create: (...a) => mockCreate(...a) } } }),
}));
jest.mock('../../bot/shared/storage/r2', () => ({
  downloadFromR2: jest.fn(() => { throw new Error('must not download for pt-BR'); }),
  extractKeyFromUrl: jest.fn(),
}));

const PronunciationService = require('../../bot/shared/services/reading/pronunciation.service');

beforeEach(() => mockCreate.mockReset());

describe('pt-BR pronunciation', () => {
  test('is an LLM analysis in Portuguese, pinned to pt-BR', async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({
      pronunciationScore: 82, fluencyScore: 75, mispronunciations: ['acerola'],
      strengths: ['Lê com boa entonação'], improvements: ['Atenção ao "lh" em "olho"'],
    }) } }] });
    const r = await PronunciationService.assessPronunciation('a-1', 'https://r2/x.ogg', 'O avô plantou acerola.', 'pt-BR', 'o avo plantou acerola');
    const prompt = mockCreate.mock.calls[0][0].messages.map((m) => m.content).join('\n');
    expect(prompt).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(prompt).toMatch(/português|Portuguese/);
    expect(r.source).toBe('llm-text');
    expect(r.pronunciationScore).toBe(82);
    expect(r.strengths).toEqual(['Lê com boa entonação']);
    expect(r.improvements).toEqual(['Atenção ao "lh" em "olho"']);
    // Accents are not mispronunciations: every passage word was read.
    expect(r.accuracyScore).toBe(100);
  });

  test('a model failure falls back to an accent-aware text comparison', async () => {
    mockCreate.mockRejectedValue(new Error('timeout'));
    const r = await PronunciationService.assessPronunciation('a-1', 'https://r2/x.ogg', 'A mãe é professora.', 'pt-BR', 'a mae e professora');
    expect(r.source).toBe('fallback');
    expect(r.accuracyScore).toBe(100);
    expect(r.words.map((w) => w.word)).toEqual(['a', 'mãe', 'é', 'professora']);
  });

  test('English still goes to the provider path (unchanged)', async () => {
    const spy = jest.spyOn(PronunciationService, 'assessEnglishPronunciation').mockResolvedValue({ source: 'azure' });
    await PronunciationService.assessPronunciation('a-1', 'u', 'ref', 'en', 'trans');
    expect(spy).toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
