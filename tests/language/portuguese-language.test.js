/**
 * Brazilian Portuguese (pt-BR) enablement — regression contract.
 *
 * pt-BR is a conversation language, LTR, Latin script. The canonical code is
 * `pt-BR` (5 chars, fits the VARCHAR(5) language columns). Soniox and generic
 * sources say `pt` / `pt-PT` / "portuguese"; every normaliser maps those to
 * `pt-BR` so a Portuguese voice note is never dropped as an unknown code.
 * Reading-assessment norms are intentionally NOT covered (en/ur only).
 */

// See french-language.test.js: utils/language-detector requires language-cache
// at import only, so a bare mock keeps these assertions root-CI-safe.
jest.mock('../../bot/shared/utils/language-cache', () => ({
  VALID_LANGUAGES: require('../../bot/shared/config/supported-languages').SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE: 'en',
}));

beforeEach(() => { delete process.env.FORCED_LANGUAGE; });

describe('Brazilian Portuguese (pt-BR) enablement', () => {
  describe('canonical supported-languages', () => {
    const SL = require('../../bot/shared/config/supported-languages');

    it('includes pt-BR', () => {
      expect(SL.SUPPORTED_LANGUAGES).toContain('pt-BR');
      expect(SL.isSupported('pt-BR')).toBe(true);
    });

    it('has a native label and English name', () => {
      expect(SL.getLabel('pt-BR')).toMatch(/Português/);
      expect(SL.getEnglishName('pt-BR')).toBe('Portuguese (Brazil)');
    });

    it('is LTR and fits the VARCHAR(5) language columns', () => {
      expect(SL.isRTL('pt-BR')).toBe(false);
      expect('pt-BR'.length).toBeLessThanOrEqual(5);
    });
  });

  describe('code normalisation (pt / portuguese → pt-BR)', () => {
    const U = require('../../bot/shared/utils/language-detector');
    const D = require('../../bot/shared/services/language-detector.service');

    it.each(['pt', 'pt-BR', 'pt-br', 'pt-PT'])('utils normalises %s to pt-BR', (code) => {
      expect(U.normalizeLanguageCode(code)).toBe('pt-BR');
    });

    it.each(['portuguese', 'pt', 'pt-br', 'por'])('service normalises %s to pt-BR', (code) => {
      expect(D.normalizeLanguageCode(code)).toBe('pt-BR');
    });

    it('counts Soniox pt tokens as pt-BR when finding the dominant language', () => {
      const tokens = Array.from({ length: 10 }, () => ({ language: 'pt' }));
      expect(U.calculateDominantLanguage(tokens).language).toBe('pt-BR');
    });
  });

  describe('speech-to-text', () => {
    const AudioService = require('../../bot/shared/services/audio.service');
    const D = require('../../bot/shared/services/language-detector.service');

    it('routes pt-BR audio to Soniox', () => {
      expect(AudioService.SONIOX_LANGUAGES).toContain('pt-BR');
    });

    it('does not add pt to other deployments\' auto-detect hints (no bias when not forced)', () => {
      expect(AudioService.SONIOX_AUTODETECT_HINTS).not.toContain('pt');
    });

    it('hints and confirms pt-BR when the deployment is forced to it', async () => {
      process.env.FORCED_LANGUAGE = 'pt-BR';
      expect(AudioService.languageHintsFor(null)).toEqual(['pt']);
      await expect(D.getConfirmedLanguage('olá, preciso de um plano de aula', 'pt')).resolves.toBe('pt-BR');
      delete process.env.FORCED_LANGUAGE;
    });
  });

  describe('chat persona and capability lines', () => {
    const prompts = require('../../bot/shared/config/language-prompts');

    it('has an enhanced persona for pt-BR (so chat never falls back to the Urdu prompt)', () => {
      expect(prompts.hasEnhancedPrompt('pt-BR')).toBe(true);
      const built = prompts.buildLanguagePrompt('pt-BR', 'Ana');
      expect(built).toMatch(/portugu[êe]s/i);
      expect(built).toMatch(/Brazil|Brasil/);
      expect(built).toContain('Ana');
    });
  });

  describe('reflective coaching questions', () => {
    const { getLanguageConfig } = require('../../bot/shared/config/language-config');
    const { resolveProfile } = require('../../bot/shared/services/coaching/reflective-questions/language-profiles');

    it('has a pt-BR reflective-question block written in Portuguese', () => {
      const cfg = getLanguageConfig('pt-BR');
      expect(cfg.code).toBe('pt-BR');
      expect(cfg.direction).toBe('ltr');
      expect(cfg.reflectiveQuestions.languageInstruction).toMatch(/PORTUGU[ÊE]S/i);
    });

    it('has a pt-BR profile with a gender hint (Portuguese is gendered)', () => {
      const p = resolveProfile('pt-BR');
      expect(p.language).toMatch(/Portuguese/);
      expect(p.region).toMatch(/Brazil/);
      expect(p.gender_hint).toMatch(/gender/i);
    });
  });

  describe('lesson plans', () => {
    const gamma = require('../../bot/shared/config/gamma-languages.config');
    const L = require('../../bot/shared/services/pedagogy/lp-localization.service');

    it('has a Gamma config that writes in Brazilian Portuguese', () => {
      const cfg = gamma.getLanguageConfig('pt-BR');
      expect(cfg.code).toBe('pt-BR');
      expect(cfg.gammaCode).toBe('pt-br');
      expect(cfg.textDirection).toBe('ltr');
      expect(cfg.promptSuffix).toMatch(/Brazilian Portuguese/);
      expect(cfg.classroomContext).toBe('Brazilian');
    });

    it('localises worked examples to Brazil', () => {
      expect(L.currencyFor('pt-BR')).toMatch(/R\$/);
      expect(L.classroomContextFor('pt-BR')).toBe('Brazilian');
      expect(L.characterCastFor('pt-BR').region).toMatch(/Brazilian/);
      expect(L.calloutPrefixesFor('pt-BR').teacherSays).toMatch(/diz:/);
    });
  });

  describe('coaching outputs', () => {
    const { getCoachingCardCopy } = require('../../bot/shared/config/coaching-card.config');
    const narrative = require('../../bot/shared/services/coaching/report-v2/narrative.service');

    it('has Portuguese coaching-card copy', () => {
      const copy = getCoachingCardCopy('pt-BR');
      expect(copy.cardHeader).toMatch(/próxima aula/i);
      expect(copy.commitButtons.yes).toBeTruthy();
    });

    it('names Portuguese for the report narrative', () => {
      expect(narrative.LANG_NAME['pt-BR']).toMatch(/Portuguese/);
    });
  });

  describe('quizzes', () => {
    const { languageRule } = require('../../bot/shared/services/quiz/transcript-quiz-contract');

    it('tells the model to write the quiz in Portuguese, not English', () => {
      const rule = languageRule('pt-BR');
      expect(rule).toMatch(/Portuguese/);
      expect(rule).not.toMatch(/in English/);
    });

    it('keeps the existing Urdu and English rules', () => {
      expect(languageRule('ur')).toMatch(/Urdu script/);
      expect(languageRule('en')).toMatch(/EVERYTHING in English/);
    });
  });

  describe('voice output (TTS)', () => {
    const { VOICE_MODELS } = require('../../bot/shared/utils/constants');
    const { getTtsConfig } = require('../../bot/shared/config/tts-voices');

    it('routes pt-BR to an ElevenLabs voice', () => {
      expect(VOICE_MODELS['pt-BR']).toBeDefined();
      expect(VOICE_MODELS['pt-BR'].provider).toBe('elevenlabs');
      expect(VOICE_MODELS['pt-BR'].voiceId).toBeTruthy();
    });

    it('has a pt-BR TTS config', () => {
      expect(getTtsConfig('pt-BR')).not.toBeNull();
    });
  });

  describe('explicit language override', () => {
    const { detectLanguageOverride } = require('../../bot/shared/utils/language-detector');

    it.each([
      'switch to portuguese',
      'fale em português',
      'em português, por favor',
      'responda em portugues',
    ])('detects pt-BR from "%s"', (text) => {
      expect(detectLanguageOverride(text)).toBe('pt-BR');
    });

    it('does not flag ordinary Portuguese chat as a switch command', () => {
      expect(detectLanguageOverride('preciso de ajuda com frações')).toBeNull();
    });
  });
});
