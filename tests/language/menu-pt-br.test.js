'use strict';
/**
 * Picking from the menu on a pt-BR deployment: the reply is Portuguese even
 * when the caller hands over 'en'; the menu stays answerable as long as
 * Matrix keeps its numbered options (30 min — it expired after 5 and answered
 * in English); and the menu's own error lines are Portuguese.
 */
function load({ state } = {}) {
  jest.resetModules();
  const sent = [];
  const store = new Map();
  if (state) store.set('user:u1:awaiting_menu_selection', state);
  const redisService = {
    get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    set: jest.fn(async (k, v, ttl) => { store.set(k, v); store.set(`${k}:ttl`, ttl); return true; }),
    delete: jest.fn(async (k) => { store.delete(k); return true; }),
    redis: { setex: jest.fn(async () => 'OK'), get: jest.fn(async () => null), del: jest.fn(async () => 1) },
  };
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => redisService);
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({
    sendMessage: jest.fn(async (to, text) => { sent.push(text); return true; }),
    sendFeatureMenuCarousel: jest.fn(async () => true),
  }));
  jest.doMock('../../bot/shared/database/bot-helpers', () => ({ storeConversation: jest.fn() }));
  jest.doMock('../../bot/shared/config/supabase', () => ({
    from: () => ({ update: () => ({ eq: async () => ({ error: null }) }), select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) }),
  }));
  const MenuService = require('../../bot/shared/services/menu.service');
  return { MenuService, sent, store };
}

const USER = { id: 'u1', preferred_language: 'pt-BR' };
const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('menu on a pt-BR deployment', () => {
  test('"Planos de aula" asks for the topic in Portuguese even when handed "en"', async () => {
    const { MenuService, sent } = load({ state: { sessionId: 's1', language: 'en' } });
    await MenuService.handleMenuButtonResponse(USER, 'mtx:1', 'menu_lesson_plan', 'en');
    expect(sent[sent.length - 1]).toMatch(/Sobre qual tema/);
  });

  test('an expired menu says so in Portuguese', async () => {
    const { MenuService, sent } = load();
    await MenuService.handleMenuButtonResponse(USER, 'mtx:1', 'menu_lesson_plan', 'en');
    expect(sent[0]).toMatch(/Esse menu expirou/);
    expect(sent[0]).not.toMatch(/expired/);
  });

  test('the menu stays answerable as long as Matrix keeps its numbered options', async () => {
    const { MenuService, store } = load();
    await MenuService.sendMenu('mtx:1', 'u1', 's1', 'pt-BR');
    expect(store.get('user:u1:awaiting_menu_selection:ttl')).toBeGreaterThanOrEqual(1800);
  });

  test('an invalid numbered choice is answered in Portuguese', async () => {
    const { MenuService, sent } = load();
    await MenuService.handleMenuChoice('7', 'u1', 's1', 'mtx:1', 'text', 'en');
    expect(sent[0]).toMatch(/opção válida/);
  });
});
