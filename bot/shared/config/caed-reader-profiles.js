'use strict';
/**
 * CAEd-style reader profiles — the verdict a Brazilian Portuguese (pt-BR)
 * reading assessment reports instead of the English/Urdu WCPM benchmarks.
 *
 * SOURCE AND CAVEAT: cut-offs from a municipal CAEd 2º-ano guide; not an
 * official CAEd criteria document. CAEd runs Brazil's national oral-reading
 * fluency test; the profile names and cut-offs below are the ones that guide
 * describes for the 2º ano. A pt-BR report therefore always labels the result
 * "Perfil de leitor (referência CAEd, 2º ano)" — a reference point, not a
 * grade-level norm, a percentile or an "on track" verdict (none of which are
 * shown for pt-BR).
 *
 * Profiles (from the guide):
 *   pré-leitor 1      does not associate letters with sounds
 *   pré-leitor 2      names isolated letters
 *   pré-leitor 3      reads in syllables
 *   pré-leitor 4      reads up to 10 words correctly
 *   leitor iniciante  11+ words correct in 60 s
 *   leitor fluente    65+ words correct per minute, accuracy above 90%, on a narrative text
 *
 * MODE -> PROFILE MAPPING (Rumi's; it never claims more than one reading shows):
 *   letters             pré-leitor 1–2 only. Naming at least half the letters
 *                       shown (LETTERS_NAMED_MIN_ACCURACY — Rumi's rule, not a
 *                       CAEd cut-off) is pré-leitor 2, otherwise pré-leitor 1.
 *                       Letter naming says nothing about reading words.
 *   words, sentences    up to leitor iniciante. Neither is a narrative text, so
 *                       "fluente" can never be awarded from them.
 *   paragraph, story    up to leitor fluente (the pt-BR paragraph and story
 *                       prompts ask for a narrative text).
 *   any other type      treated like words/sentences (never fluente).
 *
 *   For the word-reading profiles, "words correct in 60 s" is
 *   min(wordsCorrect, WCPM): a child who read 12 words correctly in 40 s read
 *   12 within the minute; one who took 2 minutes read 6 per minute.
 *     >= 11 in 60 s        leitor iniciante
 *     1–10 in 60 s         pré-leitor 4
 *     0                    "pré-leitor 3 ou anterior" (an upper bound: no word
 *                          was read, and syllable reading is not measured)
 */

const PROFILE_ORDER = Object.freeze([
  'pre_leitor_1', 'pre_leitor_2', 'pre_leitor_3', 'pre_leitor_4', 'leitor_iniciante', 'leitor_fluente',
]);

const PROFILES = Object.freeze({
  pre_leitor_1: Object.freeze({ label: 'Pré-leitor 1', description: 'Ainda não associa letras a sons.' }),
  pre_leitor_2: Object.freeze({ label: 'Pré-leitor 2', description: 'Nomeia letras isoladas.' }),
  pre_leitor_3: Object.freeze({ label: 'Pré-leitor 3', description: 'Lê em sílabas.' }),
  pre_leitor_4: Object.freeze({ label: 'Pré-leitor 4', description: 'Lê até 10 palavras corretamente.' }),
  leitor_iniciante: Object.freeze({ label: 'Leitor iniciante', description: 'Lê 11 ou mais palavras corretas em 60 segundos.' }),
  leitor_fluente: Object.freeze({
    label: 'Leitor fluente',
    description: 'Lê 65 ou mais palavras corretas por minuto, com precisão acima de 90%, em texto narrativo.',
  }),
});

const THRESHOLDS = Object.freeze({
  FLUENTE_MIN_WCPM: 65,
  FLUENTE_MIN_ACCURACY_EXCLUSIVE: 90,
  INICIANTE_MIN_WORDS_IN_60S: 11,
  PRE_LEITOR_4_MAX_WORDS: 10,
  /** Rumi's rule for the letters grid, not a CAEd cut-off. */
  LETTERS_NAMED_MIN_ACCURACY: 50,
});

const CAED_REFERENCE_LABEL = 'Perfil de leitor (referência CAEd, 2º ano)';
const CAED_CAVEAT = 'Pontos de corte de um guia municipal do CAEd para o 2º ano; não é um documento oficial '
  + 'de critérios do CAEd. Perfil estimado a partir de uma única leitura.';

const NARRATIVE_TYPES = Object.freeze(['paragraph', 'story']);

const CEILING_NOTES = Object.freeze({
  letters: 'O teste de letras vai até o pré-leitor 2. Para avançar no perfil, aplique o teste de palavras.',
  connected: 'Este teste vai até o leitor iniciante. Para verificar a fluência, aplique um texto narrativo (parágrafo ou história).',
});

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

function build(id, { upperBound = false, ceilingNote = null, metric = 'palavras' } = {}) {
  const { label, description } = PROFILES[id];
  return {
    id,
    label,
    description,
    displayLabel: upperBound ? `${label} ou anterior` : label,
    upperBound,
    ceilingNote,
    metric,
    referenceLabel: CAED_REFERENCE_LABEL,
    caveat: CAED_CAVEAT,
  };
}

function lettersProfile(accuracy) {
  const id = accuracy >= THRESHOLDS.LETTERS_NAMED_MIN_ACCURACY ? 'pre_leitor_2' : 'pre_leitor_1';
  return build(id, { ceilingNote: id === 'pre_leitor_2' ? CEILING_NOTES.letters : null, metric: 'letras' });
}

/**
 * The closest CAEd-style reader profile one reading supports.
 *
 * @param {object} result
 * @param {string} [result.passageType] letters | words | sentences | paragraph | story
 * @param {number} [result.wcpm] words (letters) correct per minute
 * @param {number} [result.wordsCorrect] words (letters) read correctly
 * @param {number} [result.accuracy] percent of the passage read correctly
 * @returns {{id: string, label: string, description: string, displayLabel: string, upperBound: boolean,
 *   ceilingNote: (string|null), metric: ('palavras'|'letras'), referenceLabel: string, caveat: string}}
 */
function caedProfileFor({ passageType, wcpm, wordsCorrect, accuracy } = {}) {
  const rate = num(wcpm);
  const correct = num(wordsCorrect);
  const acc = num(accuracy);

  if (passageType === 'letters') return lettersProfile(acc);

  const canBeFluent = NARRATIVE_TYPES.includes(passageType);
  if (canBeFluent && rate >= THRESHOLDS.FLUENTE_MIN_WCPM && acc > THRESHOLDS.FLUENTE_MIN_ACCURACY_EXCLUSIVE) {
    return build('leitor_fluente');
  }

  const wordsIn60s = Math.min(correct, rate);
  if (wordsIn60s >= THRESHOLDS.INICIANTE_MIN_WORDS_IN_60S) {
    return build('leitor_iniciante', { ceilingNote: canBeFluent ? null : CEILING_NOTES.connected });
  }
  if (wordsIn60s >= 1 || correct >= 1) return build('pre_leitor_4');
  return build('pre_leitor_3', { upperBound: true });
}

module.exports = {
  PROFILE_ORDER,
  PROFILES,
  THRESHOLDS,
  CAED_REFERENCE_LABEL,
  CAED_CAVEAT,
  caedProfileFor,
};
