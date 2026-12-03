'use strict';
/**
 * Photo -> lesson plan where the confirmation form cannot be shown (Matrix has
 * no WhatsApp Flows; PIC_LP_FLOW_ID unset). It used to end on an English dead
 * end: "The confirmation form isn't available right now. The team has been
 * notified." Now the plan is made from what was read off the pages, in the
 * teacher's language; with no topic read, the teacher is asked for one.
 */
function load({ detected, flowId = '' }) {
  jest.resetModules();
  const sent = [];
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/utils/structured-logger', () => ({ logEvent: jest.fn() }));
  jest.doMock('../../bot/shared/utils/constants', () => ({ ...jest.requireActual('../../bot/shared/utils/constants'), PIC_LP_FLOW_ID: flowId }));
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({
    sendMessage: jest.fn(async (to, text) => { sent.push(text); return true; }),
    sendFlow: jest.fn(async () => false),
  }));
  jest.doMock('../../bot/shared/config/supabase', () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { grade: null, preferred_language: 'pt-BR' } }) }) }) }),
  }));
  jest.doMock('../../bot/shared/services/pic-to-lp/pic-lp-session.service', () => ({
    updateDetected: jest.fn(), attachFlowToken: jest.fn(), markStatus: jest.fn(),
  }));
  jest.doMock('../../bot/shared/services/pic-to-lp/metadata-extractor.service', () => ({ extract: jest.fn(async () => detected) }));
  const Queue = { createAndQueue: jest.fn(async () => 'req-1') };
  jest.doMock('../../bot/shared/services/lesson-plan-queue.service', () => Queue);
  const Menu = { _handleLessonPlanningChoice: jest.fn(async () => {}) };
  jest.doMock('../../bot/shared/services/menu.service', () => Menu);
  const handler = require('../../bot/shared/services/pic-to-lp/completion-handler.service');
  return { handler, sent, Queue, Menu };
}

const SESSION = { id: 'pic-1', user_id: 'u1', pages: [{}, {}], caption: '' };
const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('photo -> lesson plan without the confirmation form (pt-BR)', () => {
  // With a grade too, the pages go to the photo-plan pipeline instead
  // (tests/language/pic-lp-illustrated-pt-br.test.js).
  test('a topic read off the pages (no grade) becomes a text plan, announced in Portuguese', async () => {
    const t = load({ detected: { grade: null, subject: 'Matemática', topic: 'Frações', ocr_text: 'Frações equivalentes...' } });
    await t.handler.extractAndPromptForm({ session: SESSION, from: 'mtx:1', language: 'en', trigger: 'done_clicked' });
    expect(t.Queue.createAndQueue).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'u1', phoneNumber: 'mtx:1', language: 'pt-BR', contentType: 'lesson_plan', topic: expect.stringContaining('Frações'),
    }));
    const all = t.sent.join('\n');
    expect(all).toMatch(/Lendo as páginas/);
    expect(all).toMatch(/Estou preparando um plano de aula/);
    expect(all).not.toMatch(/Reading the pages|confirmation form|team has been notified/);
  });

  test('no topic read: the teacher is asked for one, as the menu does', async () => {
    const t = load({ detected: { grade: null, subject: null, topic: null, ocr_text: '' } });
    await t.handler.extractAndPromptForm({ session: SESSION, from: 'mtx:1', language: 'en', trigger: 'done_clicked' });
    expect(t.Queue.createAndQueue).not.toHaveBeenCalled();
    expect(t.Menu._handleLessonPlanningChoice).toHaveBeenCalledWith('u1', null, 'mtx:1', 'pt-BR');
  });
});
