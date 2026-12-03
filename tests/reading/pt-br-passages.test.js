'use strict';
/**
 * Brazilian Portuguese passages, every level: natural pt-BR with Brazilian
 * names and settings (the diversity controls kept), the Portuguese alphabet
 * for letters, high-frequency Portuguese words for the words grid, and every
 * LLM prompt pinned to language code "pt-BR". The teacher's instructions are
 * fixed Portuguese copy. English and Urdu prompts are untouched.
 */

let llmCalls;
let llmReply;

function mockLlm() {
  llmCalls = [];
  jest.doMock('../../bot/shared/services/llm-client', () => ({
    getClient: () => ({
      chat: {
        completions: {
          create: async (req) => {
            llmCalls.push(req);
            return { choices: [{ message: { content: typeof llmReply === 'function' ? llmReply(req) : llmReply } }] };
          },
        },
      },
    }),
  }));
}

function load(extraMocks = () => {}) {
  jest.resetModules();
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  mockLlm();
  extraMocks();
  return {
    prompts: require('../../bot/shared/services/reading/pt-br-passage-prompts'),
    service: require('../../bot/shared/services/reading/passage-generation.service'),
  };
}

const allText = (req) => req.messages.map((m) => m.content).join('\n');

describe('pt-BR passage building blocks', () => {
  test('names are Brazilian and varied; settings and themes are Brazilian', () => {
    const { prompts } = load();
    expect(prompts.PT_BR_CHILD_NAMES.length).toBeGreaterThanOrEqual(20);
    expect(prompts.PT_BR_CHILD_NAMES).toEqual(expect.arrayContaining(['João', 'Ana', 'Kauã', 'Iara']));
    expect(prompts.PT_BR_THEMES.length).toBeGreaterThanOrEqual(8);
    expect(JSON.stringify(prompts.PT_BR_THEMES)).toMatch(/feira|quintal|festa junina/);
  });

  test('letters: 14 letters from the Portuguese alphabet, mixed case, no repeats, with vowels', () => {
    const { prompts } = load();
    for (let i = 0; i < 25; i++) {
      const letters = prompts.generatePortugueseLetters(14);
      expect(letters).toHaveLength(14);
      expect(letters.every((l) => /^[A-Za-z]$/.test(l))).toBe(true);
      expect(new Set(letters.map((l) => l.toLowerCase())).size).toBe(14);
      expect(letters.filter((l) => /[aeiou]/i.test(l)).length).toBeGreaterThanOrEqual(3);
      expect(letters.some((l) => l === l.toUpperCase())).toBe(true);
      expect(letters.some((l) => l === l.toLowerCase())).toBe(true);
    }
  });

  test('the high-frequency word list is Portuguese words only', () => {
    const { prompts } = load();
    expect(prompts.PT_BR_HIGH_FREQUENCY_WORDS.length).toBeGreaterThanOrEqual(40);
    for (const w of prompts.PT_BR_HIGH_FREQUENCY_WORDS) expect(w).toMatch(/^[a-zà-ú]+$/);
  });
});

describe('generatePassageText — pt-BR', () => {
  test.each(['sentences', 'paragraph', 'story'])('%s: pinned, Brazilian names, Portuguese system prompt', async (type) => {
    const { service } = load();
    llmReply = type === 'sentences'
      ? 'Ana foi à feira com a avó.\nKauã jogou bola no quintal.'
      : JSON.stringify({ title: 'O passeio na feira', passage: 'Ana foi à feira com a avó. Elas compraram três abacaxis.' });
    const out = await service.generatePassageText('pt-BR', type, 60, 2);
    const text = allText(llmCalls[0]);
    expect(text).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(text).toMatch(/Brazil/);
    expect(text).not.toMatch(/Pakistan|Urdu/);
    expect(out.text).toMatch(/feira/);
    if (type !== 'sentences') expect(out.title).toBe('O passeio na feira');
  });

  test('paragraph and story prompts ask for a narrative text (CAEd fluente needs one)', async () => {
    const { service } = load();
    llmReply = JSON.stringify({ title: 'T', passage: 'Era uma vez.' });
    await service.generatePassageText('pt-BR', 'paragraph', 60, 3);
    await service.generatePassageText('pt-BR', 'story', 100, 4);
    for (const req of llmCalls) expect(allText(req)).toMatch(/narrative|narrativ/i);
  });

  test('letters never call the model and use the Portuguese alphabet', async () => {
    const { service } = load();
    const out = await service.generatePassageText('pt-BR', 'letters', 14, 0);
    expect(llmCalls).toHaveLength(0);
    expect(out.text.split(' ')).toHaveLength(14);
    expect(out.title).toBeNull();
  });

  test('output is NFC (accents render as one glyph)', async () => {
    const { service } = load();
    llmReply = JSON.stringify({ title: 'Ação', passage: 'A mãe de João.'.normalize('NFD') });
    const out = await service.generatePassageText('pt-BR', 'story', 100, 4);
    expect(out.text).toBe('A mãe de João.'.normalize('NFC'));
  });

  test('English prompts are unchanged', async () => {
    const { service } = load();
    llmReply = JSON.stringify({ title: 'Kite', passage: 'The kite flew.' });
    await service.generatePassageText('en', 'story', 100, 4);
    const text = allText(llmCalls[0]);
    expect(text).toMatch(/EGRA\/ASER assessments used in Pakistan/);
    expect(text).not.toMatch(/pt-BR/);
  });
});

describe('words grid — pt-BR', () => {
  test('asks for high-frequency Brazilian Portuguese words, pinned, and keeps only real words', async () => {
    load();
    const { generateRandomWords } = require('../../bot/shared/utils/word-grid-generator');
    llmReply = 'casa, bola, gato, menino, escola, água, pão, sol, lua, mãe, pai, dia, flor, rua, Hello world, 123';
    const words = await generateRandomWords(14, 1, 'pt-BR');
    const text = allText(llmCalls[0]);
    expect(text).toMatch(/high-frequency/i);
    expect(text).toMatch(/MUST be written entirely in language code "pt-BR"/);
    expect(words).toHaveLength(14);
    expect(words).not.toContain('Hello world');
    expect(words).not.toContain('123');
    expect(words).toContain('água');
  });

  test('tops up from the curated list when the model returns too few words', async () => {
    load();
    const { generateRandomWords } = require('../../bot/shared/utils/word-grid-generator');
    llmReply = 'casa, bola, gato';
    const words = await generateRandomWords(14, 1, 'pt-BR');
    expect(words).toHaveLength(14);
    expect(new Set(words).size).toBe(14);
    expect(words.slice(0, 3)).toEqual(['casa', 'bola', 'gato']);
  });

  test('English word prompt is unchanged', async () => {
    load();
    const { generateRandomWords } = require('../../bot/shared/utils/word-grid-generator');
    llmReply = Array.from({ length: 20 }, (_, i) => `w${i}`).join(', ');
    await generateRandomWords(14, 1, 'en');
    expect(allText(llmCalls[0])).not.toMatch(/pt-BR|high-frequency Brazilian/);
  });
});

describe('teacher instructions — pt-BR fixed copy', () => {
  function loadSend() {
    const loaded = load(() => {
      jest.doMock('../../bot/shared/config/supabase', () => ({ from: () => ({ update: () => ({ eq: async () => ({}) }) }) }));
      jest.doMock('../../bot/shared/services/whatsapp.service', () => ({
        sendImage: jest.fn().mockResolvedValue(true),
        sendMessage: jest.fn().mockResolvedValue(true),
      }));
    });
    const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
    const service = require('../../bot/shared/services/reading/passage-generation.service');
    jest.spyOn(service, 'generatePassageText').mockResolvedValue({ text: 'A b C d', title: null });
    jest.spyOn(service, 'createPassageImage').mockResolvedValue(Buffer.from('png'));
    jest.spyOn(service, 'uploadPassageImage').mockResolvedValue(null);
    return { ...loaded, service, WhatsAppService };
  }

  test.each([
    ['letters', /nome de cada letra/],
    ['sentences', /leia em voz alta/],
  ])('%s instructions are Portuguese and need no model call', async (type, pattern) => {
    const { service, WhatsAppService } = loadSend();
    await service.generateAndSendPassage('a-1', 'u-1', 'mtx:1', 'pt-BR', { type, wordCount: 14, grade: 1 }, 'pt-BR');
    expect(llmCalls).toHaveLength(0);
    expect(WhatsAppService.sendMessage).toHaveBeenCalledWith('mtx:1', expect.stringMatching(pattern));
  });

  test('a failure is reported in fixed Portuguese copy', async () => {
    const { service, WhatsAppService } = loadSend();
    service.createPassageImage.mockRejectedValue(new Error('canvas missing'));
    await expect(service.generateAndSendPassage('a-1', 'u-1', 'mtx:1', 'pt-BR', { type: 'story', wordCount: 100, grade: 4 }, 'pt-BR'))
      .rejects.toThrow('canvas missing');
    expect(llmCalls).toHaveLength(0);
    expect(WhatsAppService.sendMessage).toHaveBeenCalledWith('mtx:1', expect.stringMatching(/não consegui preparar o texto/));
  });
});
