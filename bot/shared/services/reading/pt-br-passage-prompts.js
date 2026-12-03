'use strict';
/**
 * Brazilian Portuguese (pt-BR) reading passages: the prompts, the diversity
 * pools (names, themes, topics to avoid) and the deterministic letters grid.
 *
 * Kept out of passage-generation.service.js so that file's en/ur prompts stay
 * exactly as they were. Every prompt carries the
 * `MUST be written entirely in language code "pt-BR"` pin (reading-language.js).
 *
 * Pure: no IO; randomness only through the shuffle.
 */

const { languagePin, PT_BR } = require('./reading-language');

/** Brazilian children's names across regions and backgrounds (Indigenous, Afro-Brazilian, common). */
const PT_BR_CHILD_NAMES = Object.freeze([
  'Ana', 'João', 'Maria Clara', 'Pedro', 'Luana', 'Kauã', 'Yasmin', 'Davi', 'Isabela', 'Enzo',
  'Iara', 'Thiago', 'Jamile', 'Raí', 'Ayla', 'Benício', 'Heloísa', 'Caio', 'Nayara', 'Gustavo',
  'Lívia', 'Breno', 'Aline', 'Moacir', 'Valentina', 'Ravi', 'Kaíque', 'Jurema', 'Samuel', 'Bianca',
]);

/** Themes with Brazilian settings, subjects and actions. */
const PT_BR_THEMES = Object.freeze([
  { topic: 'escola', subjects: ['professora', 'turma', 'merendeira', 'colega'], actions: ['lê', 'escreve', 'desenha', 'explica'] },
  { topic: 'casa e família', subjects: ['avó', 'tio', 'irmã', 'mãe', 'pai'], actions: ['cozinha', 'conta histórias', 'planta', 'conserta'] },
  { topic: 'feira livre', subjects: ['feirante', 'cliente', 'banca de frutas'], actions: ['vende', 'escolhe', 'pesa', 'oferece'] },
  { topic: 'quintal e horta', subjects: ['pé de acerola', 'galinha', 'canteiro', 'regador'], actions: ['cresce', 'cisca', 'floresce', 'molha'] },
  { topic: 'esporte', subjects: ['time', 'goleira', 'treinador', 'torcida'], actions: ['chuta', 'defende', 'corre', 'comemora'] },
  { topic: 'natureza', subjects: ['rio', 'ipê', 'arara', 'cachoeira', 'mangue'], actions: ['corre', 'floresce', 'voa', 'brilha'] },
  { topic: 'festa junina', subjects: ['quadrilha', 'fogueira', 'bandeirinha', 'pipoca'], actions: ['dança', 'enfeita', 'estala', 'alegra'] },
  { topic: 'cidade', subjects: ['ônibus', 'praça', 'biblioteca', 'padaria'], actions: ['passa', 'abre', 'acolhe', 'serve'] },
  { topic: 'praia e litoral', subjects: ['jangada', 'pescador', 'onda', 'coqueiro'], actions: ['navega', 'pesca', 'quebra', 'balança'] },
  { topic: 'sítio', subjects: ['vaca', 'cavalo', 'roça de milho', 'trator'], actions: ['pasta', 'galopa', 'amadurece', 'ara'] },
  { topic: 'tempo e clima', subjects: ['chuva', 'vento', 'nuvem', 'sol'], actions: ['cai', 'sopra', 'passa', 'esquenta'] },
  { topic: 'amizade', subjects: ['vizinhos', 'amigas', 'primos'], actions: ['brincam', 'dividem', 'ajudam', 'conversam'] },
]);

/** Over-used topics the model keeps returning; the prompt steers away from them. */
const PT_BR_AVOID_TOPICS = Object.freeze([
  'cachorro correndo no parque', 'menino jogando bola sozinho', 'gato dormindo no sofá',
  'passarinho cantando na árvore', 'comendo maçã',
]);

/** Common, decodable words of early-grade Brazilian Portuguese (curated top-up for the words grid). */
const PT_BR_HIGH_FREQUENCY_WORDS = Object.freeze([
  'casa', 'bola', 'gato', 'pato', 'sapo', 'dado', 'mala', 'vaca', 'faca', 'lua',
  'sol', 'pão', 'mãe', 'pai', 'avó', 'dia', 'rua', 'flor', 'mesa', 'cama',
  'boca', 'mão', 'pé', 'olho', 'água', 'suco', 'bolo', 'leite', 'menino', 'menina',
  'escola', 'livro', 'lápis', 'caderno', 'amigo', 'festa', 'peixe', 'macaco', 'janela', 'porta',
  'chuva', 'vento', 'árvore', 'fruta', 'banana', 'uva', 'sapato', 'cavalo', 'galinha', 'praia',
]);

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const VOWELS = ['a', 'e', 'i', 'o', 'u'];
/** K, W and Y are in the alphabet (2009 reform) but rare in early-grade reading. */
const RARE_LETTERS = ['k', 'w', 'y'];
const MIN_VOWELS = 3;

const GRADE_DESCRIPTIONS = Object.freeze({
  0: 'Educação Infantil (ages 5–6)',
  1: '1º ano do Ensino Fundamental (ages 6–7)',
  2: '2º ano do Ensino Fundamental (ages 7–8)',
  3: '3º ano do Ensino Fundamental (ages 8–9)',
  4: '4º–5º ano do Ensino Fundamental (ages 9–11)',
});

const PT_BR_PASSAGE_SYSTEM_PROMPT = 'You are an expert in early-grade literacy and oral reading fluency assessment in Brazil '
  + '(BNCC, PNA and CAEd-style fluency tests used in Brazilian public schools). Generate reading passages in natural '
  + 'Brazilian Portuguese that match the style and complexity of the texts Brazilian children read in the early grades.'
  + languagePin(PT_BR);

function shuffle(array) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function gradeDescription(grade) {
  return GRADE_DESCRIPTIONS[grade] || GRADE_DESCRIPTIONS[Math.max(0, Math.min(4, Number(grade) || 0))];
}

/**
 * `count` distinct letters of the Portuguese alphabet for the letters grid:
 * at least three vowels, the rare K/W/Y left out, mixed upper and lower case.
 * Deterministic in shape (no model call), so the grid always has 14 cells.
 *
 * @param {number} count
 * @returns {string[]}
 */
function generatePortugueseLetters(count) {
  const common = ALPHABET.filter((l) => !RARE_LETTERS.includes(l));
  const vowels = shuffle(VOWELS).slice(0, MIN_VOWELS);
  const rest = shuffle(common.filter((l) => !vowels.includes(l))).slice(0, count - vowels.length);
  const letters = shuffle([...vowels, ...rest]);
  // Alternate case from a random start, so both cases always appear.
  const startUpper = Math.random() < 0.5;
  return letters.map((l, i) => ((i % 2 === 0) === startUpper ? l.toUpperCase() : l));
}

const DIVERSITY = () => {
  const names = shuffle(PT_BR_CHILD_NAMES).slice(0, 5);
  const themes = shuffle(PT_BR_THEMES).slice(0, 5).map((t) => t.topic);
  return `DIVERSITY RULES:
- Use these Brazilian names (a different one per sentence or character): ${names.join(', ')}
- Brazilian settings and everyday life; pick from these themes: ${themes.join(', ')}
- AVOID these over-used topics: ${PT_BR_AVOID_TOPICS.join(', ')}`;
};

const COMMON_RULES = `LANGUAGE RULES:
- Natural Brazilian Portuguese (português do Brasil), as in Brazilian early-grade textbooks — not European Portuguese
- Correct accents and spelling (á, ã, â, à, ç, é, ê, í, ó, ô, õ, ú)
- Write every number in words (e.g. "três", not "3")
- No English words, no brand names, no emojis`;

const JSON_FORMAT = (titleHint) => `IMPORTANT: Return ONLY valid JSON in this exact format (no markdown, no code blocks):
{
  "title": "${titleHint}",
  "passage": "the text the student reads (start directly with the first sentence, NO title inside it)"
}`;

/**
 * The user prompt for one pt-BR passage (sentences, paragraph or story).
 *
 * @param {'sentences'|'paragraph'|'story'} type
 * @param {{wordCount: number, grade: number}} options
 * @returns {string|null} null for a type with no LLM prompt (letters, words)
 */
function ptBrPassagePrompt(type, { wordCount, grade }) {
  const level = gradeDescription(grade);
  const pin = languagePin(PT_BR);
  if (type === 'sentences') {
    return `Generate ${Math.max(1, Math.floor(wordCount / 10))} short, simple, unrelated sentences in Brazilian Portuguese for oral reading practice (about ${wordCount} words in total), level: ${level}.

REQUIREMENTS:
- One sentence per line, each 6–10 words, subject–verb–complement order
- High-frequency, decodable vocabulary; clear punctuation
- Each sentence on a DIFFERENT theme and with a DIFFERENT character

${DIVERSITY()}

${COMMON_RULES}

Output ONLY the sentences, one per line, without numbering.${pin}`;
  }
  if (type === 'paragraph') {
    return `Write ONE short narrative paragraph in Brazilian Portuguese of about ${wordCount} words for an oral reading fluency assessment, level: ${level}.

REQUIREMENTS:
- A narrative text: a character, something that happens, and how it ends (needed for a CAEd-style fluency reading)
- 4–6 sentences, simple sentence structures, age-appropriate vocabulary

${DIVERSITY()}

${COMMON_RULES}

${JSON_FORMAT('um título curto (3 a 6 palavras)')}${pin}`;
  }
  if (type === 'story') {
    return `Write a short narrative story in Brazilian Portuguese of about ${wordCount} words for an oral reading fluency assessment, level: ${level}.

REQUIREMENTS:
- A narrative text with beginning, middle and end; 8–12 sentences
- Age-appropriate characters and vocabulary; dialogue only if short and clearly punctuated
- Themes like helping someone, solving a small problem, discovering something new

${DIVERSITY()}

${COMMON_RULES}

${JSON_FORMAT('um título curto para a história (3 a 6 palavras)')}${pin}`;
  }
  return null;
}

/**
 * The prompt for the 14-word grid's candidate words.
 * @param {number} grade
 * @returns {string}
 */
function ptBrWordListPrompt(grade) {
  return `Generate 20–30 high-frequency Brazilian Portuguese words for an oral word-reading fluency test, level: ${gradeDescription(grade)}.

Requirements:
- Common everyday words Brazilian children meet in early-grade books (nouns, verbs, adjectives)
- Mostly 1–3 syllables and phonetically decodable; correct accents (água, pão, mãe)
- Single words only, all lower case, no proper names, no English, no repeats

Format: return ONLY the words separated by commas, nothing else.${languagePin(PT_BR)}`;
}

module.exports = {
  PT_BR_CHILD_NAMES,
  PT_BR_THEMES,
  PT_BR_AVOID_TOPICS,
  PT_BR_HIGH_FREQUENCY_WORDS,
  PT_BR_PASSAGE_SYSTEM_PROMPT,
  generatePortugueseLetters,
  ptBrPassagePrompt,
  ptBrWordListPrompt,
};
