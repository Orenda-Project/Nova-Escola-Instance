'use strict';
/**
 * What a pt-BR teacher receives with the plan: the PDF is named in Portuguese
 * with its accents kept readable ("lesson_plan_Fraes_para_o_4_ano.pdf"
 * before), the caption doesn't promise "cinco etapas" for a nine-section
 * plan, a presentation is called a presentation, and the worker answers in
 * the deployment's language even when a job carries another one.
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('pdf-parse', () => jest.fn(async () => ({ text: 'OBJETIVOS' })), { virtual: true });
jest.mock('../../bot/shared/services/content.service', () => ({
  generateLessonPlan: jest.fn(async () => ({ gammaUrl: 'https://gamma.example.com/d/1', pdfUrl: 'https://cdn.example.com/lp.pdf' })),
  generatePresentation: jest.fn(async () => ({ gammaUrl: 'https://gamma.example.com/d/2', pdfUrl: 'https://cdn.example.com/p.pdf' })),
  downloadPDF: jest.fn(async (url, filename, dir) => {
    const p = require('path').join(dir, filename);
    require('fs').writeFileSync(p, Buffer.from('%PDF-1.4 fake'));
    return p;
  }),
}));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({ sendDocument: jest.fn(async () => true), sendMessage: jest.fn(async () => true) }));
jest.mock('../../bot/shared/services/lesson-plan-queue.service', () => ({
  getRequest: jest.fn(async () => null), markProcessing: jest.fn(), markCompleted: jest.fn(), markFailed: jest.fn(),
}));
jest.mock('../../bot/shared/services/feature-linker.service', () => ({ suggestNext: jest.fn() }));
jest.mock('../../bot/shared/services/feature-registration.service', () => ({ checkAndTriggerRegistration: jest.fn() }));
jest.mock('../../bot/shared/database/bot-helpers', () => ({ storeLessonPlan: jest.fn(async () => ({ id: 'lp-1' })) }));

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const ContentService = require('../../bot/shared/services/content.service');
const { lessonPlanFilename } = require('../../bot/shared/services/lesson-plan-filename');

const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; jest.clearAllMocks(); });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('lessonPlanFilename', () => {
  test('pt-BR: Portuguese prefix, accents folded instead of dropped', () => {
    expect(lessonPlanFilename('lesson_plan', 'Frações para o 4º ano', 'pt-BR')).toBe('plano_de_aula_Fracoes_para_o_4o_ano.pdf');
    expect(lessonPlanFilename('presentation', 'Reprodução das plantas', 'pt-BR')).toBe('apresentacao_Reproducao_das_plantas.pdf');
  });

  test('other languages keep the existing name', () => {
    expect(lessonPlanFilename('lesson_plan', 'Adding fractions', 'en')).toBe('lesson_plan_Adding_fractions.pdf');
  });
});

describe('the worker on a pt-BR deployment', () => {
  const Worker = require('../../bot/workers/lesson-plan-generation.worker');

  test('a job that says "en" still gets a Portuguese plan, file name and caption', async () => {
    await Worker.process({ requestId: 'r1', userId: 'u1', phoneNumber: 'matrix:@t:local', topic: 'Frações para o 4º ano', fullMessage: 'plano', language: 'en' });
    expect(ContentService.generateLessonPlan).toHaveBeenCalledWith('Frações para o 4º ano', 'plano', 'pt-BR');
    const [, , filename, caption] = WhatsAppService.sendDocument.mock.calls[0];
    expect(filename).toBe('plano_de_aula_Fracoes_para_o_4o_ano.pdf');
    expect(caption).toMatch(/Seu plano de aula está pronto/);
    expect(caption).not.toMatch(/cinco etapas/);
  });

  test('a presentation is announced as a presentation', async () => {
    await Worker.process({ requestId: 'r2', userId: 'u1', phoneNumber: 'matrix:@t:local', topic: 'Ciclo da água', fullMessage: 'slides', language: 'pt-BR', contentType: 'presentation' });
    const [, , filename, caption] = WhatsAppService.sendDocument.mock.calls[0];
    expect(filename).toBe('apresentacao_Ciclo_da_agua.pdf');
    expect(caption).toMatch(/Sua apresentação está pronta/);
  });
});
