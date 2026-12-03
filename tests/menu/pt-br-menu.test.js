/**
 * /menu in Brazilian Portuguese. The feature menu used to be fixed English in
 * every driver, and sendMenu() defaulted to 'en' when a caller passed no
 * language — so the menu, and every reply to a menu choice (the language is
 * stored with the menu state), came back in English for pt-BR teachers.
 */

const ORIGINAL = process.env.FORCED_LANGUAGE;
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.FORCED_LANGUAGE;
  else process.env.FORCED_LANGUAGE = ORIGINAL;
});

describe('feature menu copy', () => {
  const { featureMenuFor } = require('../../bot/shared/services/messaging/feature-menu-copy');

  it('has a Portuguese menu with WhatsApp-sized labels', () => {
    // Every entry switched on, so every label is measured (video and the portal
    // are offered only when their feature can run — see feature-menu-copy.js).
    const saved = { v: process.env.VIDEO_GENERATION_ENABLED, k: process.env.KIE_API_KEY, p: process.env.PORTAL_URL };
    Object.assign(process.env, { VIDEO_GENERATION_ENABLED: 'true', KIE_API_KEY: 'kie', PORTAL_URL: 'https://p.example.org' });
    const menu = featureMenuFor('pt-BR');
    for (const [k, v] of [['VIDEO_GENERATION_ENABLED', saved.v], ['KIE_API_KEY', saved.k], ['PORTAL_URL', saved.p]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    expect(menu.header).toMatch(/posso fazer/);
    expect(menu.options.map((o) => o.id)).toEqual(
      expect.arrayContaining(['menu_lesson_plan', 'menu_pic_lp', 'menu_coaching', 'menu_exam', 'menu_video', 'menu_portal', 'menu_other']));
    expect([...menu.button].length).toBeLessThanOrEqual(20);
    menu.options.forEach((o) => {
      expect([...o.title].length).toBeLessThanOrEqual(24);
      expect([...o.description].length).toBeLessThanOrEqual(72);
    });
  });

  it('offers reading on a pt-BR deployment (Portuguese reading assessment)', () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const reading = featureMenuFor('pt-BR').options.find((o) => o.id === 'menu_reading');
    expect(reading).toEqual(expect.objectContaining({ title: 'Avaliação de leitura' }));
  });

  it('returns null for languages without a pack, so drivers keep their English menu', () => {
    expect(featureMenuFor('en')).toBeNull();
    expect(featureMenuFor(undefined)).toBeNull();
  });
});

describe('list-menu payload (shared by the Matrix, Slack and Discord drivers)', () => {
  it('renders the Portuguese menu when asked in pt-BR and the English one otherwise', async () => {
    const { buildFeatureMenuPayload } = require('../../bot/shared/services/messaging/feature-menu-copy');
    const pt = buildFeatureMenuPayload('pt-BR', {
      header: "Here's what I can do!", button: 'View Features', sectionTitle: 'My Features', options: [{ id: 'menu_other', title: 'Ask Anything' }],
    });
    expect(pt.header).toMatch(/posso fazer/);
    expect(pt.action.sections[0].rows.find((r) => r.id === 'menu_other').title).toMatch(/Pergunte/);

    const en = buildFeatureMenuPayload('en', {
      header: "Here's what I can do!", button: 'View Features', sectionTitle: 'My Features', options: [{ id: 'menu_other', title: 'Ask Anything' }],
    });
    expect(en).toEqual({
      header: "Here's what I can do!",
      action: { button: 'View Features', sections: [{ title: 'My Features', rows: [{ id: 'menu_other', title: 'Ask Anything' }] }] },
    });
  });
});

describe('MenuService.sendMenu language', () => {
  function load(userLanguage) {
    jest.resetModules();
    jest.doMock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
    jest.doMock('../../bot/shared/services/llm-client', () => ({ getClient: jest.fn() }));
    jest.doMock('../../bot/shared/database/bot-helpers', () => ({ storeConversation: jest.fn() }));
    jest.doMock('../../bot/shared/services/lesson-planning.service', () => ({}));
    const set = jest.fn(async () => true);
    jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({ set, get: jest.fn(), delete: jest.fn() }));
    jest.doMock('../../bot/shared/utils/language-cache', () => ({ getUserLanguage: jest.fn(async () => userLanguage) }));
    const sendFeatureMenuCarousel = jest.fn(async () => true);
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendFeatureMenuCarousel, sendMessage: jest.fn() }));
    const MenuService = require('../../bot/shared/services/menu.service');
    MenuService._updateConversationState = jest.fn(async () => {});
    return { MenuService, set, sendFeatureMenuCarousel };
  }

  it('uses the teacher\'s language when the caller passes none', async () => {
    const { MenuService, set, sendFeatureMenuCarousel } = load('pt-BR');
    await MenuService.sendMenu('mtx:5500000000001', 'u1', 's1');
    expect(sendFeatureMenuCarousel).toHaveBeenCalledWith('mtx:5500000000001', 'pt-BR');
    expect(set).toHaveBeenCalledWith('user:u1:awaiting_menu_selection', expect.objectContaining({ language: 'pt-BR' }), expect.any(Number));
  });

  it('keeps an explicitly passed language', async () => {
    const { MenuService, sendFeatureMenuCarousel } = load('pt-BR');
    await MenuService.sendMenu('mtx:1', 'u1', 's1', 'en');
    expect(sendFeatureMenuCarousel).toHaveBeenCalledWith('mtx:1', 'en');
  });
});
