'use strict';
/**
 * whatsapp-bot.js passed `user.language || 'en'` to the menu, reading-test and
 * quiz callbacks — but the users column is `preferred_language`, so every one
 * of them answered in English. On a pt-BR deployment, picking "Planos de aula"
 * from the menu replied "What topic would you like a lesson plan…?".
 * languageForUser() is the one answer for "what language does this user get".
 */
const fs = require('fs');
const path = require('path');

function load({ cached = null } = {}) {
  jest.resetModules();
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
    get: jest.fn(async () => cached), set: jest.fn(async () => true), delete: jest.fn(async () => true),
  }));
  jest.doMock('../../bot/shared/config/supabase', () => ({
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { preferred_language: 'es' }, error: null }) }) }) }),
  }));
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  return require('../../bot/shared/utils/language-cache');
}

const savedForced = process.env.FORCED_LANGUAGE;
afterEach(() => {
  if (savedForced === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = savedForced;
  jest.resetModules();
});

describe('languageForUser', () => {
  test('a single-language deployment answers in that language, whatever the row says', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { languageForUser } = load();
    expect(await languageForUser({ id: 'u1', preferred_language: 'en' })).toBe('pt-BR');
    expect(await languageForUser(null)).toBe('pt-BR');
  });

  test("otherwise the user's own preferred_language, with no lookup", async () => {
    delete process.env.FORCED_LANGUAGE;
    const { languageForUser } = load({ cached: 'ar' });
    expect(await languageForUser({ id: 'u1', preferred_language: 'ur' })).toBe('ur');
  });

  test('a row without a language falls back to the stored preference', async () => {
    delete process.env.FORCED_LANGUAGE;
    const { languageForUser } = load();
    expect(await languageForUser({ id: 'u1' })).toBe('es');
  });

  test('no user at all: the default language', async () => {
    delete process.env.FORCED_LANGUAGE;
    const { languageForUser, DEFAULT_LANGUAGE } = load();
    expect(await languageForUser(null)).toBe(DEFAULT_LANGUAGE);
  });
});

describe('whatsapp-bot.js callbacks', () => {
  test('never read the non-existent user.language', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../bot/whatsapp-bot.js'), 'utf8');
    expect(src).not.toMatch(/user\.language\b/);
  });
});
