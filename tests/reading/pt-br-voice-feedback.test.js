'use strict';
/**
 * pt-BR voice feedback: the script is written in Brazilian Portuguese (pinned),
 * built on the CAEd-style profile (no benchmark range or "on track"), the
 * reading errors and the pronunciation notes, and spoken through the TTS
 * gateway with language 'pt-BR' — the code the coaching voice debrief uses, so
 * the same pt-BR voice speaks it.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const mockCreate = jest.fn(async () => ({ choices: [{ message: { content: 'Olá, Márcia! A leitura do João foi ótima.' } }] }));
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClient: () => ({ chat: { completions: { create: (...a) => mockCreate(...a) } } }),
}));
const mockSynthesize = jest.fn(async () => ({ audio: Buffer.from('mp3') }));
jest.mock('../../bot/shared/services/tts', () => ({ synthesize: (...a) => mockSynthesize(...a) }));
jest.mock('../../bot/shared/services/audio.service', () => ({ generateSpeechForLanguage: jest.fn() }));

const VoiceFeedbackService = require('../../bot/shared/services/reading/voice-feedback.service');

const ASSESSMENT = {
  id: 'a-1', language: 'pt-BR', student_identifier: 'João', grade_level: 4, passage_type: 'story',
  wcpm: 48.2, accuracy_percentage: 88, words_correct: 88, grade_benchmark_min: null, grade_benchmark_max: null, on_track: null,
  errors: [{ type: 'substitution', expected: 'três', actual: 'dois' }, { type: 'omission', word: 'de' }],
  pronunciation_data: { source: 'llm-text', strengths: ['Boa entonação'], improvements: ['Pausas nas vírgulas'] },
  comprehension_score: null,
};

const prompt = () => mockCreate.mock.calls[0][0].messages.map((m) => m.content).join('\n');

beforeEach(() => { mockCreate.mockClear(); mockSynthesize.mockClear(); });

describe('pt-BR voice feedback', () => {
  test('the script prompt is Portuguese, pinned, built on the CAEd profile', async () => {
    await VoiceFeedbackService.generateFeedbackScript(ASSESSMENT, 'Márcia', 'João', 'pt-BR');
    const p = prompt();
    expect(p).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(p).toMatch(/Leitor iniciante/);
    expect(p).toMatch(/referência CAEd, 2º ano/);
    expect(p).toMatch(/leu "dois" em vez de "três"/);
    expect(p).toMatch(/Boa entonação/);
    expect(p).not.toMatch(/benchmark|on track|null/i);
  });

  test('comprehension, when assessed, is in the script context', async () => {
    await VoiceFeedbackService.generateFeedbackScript({
      ...ASSESSMENT, comprehension_score: 60,
      comprehension_analysis: { correctAnswers: 3, totalQuestions: 5, benchmarkStatus: { label: 'No nível esperado' }, answers: [] },
    }, 'Márcia', 'João', 'pt-BR');
    expect(prompt()).toMatch(/Compreensão: 3\/5 \(60%\)/);
  });

  test('spoken in pt-BR through the TTS gateway (reading feedback site)', async () => {
    await VoiceFeedbackService.generateVoiceFeedback(ASSESSMENT, 'Márcia', 'pt-BR');
    expect(mockSynthesize).toHaveBeenCalledWith(expect.objectContaining({
      language: 'pt-BR', useCase: 'reading', site: 'feedback', format: 'mp3',
    }));
  });

  test('English still uses its own prompt', async () => {
    await VoiceFeedbackService.generateFeedbackScript({ ...ASSESSMENT, language: 'en', grade_benchmark_min: 50, grade_benchmark_max: 90, on_track: false }, 'Ann', 'Joe', 'en');
    expect(prompt()).toMatch(/You are Rumi, a warm reading coach/);
    expect(prompt()).not.toMatch(/pt-BR/);
  });
});
