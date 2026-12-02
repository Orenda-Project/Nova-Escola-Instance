'use strict';
/**
 * The coaching pipeline read the teacher's language from the transcript
 * ('pt' from Soniox, 'portuguese' from Whisper) — codes no copy table has — so
 * the report stage fell back to English. One helper answers "what language is
 * this coaching session in": the forced language first, then the teacher's
 * preference, then the transcript, normalised.
 */
const { coachingLanguageFor, normalizeCoachingLanguage } = require('../../bot/shared/services/coaching/coaching-language');

const saved = process.env.FORCED_LANGUAGE;
afterEach(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('coachingLanguageFor', () => {
  test('a forced deployment wins over everything on the row', () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    expect(coachingLanguageFor({ users: { preferred_language: 'en' }, transcript_language: 'en' })).toBe('pt-BR');
    expect(coachingLanguageFor(null)).toBe('pt-BR');
  });

  test("otherwise the teacher's preference, then the transcript, normalised", () => {
    delete process.env.FORCED_LANGUAGE;
    expect(coachingLanguageFor({ users: { preferred_language: 'ur' }, transcript_language: 'pt' })).toBe('ur');
    expect(coachingLanguageFor({ users: {}, transcript_language: 'pt' })).toBe('pt-BR');
    expect(coachingLanguageFor({ transcript_language: 'portuguese' })).toBe('pt-BR');
    expect(coachingLanguageFor({})).toBe('en');
  });

  test('normalizeCoachingLanguage maps engine codes and names to copy-table keys', () => {
    expect(normalizeCoachingLanguage('pt')).toBe('pt-BR');
    expect(normalizeCoachingLanguage('pt-PT')).toBe('pt-BR');
    expect(normalizeCoachingLanguage('urdu')).toBe('ur');
    expect(normalizeCoachingLanguage('English')).toBe('en');
    expect(normalizeCoachingLanguage('')).toBeNull();
    expect(normalizeCoachingLanguage('klingon')).toBeNull();
  });
});
