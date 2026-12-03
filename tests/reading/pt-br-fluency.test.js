'use strict';
/**
 * pt-BR alignment and scoring: words compare case-insensitively and leniently
 * on accents and punctuation (ASR accent variance is not a reading error), the
 * transcript is cleaned without eating Portuguese words ("ar" is a word, not a
 * language code), letters are matched by their Portuguese names, and WCPM /
 * LCPM / accuracy are computed exactly as before. English is unchanged.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const mockCreate = jest.fn();
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClient: () => ({ chat: { completions: { create: (...a) => mockCreate(...a) } } }),
}));

const FluencyService = require('../../bot/shared/services/reading/fluency.service');
const { matchAllLetters, PORTUGUESE_LETTER_NAMES } = require('../../bot/shared/utils/letter-name-mapping');

const assessment = (overrides) => ({
  id: 'a-1', language: 'pt-BR', passage_type: 'paragraph', audio_duration_seconds: 60, ...overrides,
});
const transcription = (text, seconds = 60) => ({
  text,
  wordTimestamps: [{ word: 'x', startMs: 0, endMs: 0 }, { word: 'y', startMs: seconds * 1000, endMs: seconds * 1000 }],
});

beforeEach(() => mockCreate.mockReset());

describe('pt-BR word alignment', () => {
  test('accents, case and punctuation never count as errors', async () => {
    const passage = 'A mãe de João é professora. Você já viu o ipê?';
    const asr = 'a mae de joao e professora voce ja viu o ipe';
    const m = await FluencyService.calculateFluencyMetrics(assessment({ passage_text: passage }), transcription(asr), null);
    expect(m.errors).toEqual([]);
    expect(m.wordsCorrect).toBe(11);
    expect(m.totalWords).toBe(11);
    expect(m.wordAccuracy).toBe(100);
    expect(m.wcpm).toBe(11);
  });

  test('real errors are found, and reported with the passage spelling', async () => {
    const passage = 'O avô plantou três pés de acerola.';
    const asr = 'o avo plantou dois pes acerola';
    const m = await FluencyService.calculateFluencyMetrics(assessment({ passage_text: passage }), transcription(asr, 30), null);
    expect(m.errors).toEqual([
      expect.objectContaining({ type: 'substitution', expected: 'três', actual: 'dois' }),
      expect.objectContaining({ type: 'omission', word: 'de' }),
    ]);
    expect(m.wordsCorrect).toBe(5);
    expect(m.wcpm).toBe(10);
  });

  test('"ar" in the transcript is a Portuguese word, not a language code', async () => {
    const passage = 'O ar da manhã estava fresco.';
    const asr = 'o ar da manhã estava fresco';
    const m = await FluencyService.calculateFluencyMetrics(assessment({ passage_text: passage }), transcription(asr), null);
    expect(m.errors).toEqual([]);
  });

  test('digits in the transcript match number words in the passage', async () => {
    const m = await FluencyService.calculateFluencyMetrics(
      assessment({ passage_text: 'Ela tem três gatos.' }), transcription('ela tem 3 gatos'), null,
    );
    expect(m.errors).toEqual([]);
  });

  test('diarization labels are cleaned from a Portuguese transcript', () => {
    expect(FluencyService.cleanTranscriptForAlignment('[00:01] Student (PT): o ar PT é bom', 'pt-BR')).toBe('o ar é bom');
    // An upper-case word that merely starts with a code letter pair is kept.
    expect(FluencyService.cleanTranscriptForAlignment('ARÁ ESPERA', 'pt-BR')).toBe('ARÁ ESPERA');
  });

  test('English cleaning and tokenizing are unchanged', () => {
    expect(FluencyService.cleanTranscriptForAlignment('[00:01] Teacher (EN): the ar is EN good')).toBe('the is good');
    expect(FluencyService.tokenize('Hello, World!')).toEqual(['hello', 'world']);
  });
});

describe('pt-BR letters', () => {
  test('every letter of the alphabet has Portuguese names', () => {
    for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') expect(PORTUGUESE_LETTER_NAMES[l].length).toBeGreaterThan(0);
    expect(PORTUGUESE_LETTER_NAMES.H).toContain('agá');
    expect(PORTUGUESE_LETTER_NAMES.J).toContain('jota');
  });

  test('letter names are matched in order, accent-insensitively', () => {
    const r = matchAllLetters(['B', 'a', 'H', 'j', 'X'], 'bê, a, aga, jota, xis', 'pt-BR');
    expect(r.matches).toEqual([true, true, true, true, true]);
    expect(r.accuracy).toBe(100);
  });

  test('a skipped or wrong letter is not matched, and one letter name is not reused', () => {
    const r = matchAllLetters(['B', 'C', 'D', 'B'], 'bê dê bê', 'pt-BR');
    expect(r.matches).toEqual([true, false, true, true]);
    const once = matchAllLetters(['A', 'A'], 'a', 'pt-BR');
    expect(once.matches).toEqual([true, false]);
  });

  test('LCPM for a pt-BR letters grid', async () => {
    const m = await FluencyService.calculateFluencyMetrics(
      assessment({ passage_type: 'letters', passage_text: 'B a H j' }),
      transcription('bê a agá jota', 30), null,
    );
    expect(m.metricType).toBe('LCPM');
    expect(m.wordsCorrect).toBe(4);
    expect(m.wcpm).toBe(8);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('the model fallback for letters is told the reading is Portuguese', async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: '{"matches":[true,false],"matched":1,"total":2,"accuracy":50}' } }] });
    await FluencyService.alignLettersWithMapping(['b', 'q'], 'hmm', 'pt-BR');
    const prompt = mockCreate.mock.calls[0][0].messages[0].content;
    expect(prompt).toMatch(/Brazilian Portuguese/);
    expect(prompt).toMatch(/"bê"/);
  });

  test('English letter matching is unchanged', () => {
    expect(matchAllLetters(['A', 'B'], 'ay bee', 'en').matches).toEqual([true, true]);
  });
});
