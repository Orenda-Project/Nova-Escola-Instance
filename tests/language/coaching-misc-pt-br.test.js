'use strict';
/**
 * Two smaller coaching lines that were English for a pt-BR teacher: the
 * "couldn't read your lesson-plan file" notice and the quiz offer after the
 * report (with its buttons).
 */
const { getCoachingMessage } = require('../../bot/shared/config/coaching-messages');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

test('unreadable lesson-plan file: Portuguese, and no "Teacher" placeholder', () => {
  const pt = getCoachingMessage('lessonPlan_unreadable', 'pt-BR');
  expect(pt).toMatch(/recebi o seu plano de aula, mas não consegui abrir o arquivo/);
  expect(looksEnglish(pt)).toBe(false);
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../bot/workers/lesson-plan-extraction.worker.js'), 'utf8');
  expect(src).not.toMatch(/I got your lesson plan but couldn/);
});

test('quiz offer after the report: Portuguese body and buttons', async () => {
  jest.resetModules();
  process.env.FORCED_LANGUAGE = 'pt-BR';
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn(), logError: jest.fn() }));
  const sendInteractiveButtons = jest.fn(async () => true);
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendInteractiveButtons, sendMessage: jest.fn() }));
  const chain = { data: [{ id: 's1' }], error: null };
  const query = new Proxy({}, { get: (_, k) => (k === 'then' ? (res) => res(chain) : () => query) });
  jest.doMock('../../bot/shared/config/supabase', () => ({ from: () => query }));
  const ReportGenerator = require('../../bot/shared/services/coaching/report-generator.service');
  await ReportGenerator.offerQuizAfterReport({ id: 'u1' }, 'mtx:1', 'lp1', 'Frações', 'en');
  delete process.env.FORCED_LANGUAGE;
  const { body, buttons } = sendInteractiveButtons.mock.calls[0][1];
  expect(body).toBe('Quer enviar um quiz sobre "Frações" para a sua turma? 📝');
  expect(buttons.map((b) => b.title)).toEqual(['Sim, enviar quiz ✓', 'Agora não']);
});
