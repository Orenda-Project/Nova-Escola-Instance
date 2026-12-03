'use strict';
/**
 * The pt-BR /menu lists every feature this deployment can actually run — and
 * only those: it offered "Vídeos com IA" with video switched off (the teacher
 * got "chega em breve"), and had no way into photo-to-plan, exam grading or
 * the portal. Each entry leads to that feature's own start.
 */
const { featureMenuFor } = require('../../bot/shared/services/messaging/feature-menu-copy');

const ENV = ['FORCED_LANGUAGE', 'VIDEO_GENERATION_ENABLED', 'KIE_API_KEY', 'PORTAL_URL', 'EXAM_CHECKER_ENABLED', 'OPENROUTER_API_KEY'];
const saved = {};
beforeEach(() => { for (const k of ENV) saved[k] = process.env[k]; process.env.FORCED_LANGUAGE = 'pt-BR'; process.env.OPENROUTER_API_KEY = 'k'; });
afterEach(() => { for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } jest.resetModules(); });

const ids = () => featureMenuFor('pt-BR').options.map((o) => o.id);

describe('pt-BR menu entries', () => {
  test('photo-to-plan and exam grading are offered; video and portal only when switched on', () => {
    delete process.env.VIDEO_GENERATION_ENABLED; delete process.env.KIE_API_KEY; delete process.env.PORTAL_URL;
    expect(ids()).toEqual(['menu_lesson_plan', 'menu_pic_lp', 'menu_coaching', 'menu_exam', 'menu_reading', 'menu_other']);
  });

  test('video appears with its switch and key; the portal with its URL', () => {
    process.env.VIDEO_GENERATION_ENABLED = 'true'; process.env.KIE_API_KEY = 'kie'; process.env.PORTAL_URL = 'https://portal.example.org';
    expect(ids()).toEqual(['menu_lesson_plan', 'menu_pic_lp', 'menu_coaching', 'menu_exam', 'menu_reading', 'menu_video', 'menu_portal', 'menu_other']);
  });

  test('exam grading leaves the menu when switched off', () => {
    process.env.EXAM_CHECKER_ENABLED = 'false';
    expect(ids()).not.toContain('menu_exam');
  });

  test('every entry has a Portuguese title and description', () => {
    process.env.VIDEO_GENERATION_ENABLED = 'true'; process.env.KIE_API_KEY = 'kie'; process.env.PORTAL_URL = 'https://p.example.org';
    for (const o of featureMenuFor('pt-BR').options) {
      expect(o.title).toMatch(/[a-zà-ú]/i);
      expect(o.description.length).toBeGreaterThan(5);
    }
  });
});

describe('where the new entries lead', () => {
  function load() {
    jest.resetModules();
    const sent = [];
    const store = new Map([['user:u1:awaiting_menu_selection', { sessionId: 's1', language: 'pt-BR' }]]);
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
    jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
      get: jest.fn(async (k) => store.get(k) || null), set: jest.fn(async () => true), delete: jest.fn(async (k) => store.delete(k)),
      redis: { setex: jest.fn(), get: jest.fn(async () => null), del: jest.fn() },
    }));
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn(async (to, t) => { sent.push(t); return true; }) }));
    jest.doMock('../../bot/shared/database/bot-helpers', () => ({ storeConversation: jest.fn() }));
    const handleExamText = jest.fn(async () => ({ handled: true }));
    jest.doMock('../../bot/shared/handlers/exam-checker.handler', () => ({ handleExamText }));
    const handlePortalCommand = jest.fn(async () => 'Seu portal: https://p.example.org');
    jest.doMock('../../bot/shared/handlers/portal-command.handler', () => ({ handlePortalCommand }));
    const MenuService = require('../../bot/shared/services/menu.service');
    return { MenuService, sent, handleExamText, handlePortalCommand };
  }
  const USER = { id: 'u1', preferred_language: 'pt-BR' };

  test('"Plano a partir de fotos" tells the teacher what to send, in Portuguese', async () => {
    const t = load();
    await t.MenuService.handleMenuButtonResponse(USER, 'mtx:1', 'menu_pic_lp', 'pt-BR');
    expect(t.sent[0]).toMatch(/foto/i);
    expect(t.sent[0]).toMatch(/página/i);
  });

  test('"Correção de provas" starts the exam checker as its command does', async () => {
    const t = load();
    await t.MenuService.handleMenuButtonResponse(USER, 'mtx:1', 'menu_exam', 'pt-BR');
    expect(t.handleExamText).toHaveBeenCalledWith(expect.objectContaining({ text: { body: '/checkexam' } }), 'mtx:1', USER);
  });

  test('"Meu portal" runs the portal command and sends its reply', async () => {
    const t = load();
    await t.MenuService.handleMenuButtonResponse(USER, 'mtx:1', 'menu_portal', 'pt-BR');
    expect(t.handlePortalCommand).toHaveBeenCalledWith(USER, 'mtx:1');
    expect(t.sent).toContain('Seu portal: https://p.example.org');
  });
});
