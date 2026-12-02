'use strict';
/**
 * An uploaded lesson plan is read by a job queued at the same moment as the
 * analysis, so the analysis used to start before the plan was read and score
 * the lesson as if there were no plan (lessonPlanStatus 'pending', no excerpt,
 * no structured plan) — even though the teacher had just sent one. The
 * analysis now waits for a plan still being read (LP_FIDELITY_PLAN_WAIT_SECONDS,
 * default 90), whether or not lesson-plan fidelity is on.
 */
const { makeFakeDb } = require('./fidelity/_fake-db');

let mockDb;
const mockAnalyze = jest.fn(async () => ({
  analysis: { framework: 'oecd', scores: { overall_marks: 1 } },
  usage: { input_tokens: 1, output_tokens: 1, cached_tokens: 0, cost: 0 },
}));
jest.mock('../../bot/shared/config/supabase', () => new Proxy({}, { get: (_t, k) => mockDb[k] }));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn(async () => true), sendSticker: jest.fn(async () => true) }));
jest.mock('../../bot/shared/services/coaching/reflective-conversation.service', () => ({ conductReflectiveConversation: jest.fn(async () => {}) }));
jest.mock('../../bot/shared/services/coaching/report-generator.service', () => ({ fetchAndCompressPriorFeedback: jest.fn(async () => ({ exists: false })) }));
jest.mock('../../bot/shared/services/coaching/frameworks/framework-selector', () => ({
  selectFramework: jest.fn(async () => require('../../bot/shared/services/coaching/frameworks/framework-registry').getFramework('oecd')),
}));
jest.mock('../../bot/shared/services/gpt5-mini.service', () => ({
  analyzePedagogy: (...a) => mockAnalyze(...a),
  extractReflectiveCorpus: jest.fn(async () => null),
}));

const AnalysisProcessorService = require('../../bot/shared/services/coaching/analysis-processor.service');

const EXCERPT = 'Plano de aula: frações para o 4º ano';
const STRUCTURED = { subject: 'Matemática', topic: 'Frações', objectives: ['identificar frações'] };

function seed(over = {}) {
  mockDb = makeFakeDb({
    coaching_sessions: [{
      id: 's1', user_id: 'u1', status: 'analysis_started', transcript_text: 'Professor: bom dia', transcript_language: 'pt',
      audio_duration_seconds: 90, lesson_plan_text: null, lesson_plan_excerpt: null, lesson_plan_structured: null,
      users: { phone_number: 'mtx:1', first_name: 'Musha', last_name: 'T', preferred_language: 'pt-BR' },
      ...over,
    }],
  });
  return mockDb.tables.coaching_sessions[0];
}

const saved = { wait: process.env.LP_FIDELITY_PLAN_WAIT_SECONDS, fid: process.env.LP_FIDELITY_ENABLED };
beforeEach(() => { mockAnalyze.mockClear(); delete process.env.LP_FIDELITY_ENABLED; });
afterEach(() => {
  if (saved.wait === undefined) delete process.env.LP_FIDELITY_PLAN_WAIT_SECONDS; else process.env.LP_FIDELITY_PLAN_WAIT_SECONDS = saved.wait;
  if (saved.fid !== undefined) process.env.LP_FIDELITY_ENABLED = saved.fid;
});

describe('analysis job · waits for an uploaded lesson plan still being read', () => {
  test('scores with the plan once its reading finishes', async () => {
    // A 1s budget: the helper sleeps min(poll, remaining) and re-reads the row once the plan is in.
    process.env.LP_FIDELITY_PLAN_WAIT_SECONDS = '1';
    const row = seed({ has_lesson_plan: true, lesson_plan_extraction_status: 'pending' });
    setTimeout(() => Object.assign(row, {
      lesson_plan_extraction_status: 'completed', lesson_plan_excerpt: EXCERPT, lesson_plan_structured: STRUCTURED,
    }), 30);

    await AnalysisProcessorService.processAnalysis('s1', { from: 'mtx:1' });

    const [, metadata, structured] = mockAnalyze.mock.calls[0];
    expect(metadata.lessonPlanStatus).toBe('completed');
    expect(metadata.lessonPlanExcerpt).toBe(EXCERPT);
    expect(metadata.lessonPlanTopic).toBe('Frações');
    expect(structured).toEqual(STRUCTURED);
  });

  test('gives up after the wait and scores without the plan', async () => {
    process.env.LP_FIDELITY_PLAN_WAIT_SECONDS = '0.05';
    seed({ has_lesson_plan: true, lesson_plan_extraction_status: 'pending' });

    await AnalysisProcessorService.processAnalysis('s1', { from: 'mtx:1' });

    const [, metadata, structured] = mockAnalyze.mock.calls[0];
    expect(metadata.lessonPlanExcerpt).toBeNull();
    expect(structured).toBeNull();
  });

  test('no plan being read → no wait', async () => {
    process.env.LP_FIDELITY_PLAN_WAIT_SECONDS = '8';
    seed({ has_lesson_plan: false, lesson_plan_extraction_status: null });
    const t0 = Date.now();

    await AnalysisProcessorService.processAnalysis('s1', { from: 'mtx:1' });

    // The job's own 1s pause before the reflective questions; a wait would take the full 8s.
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(mockAnalyze).toHaveBeenCalledTimes(1);
  }, 15000);
});
