/**
 * FORCED_LANGUAGE — one language for a whole deployment (regression contract).
 *
 * A single-language deployment (e.g. Nova Escola: pt-BR for everything) sets
 * FORCED_LANGUAGE. Then every teacher is pt-BR no matter what they type or say:
 *   - the switch is read from the env at call time and validated against the
 *     canonical registry (unknown codes are ignored, never half-applied);
 *   - users are created pt-BR + locked, and an existing row that drifted is
 *     healed, because ~100 call sites read users.preferred_language directly;
 *   - getUserLanguage / setUserLanguage cannot return or store anything else;
 *   - text detection, voice confirmation, explicit "switch to X" commands and
 *     lesson-plan "in urdu" triggers all resolve to the forced language;
 *   - Soniox is told to expect only that language.
 * With FORCED_LANGUAGE unset, behaviour is unchanged (asserted alongside).
 */

const mockState = { existing: null, ops: [], redis: new Map() };

jest.mock('../../bot/shared/config/supabase', () => {
  const builder = (table) => {
    const st = { table, op: 'select', payload: null };
    const b = {
      select: () => b,
      insert: (p) => { st.op = 'insert'; st.payload = p; return b; },
      update: (p) => { st.op = 'update'; st.payload = p; mockState.ops.push({ ...st }); return b; },
      eq: () => b,
      limit: () => Promise.resolve({ data: [], error: null }),
      single: () => {
        if (st.op === 'insert') {
          mockState.ops.push({ ...st });
          return Promise.resolve({ data: { id: 'new-user', ...st.payload }, error: null });
        }
        return Promise.resolve(mockState.existing
          ? { data: mockState.existing, error: null }
          : { data: null, error: { code: 'PGRST116', message: 'not found' } });
      },
      then: (res, rej) => Promise.resolve({ data: null, error: null }).then(res, rej),
    };
    return b;
  };
  return { from: (table) => builder(table) };
});

jest.mock('../../bot/shared/services/cache/railway-redis.service', () => ({
  get: jest.fn(async (k) => mockState.redis.get(k) || null),
  set: jest.fn(async (k, v) => { mockState.redis.set(k, v); return true; }),
  del: jest.fn(async (k) => { mockState.redis.delete(k); return true; }),
}));

const ORIGINAL = process.env.FORCED_LANGUAGE;

beforeEach(() => {
  mockState.existing = null;
  mockState.ops = [];
  mockState.redis = new Map();
  delete process.env.FORCED_LANGUAGE;
});

afterAll(() => {
  if (ORIGINAL === undefined) delete process.env.FORCED_LANGUAGE;
  else process.env.FORCED_LANGUAGE = ORIGINAL;
});

describe('FORCED_LANGUAGE', () => {
  describe('getForcedLanguage (supported-languages)', () => {
    const SL = require('../../bot/shared/config/supported-languages');

    it('is null when unset or blank', () => {
      expect(SL.getForcedLanguage()).toBeNull();
      process.env.FORCED_LANGUAGE = '   ';
      expect(SL.getForcedLanguage()).toBeNull();
    });

    it('returns the canonical code, case-insensitively', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(SL.getForcedLanguage()).toBe('pt-BR');
      process.env.FORCED_LANGUAGE = ' pt-br ';
      expect(SL.getForcedLanguage()).toBe('pt-BR');
    });

    it('ignores a code that is not in the registry', () => {
      process.env.FORCED_LANGUAGE = 'xx-YY';
      expect(SL.getForcedLanguage()).toBeNull();
    });

    it('accepts an explicit env object (pure, testable)', () => {
      expect(SL.getForcedLanguage({ FORCED_LANGUAGE: 'fr' })).toBe('fr');
      expect(SL.getForcedLanguage({})).toBeNull();
    });

    it('forcedLanguageNotice explains the fixed language in that language', () => {
      expect(SL.forcedLanguageNotice('pt-BR')).toMatch(/português/i);
      // a forced language with no translated notice falls back to English + its label
      expect(SL.forcedLanguageNotice('fr')).toMatch(/Français/);
    });

    it('forcedUserFields: pt-BR + locked when forced, nothing otherwise', () => {
      expect(SL.forcedUserFields()).toEqual({});
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(SL.forcedUserFields()).toEqual({ preferred_language: 'pt-BR', language_locked: true });
    });
  });

  describe('user creation and healing (bot-helpers)', () => {
    const { getOrCreateUser } = require('../../bot/shared/database/bot-helpers');

    it('creates a new user, then sets pt-BR + locked in a separate best-effort write', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      const user = await getOrCreateUser('5511999990000');
      // the critical insert is unchanged (an old CHECK constraint must not block user creation)
      const insert = mockState.ops.find((o) => o.op === 'insert' && o.table === 'users');
      expect(insert.payload.preferred_language).toBeUndefined();
      const heal = mockState.ops.find((o) => o.op === 'update' && o.payload.preferred_language);
      expect(heal.payload).toMatchObject({ preferred_language: 'pt-BR', language_locked: true });
      expect(user).toMatchObject({ preferred_language: 'pt-BR', language_locked: true });
    });

    it('does not set a language on new users when not forced', async () => {
      await getOrCreateUser('5511999990001');
      const insert = mockState.ops.find((o) => o.op === 'insert' && o.table === 'users');
      expect(insert.payload.preferred_language).toBeUndefined();
      expect(insert.payload.language_locked).toBeUndefined();
    });

    it('heals an existing user whose row is not the forced language', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      mockState.existing = { id: 'u1', phone_number: '5511', preferred_language: 'en', language_locked: false };
      const user = await getOrCreateUser('5511');
      expect(user).toMatchObject({ id: 'u1', preferred_language: 'pt-BR', language_locked: true });
      const heal = mockState.ops.find((o) => o.op === 'update' && o.payload.preferred_language);
      expect(heal.payload).toMatchObject({ preferred_language: 'pt-BR', language_locked: true });
      // immutability: the fetched row object is not mutated into the healed one
      expect(mockState.existing.preferred_language).toBe('en');
    });

    it('does not write when the existing user already matches', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      mockState.existing = { id: 'u2', preferred_language: 'pt-BR', language_locked: true };
      await getOrCreateUser('5512');
      expect(mockState.ops.find((o) => o.op === 'update' && o.payload.preferred_language)).toBeUndefined();
    });
  });

  describe('language cache', () => {
    const cache = require('../../bot/shared/utils/language-cache');

    it('getUserLanguage returns the forced language without reading the row', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      mockState.redis.set('user:language:u1', 'en');
      await expect(cache.getUserLanguage('u1')).resolves.toBe('pt-BR');
      await expect(cache.getUserLanguage(null)).resolves.toBe('pt-BR');
    });

    it('setUserLanguage stores the forced language whatever was asked', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      await cache.setUserLanguage('u1', 'en', false);
      const write = mockState.ops.find((o) => o.op === 'update' && o.table === 'users');
      expect(write.payload).toMatchObject({ preferred_language: 'pt-BR', language_locked: true });
    });
  });

  describe('text detection, overrides and LP triggers', () => {
    const D = require('../../bot/shared/services/language-detector.service');
    const { detectLanguageOverride } = require('../../bot/shared/utils/language-detector');
    const { detectRequestedLanguage } = require('../../bot/shared/utils/language-detection');

    it('detectLanguage returns the forced language for any text', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(D.detectLanguage('please make me a lesson plan')).toBe('pt-BR');
      expect(D.detectLanguage('¿cómo estás? él está aquí')).toBe('pt-BR');
      expect(D.detectLanguage('')).toBe('pt-BR');
    });

    it('detectLanguage is unchanged when not forced', () => {
      expect(D.detectLanguage('please make me a lesson plan')).toBe('en');
    });

    it('getConfirmedLanguage returns the forced language for any Soniox code', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      await expect(D.getConfirmedLanguage('hello there', 'en')).resolves.toBe('pt-BR');
      await expect(D.getConfirmedLanguage('olá', null)).resolves.toBe('pt-BR');
    });

    it('explicit switch commands are ignored when forced', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(detectLanguageOverride('switch to english')).toBeNull();
      expect(detectLanguageOverride('parle en français')).toBeNull();
    });

    it('explicit switch commands still work when not forced', () => {
      expect(detectLanguageOverride('parle en français')).toBe('fr');
    });

    it('lesson-plan language triggers resolve to the forced language', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(detectRequestedLanguage('make a lesson plan in urdu')).toBe('pt-BR');
      expect(detectRequestedLanguage('plano de aula de frações')).toBe('pt-BR');
      expect(detectRequestedLanguage(undefined)).toBe('pt-BR');
    });

    it('lesson-plan triggers are unchanged when not forced', () => {
      expect(detectRequestedLanguage('make a lesson plan in urdu')).toBe('ur');
      expect(detectRequestedLanguage('make a lesson plan')).toBe('en');
    });
  });

  describe('keyword detector (feature offers)', () => {
    const K = require('../../bot/shared/services/feature-keyword-detector.service');

    it('never scores reading when forced to a language without a reading path', () => {
      process.env.FORCED_LANGUAGE = 'fr';
      expect(K.calculateFeatureScores('can you do a reading test for my class').reading).toBe(0);
    });

    it('scores reading on a pt-BR deployment (Portuguese reading assessment)', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(K.calculateFeatureScores('can you do a reading test for my class').reading).toBeGreaterThan(0);
    });

    it('still scores reading when not forced', () => {
      expect(K.calculateFeatureScores('can you do a reading test for my class').reading).toBeGreaterThan(0);
    });
  });

  describe('quiz languages', () => {
    const Q = require('../../bot/shared/config/quiz-languages');

    it('is only the forced language when forced, and never asks', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      process.env.QUIZ_LANGUAGES = 'en,ur';
      expect(Q.quizLanguages()).toEqual(['pt-BR']);
      expect(Q.asksLanguage()).toBe(false);
      delete process.env.QUIZ_LANGUAGES;
    });

    it('follows QUIZ_LANGUAGES when not forced', () => {
      process.env.QUIZ_LANGUAGES = 'en,ur';
      expect(Q.quizLanguages()).toEqual(['en', 'ur']);
      delete process.env.QUIZ_LANGUAGES;
    });
  });

  describe('photo lesson-plan language choice (pic-to-lp flow options)', () => {
    const FlowOptions = require('../../bot/shared/services/pic-to-lp/flow-options');

    it('offers only the forced language when forced', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(FlowOptions.buildLanguages()).toEqual([{ id: 'pt-BR', title: 'Português (Brasil)' }]);
    });

    it('keeps the full list when not forced', () => {
      expect(FlowOptions.buildLanguages().map((l) => l.id)).toEqual(['en', 'ur', 'sd', 'sw', 'ar']);
    });
  });

  describe('speech-to-text hints (audio.service)', () => {
    const AudioService = require('../../bot/shared/services/audio.service');

    it('hints only the forced language (region-stripped) when forced', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(AudioService.languageHintsFor(null)).toEqual(['pt']);
      // an explicit language still wins (e.g. a reading assessment)
      expect(AudioService.languageHintsFor('en')).toEqual(['en']);
    });

    it('gives the transcriber a Brazilian classroom context under pt-BR', () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      const ctx = AudioService.classroomAudioContext(null);
      expect(ctx.text).toMatch(/Brazil/);
      expect(ctx.text).not.toMatch(/Pakistan/);
      expect(ctx.terms).toContain('sala de aula');
      expect(ctx.whisperLanguage).toBe('pt');
    });

    it('keeps the existing classroom context when not forced', () => {
      const ctx = AudioService.classroomAudioContext(null);
      expect(ctx.text).toMatch(/Pakistan/);
      expect(ctx.whisperLanguage).toBeUndefined();
    });

    it('uses the multi-language auto-detect hints when not forced', () => {
      expect(AudioService.languageHintsFor(null)).toEqual(AudioService.SONIOX_AUTODETECT_HINTS);
      expect(AudioService.languageHintsFor('pa-PK')).toEqual(['pa']);
    });
  });
});
