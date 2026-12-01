/**
 * Brazilian Portuguese ('pt-BR') in the fixed-text catalogues.
 *
 * A pt-BR deployment (FORCED_LANGUAGE=pt-BR) must never fall back to English
 * in these catalogues: every key carries real Portuguese copy, the copy keeps
 * the English placeholders and command words, and interactive labels respect
 * WhatsApp's length caps (buttons <= 20, list rows <= 24, row descriptions
 * <= 72 code points).
 *
 * config/system-messages.js is deliberately NOT imported here: it is on the
 * orphan-module allowlist and a test import would mark it reachable.
 */

const BUTTON_MAX = 20;
const ROW_TITLE_MAX = 24;
const ROW_DESC_MAX = 72;

const len = (s) => [...String(s)].length;
const placeholders = (s) => (String(s).match(/\{\{\w+\}\}|\$\{[^}]+\}|%s/g) || []).sort();

describe('coaching-messages — pt-BR', () => {
  const { COACHING_MESSAGES, SUPPORTED_LANGUAGES, TODO, getCoachingMessage } = require('../../bot/shared/config/coaching-messages');

  it('lists pt-BR as a supported language', () => {
    expect(SUPPORTED_LANGUAGES).toContain('pt-BR');
  });

  it('translates every message (no sentinel, not the English copy) and keeps its placeholders', () => {
    for (const [key, entry] of Object.entries(COACHING_MESSAGES)) {
      const pt = entry['pt-BR'];
      expect({ key, pt }).toEqual({ key, pt: expect.any(String) });
      expect({ key, isTodo: pt === TODO }).toEqual({ key, isTodo: false });
      expect({ key, sameAsEnglish: pt === entry.en }).toEqual({ key, sameAsEnglish: false });
      expect({ key, placeholders: placeholders(pt) }).toEqual({ key, placeholders: placeholders(entry.en) });
    }
  });

  it('getCoachingMessage returns the Portuguese copy, other languages still fall back to English', () => {
    expect(getCoachingMessage('reportReady', 'pt-BR')).toBe('✅ Seu Relatório de Observação de Aula está pronto! 📄');
    expect(getCoachingMessage('reportReady', 'sw')).toBe(COACHING_MESSAGES.reportReady.en);
  });
});

describe('testpaper-strings — pt-BR', () => {
  const { STRINGS, t } = require('../../bot/shared/services/testpaper/testpaper-strings');
  const pt = STRINGS['pt-BR'];
  const SAMPLE = {
    grade: 4, subject: 'Matemática', chapters: 3, curriculum: 'BNCC', count: 12, list: '1. Frações',
    example: 'math 4', by: 'grade', label: 'Matemática', book: 'Matemática 4', what: 'esse material',
    reason: '', skipped: ['Frações'], chars: 12345, language: 'Português', version: 2, title: 'Frações',
    marks: 20, note: '',
  };

  it('has an entry for every English key, with the same shape (string vs function)', () => {
    expect(pt).toBeDefined();
    const missing = Object.keys(STRINGS.en).filter((k) => !(k in pt));
    expect(missing).toEqual([]);
    for (const [key, value] of Object.entries(STRINGS.en)) {
      expect({ key, type: typeof pt[key] }).toEqual({ key, type: typeof value });
    }
  });

  it('renders every entry without leaking undefined / null', () => {
    for (const key of Object.keys(STRINGS.en)) {
      const out = t(key, 'pt-BR', SAMPLE);
      expect({ key, out }).toEqual({ key, out: expect.not.stringMatching(/undefined|null/) });
    }
  });

  it('keeps the commands the bot recognises in English', () => {
    expect(t('noPapers', 'pt-BR')).toContain('/testpaper');
    expect(t('sendFailed', 'pt-BR')).toContain('/mypapers');
    expect(t('pickAgain', 'pt-BR')).toEqual(expect.stringContaining('*all*'));
    expect(t('pickAgain', 'pt-BR')).toEqual(expect.stringContaining('*cancel*'));
    expect(t('pickMixBody', 'pt-BR')).toContain('5 MCQs, 3 true/false, 2 short questions');
  });

  it('fits WhatsApp caps: buttons, list rows and row descriptions', () => {
    for (const key of ['chooseSourceButton', 'editButton', 'newButton', 'papersButton']) {
      expect({ key, n: len(t(key, 'pt-BR', SAMPLE)) <= BUTTON_MAX }).toEqual({ key, n: true });
    }
    for (const key of ['sourceAllBooks', 'sourceLessonPlans', 'sourceUpload', 'myPapers', 'allChapters',
      'allLessons', 'mixQuick', 'mixStandard', 'mixFull']) {
      expect({ key, n: len(t(key, 'pt-BR', SAMPLE)) <= ROW_TITLE_MAX }).toEqual({ key, n: true });
    }
    for (const key of ['sourceAllBooksHint', 'sourceUploadHint', 'mixQuickHint', 'mixStandardHint', 'mixFullHint']) {
      expect({ key, n: len(t(key, 'pt-BR', SAMPLE)) <= ROW_DESC_MAX }).toEqual({ key, n: true });
    }
  });

  it('formats a numeric grade the Brazilian way and leaves other grades alone', () => {
    expect(t('sourceTextbook', 'pt-BR', { grade: 4, subject: 'Matemática' })).toBe('4º ano · Matemática');
    expect(t('sourceTextbook', 'pt-BR', { grade: 'EF1', subject: 'Ciências' })).toBe('EF1 · Ciências');
    expect(t('sourceTextbook', 'pt-BR', { subject: 'Ciências' })).toBe('Ciências');
  });

  it('still falls back to English for a language with no entry', () => {
    expect(t('myPapers', 'sw')).toBe(STRINGS.en.myPapers);
  });
});

describe('capabilities.config — pt-BR', () => {
  const config = require('../../bot/shared/config/capabilities.config');

  it('names, describes and explains every capability in Portuguese', () => {
    for (const cap of config.capabilities) {
      for (const field of ['name', 'description', 'howToUse']) {
        const value = cap[field]['pt-BR'];
        expect({ id: cap.id, field, value }).toEqual({ id: cap.id, field, value: expect.any(String) });
        expect({ id: cap.id, field, same: value === cap[field].en }).toEqual({ id: cap.id, field, same: false });
      }
    }
  });

  it('keeps slash commands unchanged in the how-tos', () => {
    const byId = Object.fromEntries(config.capabilities.map((c) => [c.id, c]));
    expect(byId.reading_assessment.howToUse['pt-BR']).toContain('/reading test');
    expect(byId.ai_video_generation.howToUse['pt-BR']).toContain('/video');
  });
});

describe('branding — pt-BR', () => {
  beforeEach(() => jest.resetModules());

  it('lists Português (Brasil) as a left-to-right language', () => {
    const branding = require('../../bot/shared/config/branding');
    expect(branding.supportedLanguages).toContainEqual({ code: 'pt-BR', name: 'Português (Brasil)', direction: 'ltr' });
    expect(branding.isLanguageSupported('pt-BR')).toBe(true);
  });

  it('has a Portuguese welcome that names the bot', () => {
    const branding = require('../../bot/shared/config/branding');
    const msg = branding.getWelcomeMessage('pt-BR');
    expect(msg).toContain(branding.botName);
    expect(msg).toMatch(/^Boas-vindas!/);
    expect(msg).not.toBe(branding.getWelcomeMessage('en'));
  });
});

describe('feature-videos — pt-BR', () => {
  const FV = require('../../bot/shared/constants/feature-videos');

  it('carries pt-BR copy for every consent message, intro and button', () => {
    for (const group of ['FEATURE_CONSENT_MESSAGES', 'FIRST_USE_INTRO_MESSAGES', 'CONSENT_BUTTON_LABELS']) {
      for (const [key, entry] of Object.entries(FV[group])) {
        expect({ group, key, value: entry['pt-BR'] }).toEqual({ group, key, value: expect.any(String) });
      }
    }
  });

  it('keeps every button label within the 20-character cap', () => {
    for (const [key, entry] of Object.entries(FV.CONSENT_BUTTON_LABELS)) {
      expect({ key, fits: len(entry['pt-BR']) <= BUTTON_MAX }).toEqual({ key, fits: true });
    }
  });
});

describe('feature intro + keyword detector — pt-BR message language', () => {
  const USER_ID = '00000000-0000-4000-8000-0000000000f1';
  const FROM = '15550100099';

  function load() {
    jest.resetModules();
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
    jest.doMock('../../bot/shared/config/supabase', () => ({ from: jest.fn(() => { throw new Error('no database in this test'); }) }));
    const redis = { get: jest.fn(async () => null), setex: jest.fn(async () => 'OK'), del: jest.fn(async () => 1) };
    jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({ isAvailable: () => false, redis }));
    const WA = {
      sendMessage: jest.fn().mockResolvedValue(true),
      sendInteractiveButtons: jest.fn().mockResolvedValue(true),
      sendVideoFromUrl: jest.fn().mockResolvedValue(true),
    };
    jest.doMock('../../bot/shared/services/whatsapp.service', () => WA);
    return { WA, redis };
  }

  afterEach(() => jest.resetModules());

  it('FeatureIntroService picks pt-BR (not English) for a pt-BR teacher', () => {
    load();
    const Intro = require('../../bot/shared/services/feature-intro.service');
    expect(Intro._getMessageLanguage('pt-BR')).toBe('pt-BR');
    expect(Intro._getMessageLanguage('ta-LK')).toBe('en');
  });

  it('offers the reading video in Portuguese, with Portuguese buttons', async () => {
    const { WA } = load();
    const Intro = require('../../bot/shared/services/feature-intro.service');
    jest.spyOn(Intro, 'hasSeenIntroVideo').mockResolvedValue(false);
    const Detector = require('../../bot/shared/services/feature-keyword-detector.service');
    const { CONSENT_BUTTON_LABELS } = require('../../bot/shared/constants/feature-videos');

    expect(Detector._getMessageLanguage('pt-BR')).toBe('pt-BR');
    expect(await Detector.detectAndOfferVideo('I want a reading test for my class', USER_ID, FROM, 'pt-BR')).toBe(true);
    expect(WA.sendInteractiveButtons).toHaveBeenCalledWith(FROM, {
      body: 'Posso avaliar a fluência e a compreensão leitora! Quer ver como funciona? 🎥',
      buttons: [
        { id: 'keyword_show_video_reading', title: CONSENT_BUTTON_LABELS.show_video['pt-BR'] },
        { id: 'keyword_skip_video_reading', title: CONSENT_BUTTON_LABELS.just_tell_me['pt-BR'] },
      ],
    });
  });

  it('answers "just tell me" in Portuguese and keeps the /reading test command', async () => {
    const { WA, redis } = load();
    redis.get.mockResolvedValue(JSON.stringify({ detectedFeature: 'reading', language: 'pt-BR' }));
    const Detector = require('../../bot/shared/services/feature-keyword-detector.service');

    expect(await Detector.handleKeywordConsentButton(USER_ID, FROM, 'keyword_skip_video_reading')).toBe(true);
    const sent = WA.sendMessage.mock.calls[0][1];
    expect(sent).toMatch(/^Sem problema!/);
    expect(sent).toContain('/reading test');
  });
});
