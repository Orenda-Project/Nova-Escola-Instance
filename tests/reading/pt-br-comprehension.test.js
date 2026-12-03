'use strict';
/**
 * pt-BR comprehension: questions, answer scoring and teacher guidance in
 * Portuguese (pinned prompts, Brazilian context instead of the Pakistan
 * bilingual one), Portuguese benchmark labels, Portuguese word-level questions,
 * and a voice answer transcribed with a Portuguese hint. English unchanged.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const mockCreate = jest.fn();
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClient: () => ({ chat: { completions: { create: (...a) => mockCreate(...a) } } }),
}));
jest.mock('../../bot/shared/services/audio.service', () => ({ transcribe: jest.fn(async () => ({ text: 'um ipê', confidence: 0.9 })) }));
jest.mock('../../bot/shared/services/reading/vocabulary-image.service', () => {
  const actual = jest.requireActual('../../bot/shared/services/reading/vocabulary-image.service');
  return {
    selectTargetWord: actual.selectTargetWord,
    selectDistractors: actual.selectDistractors,
    createTextFallbackQuestion: actual.createTextFallbackQuestion,
    generateVocabularyGrid: jest.fn(async () => { throw new Error('no image model'); }),
  };
});

const ComprehensionService = require('../../bot/shared/services/reading/comprehension.service');
const AudioService = require('../../bot/shared/services/audio.service');
const VocabularyImageService = require('../../bot/shared/services/reading/vocabulary-image.service');

const reply = (obj) => ({ choices: [{ message: { content: typeof obj === 'string' ? obj : JSON.stringify(obj) } }] });
const promptOf = (i = 0) => mockCreate.mock.calls[i][0].messages.map((m) => m.content).join('\n');

beforeEach(() => mockCreate.mockReset());

describe('pt-BR comprehension', () => {
  test('questions are asked for in Portuguese, pinned to pt-BR', async () => {
    mockCreate.mockResolvedValue(reply({ questions: [{ id: 1, type: 'literal', question: 'O que a avó plantou?', expected_answer: 'Um ipê', acceptable_variations: [] }] }));
    const r = await ComprehensionService.generateQuestions('A avó plantou um ipê.', 'pt-BR', 2, 'story');
    expect(promptOf()).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(promptOf()).toMatch(/perguntas de compreensão/);
    expect(r.questions[0].question).toBe('O que a avó plantou?');
  });

  test('a typed answer is scored in a Brazilian context, explanation in Portuguese', async () => {
    mockCreate.mockResolvedValue(reply({ correct: true, confidence: 0.9, explanation: 'Resposta correta.' }));
    const r = await ComprehensionService.evaluateTextAnswer(
      { id: 1, type: 'literal', question: 'O que a avó plantou?', expected_answer: 'Um ipê', acceptable_variations: ['ipê'] }, 'um ipê', 'pt-BR',
    );
    const p = promptOf();
    expect(p).toMatch(/Brasil|brasileir/);
    expect(p).not.toMatch(/Pakistan|Urdu|Punjabi/);
    expect(p).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(r.correct).toBe(true);
  });

  test('a voice answer is transcribed with the Portuguese hint', async () => {
    mockCreate.mockResolvedValue(reply({ correct: true, confidence: 0.8, explanation: 'Certo.' }));
    await ComprehensionService.evaluateAnswer(
      { id: 1, type: 'literal', question: 'O que?', expected_answer: 'Um ipê', acceptable_variations: [] }, '/tmp/a.ogg', 'pt-BR',
    );
    expect(AudioService.transcribe).toHaveBeenCalledWith('/tmp/a.ogg', false, 'pt-BR');
  });

  test('benchmark labels are Portuguese for pt-BR and unchanged in English', () => {
    expect(ComprehensionService.calculateBenchmarkStatus(1, 2, 'pt-BR').label).toBe('Precisa de intervenção urgente');
    expect(ComprehensionService.calculateBenchmarkStatus(3, 2, 'pt-BR').label).toBe('No nível esperado');
    expect(ComprehensionService.calculateBenchmarkStatus(3, 2).label).toBe('At Benchmark');
  });

  test('guidance is written in Portuguese with Portuguese question types', async () => {
    mockCreate.mockResolvedValue(reply('Trabalhe inferências com perguntas abertas.'));
    const r = await ComprehensionService.analyzeComprehension(
      [{}, {}], [{ correct: true, questionType: 'literal', question: 'O que?', studentAnswer: 'ipê' },
        { correct: false, questionType: 'inferential', question: 'Por quê?', studentAnswer: 'não sei' }], 2, 'pt-BR',
    );
    expect(promptOf()).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(promptOf()).toMatch(/inferencial/);
    expect(r.benchmarkStatus.label).toMatch(/[ãáéíóú]|esperado|intervenção/);
  });

  test('word-level questions are Portuguese, including the text fallback', async () => {
    mockCreate.mockResolvedValue(reply({ categories: { gato: 'animals', pato: 'animals', casa: 'objects', bola: 'objects', sapo: 'animals' } }));
    const r = await ComprehensionService.generateWordLevelQuestions('gato\npato\ncasa\nbola\nsapo', 'pt-BR', 1);
    const [cat, receptive, productive] = r.questions;
    expect(cat.question).toMatch(/Quantas destas palavras são sobre animais\?/);
    expect(receptive.question).toMatch(/Qual destas opções/);
    expect(productive.question).toMatch(/^Use a palavra ".+" em uma frase sobre a escola\.$/);
    expect(VocabularyImageService.generateVocabularyGrid).toHaveBeenCalled();
  });

  test('English question prompts and word-level copy are unchanged', async () => {
    mockCreate.mockResolvedValue(reply({ questions: [] }));
    await ComprehensionService.generateQuestions('The kite flew.', 'en', 2, 'story');
    expect(promptOf()).toMatch(/^You are an EGRA-trained reading assessment specialist/);
    expect(VocabularyImageService.createTextFallbackQuestion('cat', ['dog', 'sun']).question).toMatch(/^Which of these is a "cat"\?/);
  });
});
