'use strict';
/**
 * The pt-BR verdict and delivery in analysis.service: no English/Urdu
 * benchmark lookup (the CAEd-style profile is the verdict), a Portuguese
 * diagnostic summary that names the profile, Portuguese comprehension labels,
 * answers kept in Portuguese, the Portuguese report file name, and fixed
 * Portuguese results and comprehension copy. The combined (fluency +
 * comprehension) report also works without object storage.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

let TEMP;
let llmCalls;
let AnalysisService;
let WhatsAppService;
let BenchmarkService;
let ReportService;
let rows;

const allText = (req) => req.messages.map((m) => m.content).join('\n');

function fakeSupabase() {
  const builder = (table) => {
    const b = {
      select: () => b, eq: () => b, order: () => b, limit: () => b,
      single: async () => ({ data: rows[table], error: null }),
      maybeSingle: async () => ({ data: rows[table], error: null }),
      update: () => ({ eq: async () => ({ error: null }) }),
    };
    return b;
  };
  return { from: (table) => builder(table), rpc: jest.fn() };
}

function load({ r2 = false } = {}) {
  jest.resetModules();
  TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rumi-analysis-'));
  llmCalls = [];
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/utils/constants', () => ({ ...jest.requireActual('../../bot/shared/utils/constants'), TEMP_DIR: TEMP }));
  jest.doMock('../../bot/shared/services/llm-client', () => ({
    getClient: () => ({ chat: { completions: { create: async (req) => { llmCalls.push(req); return { choices: [{ message: { content: 'Resumo em português.' } }] }; } } } }),
  }));
  jest.doMock('../../bot/shared/config/supabase', () => fakeSupabase());
  jest.doMock('../../bot/shared/storage/r2', () => ({ isR2Configured: () => r2 }));
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({
    sendMessage: jest.fn().mockResolvedValue(true),
    sendDocumentFromUrl: jest.fn().mockResolvedValue(true),
    sendAudioFromUrl: jest.fn().mockResolvedValue(true),
    sendImageWithButtons: jest.fn().mockResolvedValue(true),
  }));
  jest.doMock('../../bot/shared/services/feature-linker.service', () => ({ suggestNext: jest.fn() }));
  jest.doMock('../../bot/shared/services/feature-registration.service', () => ({ checkAndTriggerRegistration: jest.fn() }));
  jest.doMock('../../bot/shared/services/reading/report.service', () => ({
    generateReadingAssessmentReport: jest.fn(async () => Buffer.from('%PDF-fake')),
  }));
  jest.doMock('../../bot/shared/services/redis-comprehension.service', () => ({ startFlow: jest.fn() }));
  jest.doMock('../../bot/shared/services/reading/comprehension.service', () => ({
    generateQuestions: jest.fn(async () => ({ questions: [{ id: 1, type: 'literal', question: 'O que a avó plantou?' }, { id: 2, type: 'literal', question: 'Onde?' }] })),
  }));
  AnalysisService = require('../../bot/shared/services/reading/analysis.service');
  WhatsAppService = require('../../bot/shared/services/whatsapp.service');
  BenchmarkService = require('../../bot/shared/services/reading/benchmark.service');
  ReportService = require('../../bot/shared/services/reading/report.service');
  jest.spyOn(AnalysisService, 'generateVoiceFeedback').mockResolvedValue(null);
}

const PT_ASSESSMENT = {
  id: 'a-1', user_id: 'u-1', student_identifier: 'João Conceição', language: 'pt-BR', grade_level: 4,
  passage_type: 'story', passage_text: 'A avó plantou um ipê.', wcpm: 70, accuracy_percentage: 95,
  words_correct: 95, total_words_in_passage: 100, time_elapsed_seconds: 81, errors: [],
  pronunciation_data: { source: 'llm-text', strengths: ['Boa entonação'], improvements: ['Ritmo nas vírgulas'] },
  diagnostic_summary: 'João lê bem.', created_at: '2026-12-03T12:00:00Z',
  comprehension_score: null, comprehension_answers: null,
};

beforeEach(() => {
  rows = { users: { first_name: 'Márcia', last_name: 'Lopes' }, reading_assessments: { ...PT_ASSESSMENT } };
});
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(TEMP, { recursive: true, force: true });
});

describe('verdict', () => {
  test('pt-BR skips the English/Urdu benchmark entirely', async () => {
    load();
    const spy = jest.spyOn(BenchmarkService, 'getBenchmarkStatus');
    const r = await AnalysisService.compareToBenchmarks(70, 4, 'pt-BR', true, 'story');
    expect(r).toEqual({ benchmarkMin: null, benchmarkMax: null, onTrack: null, percentileRank: null });
    expect(spy).not.toHaveBeenCalled();
  });

  test('English still uses the benchmark service', async () => {
    load();
    const spy = jest.spyOn(BenchmarkService, 'getBenchmarkStatus');
    await AnalysisService.compareToBenchmarks(70, 2, 'en', false, 'story');
    expect(spy).toHaveBeenCalled();
  });

  test('the diagnostic summary is pinned to pt-BR and names the CAEd profile, not a benchmark', async () => {
    load();
    await AnalysisService.generateDiagnosticSummary(
      PT_ASSESSMENT,
      { wcpm: 70, wordAccuracy: 95, wordsCorrect: 95, timeElapsed: 81 },
      { pronunciationData: PT_ASSESSMENT.pronunciation_data },
      { benchmarkMin: null, benchmarkMax: null },
      'pt-BR',
    );
    const prompt = allText(llmCalls[0]);
    expect(prompt).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(prompt).toMatch(/Leitor fluente/);
    expect(prompt).toMatch(/referência CAEd, 2º ano/);
    expect(prompt).toMatch(/Boa entonação/);
    expect(prompt).not.toMatch(/Benchmark|Percentile|On Track/i);
  });
});

describe('report', () => {
  test('pt-BR comprehension labels, answers kept in Portuguese, CAEd profile, Portuguese file name', async () => {
    load();
    const assessment = {
      ...PT_ASSESSMENT,
      comprehension_score: 80,
      comprehension_answers: [
        { correct: true, studentAnswer: 'Um ipê', questionType: 'literal' },
        { correct: false, studentAnswer: 'Na escola', questionType: 'inferential' },
      ],
    };
    const url = await AnalysisService.generateReport(assessment, 'pt-BR');
    const data = ReportService.generateReadingAssessmentReport.mock.calls[0][0];
    expect(data.caedProfile.id).toBe('leitor_fluente');
    expect(data.comprehension.benchmarkStatus.label).toBe('Compreensão excelente');
    expect(data.comprehension.answers[0].studentAnswer).toBe('Um ipê');
    // Only the summary enhancement reached the model — nothing was translated to English.
    expect(llmCalls).toHaveLength(1);
    expect(allText(llmCalls[0])).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(path.basename(url)).toMatch(/^Avaliacao_de_leitura_Fluencia_e_compreensao_Joao_Conceicao_\d{8}\.pdf$/);
    expect(url.startsWith('file://')).toBe(true);
  });

  test('pt-BR results message is fixed Portuguese copy with the profile, and the PDF has a Portuguese name', async () => {
    load();
    await AnalysisService.sendResults(PT_ASSESSMENT, 'file:///tmp/r.pdf', 'mtx:1', 'pt-BR');
    expect(llmCalls).toHaveLength(0);
    const [, text] = WhatsAppService.sendMessage.mock.calls[0];
    expect(text).toMatch(/Olá, Márcia!/);
    expect(text).toMatch(/70 palavras corretas por minuto e 95% de precisão/);
    expect(text).toMatch(/Leitor fluente/);
    const [, , name] = WhatsAppService.sendDocumentFromUrl.mock.calls[0];
    expect(name).toMatch(/^Avaliacao_de_leitura_Fluencia_Joao_Conceicao_\d{8}\.pdf$/);
  });

  test('the combined report is kept on local disk when there is no object storage', async () => {
    load({ r2: false });
    rows.reading_assessments = { ...PT_ASSESSMENT, comprehension_score: 50, comprehension_answers: [{ correct: false, studentAnswer: 'Não sei' }] };
    await AnalysisService.generateCombinedReport('a-1', 'u-1', 'mtx:1', 'pt-BR');
    const [, url] = WhatsAppService.sendDocumentFromUrl.mock.calls[0];
    expect(url.startsWith('file://')).toBe(true);
    expect(ReportService.generateReadingAssessmentReport.mock.calls[0][0].comprehension.benchmarkStatus.label).toBe('Precisa de apoio');
  });

  test('English comprehension labels are unchanged', async () => {
    load();
    expect(AnalysisService._comprehensionStatus(85, 'en')).toEqual({
      label: 'Excellent Comprehension', color: '#10B981', description: 'Student demonstrates strong understanding of the passage',
    });
    expect(AnalysisService._comprehensionStatus(65, 'ur').label).toBe('Good Comprehension');
    expect(AnalysisService._comprehensionStatus(10, 'en').label).toBe('Needs Support');
  });
});

describe('comprehension start', () => {
  test('pt-BR intro and question label are fixed Portuguese copy', async () => {
    load();
    await AnalysisService.startComprehensionFlow(PT_ASSESSMENT, 'mtx:1', 'pt-BR');
    expect(llmCalls).toHaveLength(0);
    const texts = WhatsAppService.sendMessage.mock.calls.map((c) => c[1]);
    expect(texts[0]).toMatch(/vou fazer 2 perguntas/);
    expect(texts[1]).toBe('Pergunta 1/2: O que a avó plantou?');
  });

  test('the English question label is unchanged', async () => {
    load();
    await AnalysisService._sendComprehensionQuestion('p', { question: 'Who?' }, 1, 5);
    expect(WhatsAppService.sendMessage).toHaveBeenCalledWith('p', 'Question 1/5: Who?');
  });
});
