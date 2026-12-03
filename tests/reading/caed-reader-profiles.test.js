'use strict';
/**
 * The pt-BR verdict: the closest CAEd-style reader profile, never more than the
 * evidence supports. Words and sentences top out at "leitor iniciante"; only a
 * narrative paragraph or story can show "leitor fluente"; letters map to
 * pré-leitor 1–2.
 */

const C = require('../../bot/shared/config/caed-reader-profiles');

const profile = (input) => C.caedProfileFor(input).id;

describe('CAEd reader profile config', () => {
  test('the six profiles, in order, with Portuguese labels', () => {
    expect(C.PROFILE_ORDER).toEqual([
      'pre_leitor_1', 'pre_leitor_2', 'pre_leitor_3', 'pre_leitor_4', 'leitor_iniciante', 'leitor_fluente',
    ]);
    expect(C.PROFILES.pre_leitor_1.label).toBe('Pré-leitor 1');
    expect(C.PROFILES.leitor_iniciante.label).toBe('Leitor iniciante');
    expect(C.PROFILES.leitor_fluente.label).toBe('Leitor fluente');
    for (const id of C.PROFILE_ORDER) expect(C.PROFILES[id].description).toMatch(/\S/);
  });

  test('thresholds live in one place and match the guide', () => {
    expect(C.THRESHOLDS.FLUENTE_MIN_WCPM).toBe(65);
    expect(C.THRESHOLDS.FLUENTE_MIN_ACCURACY_EXCLUSIVE).toBe(90);
    expect(C.THRESHOLDS.INICIANTE_MIN_WORDS_IN_60S).toBe(11);
    expect(C.THRESHOLDS.PRE_LEITOR_4_MAX_WORDS).toBe(10);
  });

  test('the label names the reference, and the caveat is honest about the source', () => {
    expect(C.CAED_REFERENCE_LABEL).toBe('Perfil de leitor (referência CAEd, 2º ano)');
    expect(C.CAED_CAVEAT).toMatch(/guia municipal/);
    expect(C.CAED_CAVEAT).toMatch(/não é um documento oficial/);
  });
});

describe('story and paragraph (narrative text)', () => {
  test('65+ WCPM with accuracy above 90% is fluente', () => {
    expect(profile({ passageType: 'story', wcpm: 70, wordsCorrect: 95, accuracy: 95, timeElapsed: 80 }))
      .toBe('leitor_fluente');
    expect(profile({ passageType: 'paragraph', wcpm: 65, wordsCorrect: 58, accuracy: 91, timeElapsed: 54 }))
      .toBe('leitor_fluente');
  });

  test('exactly 90% accuracy is not fluente (the cut is "above 90%")', () => {
    expect(profile({ passageType: 'story', wcpm: 80, wordsCorrect: 90, accuracy: 90, timeElapsed: 68 }))
      .toBe('leitor_iniciante');
  });

  test('fast but inaccurate, or accurate but slow, is iniciante', () => {
    expect(profile({ passageType: 'story', wcpm: 90, wordsCorrect: 80, accuracy: 80, timeElapsed: 53 })).toBe('leitor_iniciante');
    expect(profile({ passageType: 'story', wcpm: 40, wordsCorrect: 95, accuracy: 98, timeElapsed: 142 })).toBe('leitor_iniciante');
  });

  test('up to 10 words correct in 60 s is pré-leitor 4', () => {
    expect(profile({ passageType: 'paragraph', wcpm: 8, wordsCorrect: 16, accuracy: 30, timeElapsed: 120 })).toBe('pre_leitor_4');
  });

  test('no word read correctly is at most pré-leitor 3, flagged as an upper bound', () => {
    const r = C.caedProfileFor({ passageType: 'story', wcpm: 0, wordsCorrect: 0, accuracy: 0, timeElapsed: 30 });
    expect(r.id).toBe('pre_leitor_3');
    expect(r.upperBound).toBe(true);
    expect(r.displayLabel).toMatch(/Pré-leitor 3 ou anterior/);
  });
});

describe('words and sentences top out at iniciante', () => {
  test('words read fast and accurately is never fluente', () => {
    const r = C.caedProfileFor({ passageType: 'words', wcpm: 80, wordsCorrect: 14, accuracy: 100, timeElapsed: 10 });
    expect(r.id).toBe('leitor_iniciante');
    expect(r.ceilingNote).toMatch(/texto narrativo/);
  });

  test('sentences are not a narrative text either', () => {
    expect(profile({ passageType: 'sentences', wcpm: 90, wordsCorrect: 40, accuracy: 100, timeElapsed: 27 })).toBe('leitor_iniciante');
  });

  test('11 words in 60 s counts the words actually read within the minute', () => {
    // 12 correct in 40 s → 12 in the first minute.
    expect(profile({ passageType: 'words', wcpm: 18, wordsCorrect: 12, accuracy: 86, timeElapsed: 40 })).toBe('leitor_iniciante');
    // 12 correct but over 2 minutes → 6 per minute.
    expect(profile({ passageType: 'words', wcpm: 6, wordsCorrect: 12, accuracy: 86, timeElapsed: 120 })).toBe('pre_leitor_4');
  });

  test('10 words is pré-leitor 4, 0 words is at most pré-leitor 3', () => {
    expect(profile({ passageType: 'words', wcpm: 10, wordsCorrect: 10, accuracy: 71, timeElapsed: 60 })).toBe('pre_leitor_4');
    expect(profile({ passageType: 'words', wcpm: 0, wordsCorrect: 0, accuracy: 0, timeElapsed: 60 })).toBe('pre_leitor_3');
  });
});

describe('letters map to pré-leitor 1–2', () => {
  test('naming at least half the letters is pré-leitor 2, with a pointer to the words test', () => {
    const r = C.caedProfileFor({ passageType: 'letters', wcpm: 30, wordsCorrect: 14, accuracy: 100, timeElapsed: 28 });
    expect(r.id).toBe('pre_leitor_2');
    expect(r.ceilingNote).toMatch(/palavras/);
  });

  test('naming fewer than half is pré-leitor 1', () => {
    expect(profile({ passageType: 'letters', wcpm: 5, wordsCorrect: 4, accuracy: 29, timeElapsed: 48 })).toBe('pre_leitor_1');
  });

  test('letters can never show a reading profile', () => {
    expect(profile({ passageType: 'letters', wcpm: 200, wordsCorrect: 14, accuracy: 100, timeElapsed: 4 })).toBe('pre_leitor_2');
  });
});

describe('robustness', () => {
  test('missing numbers count as zero, unknown type is treated as connected text without fluente', () => {
    expect(profile({ passageType: undefined })).toBe('pre_leitor_3');
    expect(profile({ passageType: 'mystery', wcpm: 99, wordsCorrect: 50, accuracy: 99, timeElapsed: 30 })).toBe('leitor_iniciante');
  });

  test('the result carries the reference label and caveat for the report', () => {
    const r = C.caedProfileFor({ passageType: 'story', wcpm: 70, wordsCorrect: 95, accuracy: 95, timeElapsed: 80 });
    expect(r.referenceLabel).toBe(C.CAED_REFERENCE_LABEL);
    expect(r.caveat).toBe(C.CAED_CAVEAT);
    expect(r.metric).toBe('palavras');
    expect(C.caedProfileFor({ passageType: 'letters', wordsCorrect: 10, accuracy: 70 }).metric).toBe('letras');
  });
});
