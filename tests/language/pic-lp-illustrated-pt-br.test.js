'use strict';
/**
 * Photo -> illustrated lesson plan (Kie.ai) for a pt-BR teacher. Before: the
 * Matrix path never reached it (no WhatsApp form, so the fallback made a plain
 * text plan); the image prompt had no Portuguese (English labels and content);
 * the wait/failure lines and the file name ("Grade4_Math_X_LessonPlan.pdf")
 * were English.
 */
const { buildPage1Prompt, buildPage2Prompt, structuralLabelsFor } = require('../../bot/shared/services/pic-to-lp/kieai-prompt-builder.service');
const { pickBackend } = require('../../bot/shared/services/pic-to-lp/kieai-client.service');
const { buildWaitMessage } = require('../../bot/shared/services/pic-to-lp/pic-lp-wait-message.service');
const { picLessonPlanFilename } = require('../../bot/shared/services/lesson-plan-filename');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

const FORM = { grade: 4, subject: 'Matemática', topic: 'Frações equivalentes', language: 'pt-BR', ocrText: 'Frações equivalentes representam a mesma parte do todo.' };

describe('the Kie.ai image prompt in Portuguese', () => {
  test.each([['page 1', buildPage1Prompt], ['page 2', buildPage2Prompt]])('%s asks for Brazilian Portuguese content and labels', (_n, build) => {
    // The layout prose the model reads stays English (as for Kiswahili/Arabic);
    // what matters is the language instruction and the text drawn on the page.
    const prompt = build(FORM);
    expect(prompt).toMatch(/MUST be written in NATURAL Brazilian Portuguese/);
    expect(prompt).toMatch(/"4º ano Matemática — Frações equivalentes/);
    expect(prompt).toMatch(/"4º ano · 35 min"/);
    expect(prompt).not.toMatch(/"Grade 4/);
  });

  test('section labels are Portuguese', () => {
    const L = structuralLabelsFor('pt-BR');
    expect(L.todaysGoal).toBe('Objetivo da aula');
    expect(L.exitTicket).toMatch(/saída/i);
    for (const v of Object.values(L)) expect(v).not.toMatch(/^(Today's Goal|Big Idea|I Do|We Do|You Do)$/);
  });

  test('Portuguese uses the Latin-script (faster, cheaper) backend', () => {
    expect(pickBackend('pt-BR').resolution).toBe('1K');
  });
});

describe('what the teacher reads', () => {
  test('the wait message is Portuguese', () => {
    const text = buildWaitMessage({ systemLanguage: 'pt-BR', contentLanguage: 'pt-BR' });
    expect(text).toMatch(/Estou preparando o seu plano de aula/);
    expect(looksEnglish(text)).toBe(false);
  });

  test('the file name is Portuguese, accents folded', () => {
    expect(picLessonPlanFilename(FORM, 'pt-BR')).toBe('Plano_de_aula_4o_ano_Matematica_Fracoes_equivalentes.pdf');
    expect(picLessonPlanFilename({ grade: 4, subject: 'Math', topic: 'Fractions' }, 'en')).toBe('Grade4_Math_Fractions_LessonPlan.pdf');
  });
});

describe('photos -> illustrated plan with no form (Matrix)', () => {
  function load({ detected }) {
    jest.resetModules();
    const sent = [];
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
    jest.doMock('../../bot/shared/utils/structured-logger', () => ({ logEvent: jest.fn() }));
    jest.doMock('../../bot/shared/utils/constants', () => ({ ...jest.requireActual('../../bot/shared/utils/constants'), PIC_LP_FLOW_ID: '' }));
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn(async (to, t) => { sent.push(t); return true; }), sendFlow: jest.fn(async () => false) }));
    jest.doMock('../../bot/shared/config/supabase', () => ({
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { grade: null, preferred_language: 'pt-BR' } }) }) }) }),
    }));
    jest.doMock('../../bot/shared/services/pic-to-lp/pic-lp-session.service', () => ({ updateDetected: jest.fn(), attachFlowToken: jest.fn() }));
    jest.doMock('../../bot/shared/services/pic-to-lp/metadata-extractor.service', () => ({ extract: jest.fn(async () => detected) }));
    const LpHandoff = { generateAndDeliver: jest.fn(async () => ({ success: true })) };
    jest.doMock('../../bot/shared/services/pic-to-lp/lp-handoff.service', () => LpHandoff);
    const Queue = { createAndQueue: jest.fn(async () => 'req-1') };
    jest.doMock('../../bot/shared/services/lesson-plan-queue.service', () => Queue);
    jest.doMock('../../bot/shared/services/menu.service', () => ({ _handleLessonPlanningChoice: jest.fn() }));
    return { handler: require('../../bot/shared/services/pic-to-lp/completion-handler.service'), LpHandoff, Queue, sent };
  }
  const SESSION = { id: 'pic-1', user_id: 'u1', pages: [{}, {}], caption: '' };
  const saved = process.env.FORCED_LANGUAGE;
  beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
  afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

  test('grade and topic read off the pages go to the real photo-plan pipeline', async () => {
    const t = load({ detected: { grade: 4, subject: 'Matemática', topic: 'Frações equivalentes' } });
    await t.handler.extractAndPromptForm({ session: SESSION, from: 'mtx:1', language: 'en', trigger: 'done_clicked' });
    expect(t.LpHandoff.generateAndDeliver).toHaveBeenCalledWith({
      session: SESSION, from: 'mtx:1',
      formData: { grade: 4, subject: 'Matemática', topic: 'Frações equivalentes', language: 'pt-BR', lesson_plan_format: 'concise' },
    });
    expect(t.Queue.createAndQueue).not.toHaveBeenCalled();
  });

  test('a topic but no grade still gets a plan (the text one)', async () => {
    const t = load({ detected: { grade: null, subject: null, topic: 'Frações' } });
    await t.handler.extractAndPromptForm({ session: SESSION, from: 'mtx:1', language: 'en', trigger: 'done_clicked' });
    expect(t.LpHandoff.generateAndDeliver).not.toHaveBeenCalled();
    expect(t.Queue.createAndQueue).toHaveBeenCalled();
  });
});
