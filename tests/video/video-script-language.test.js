'use strict';
/**
 * video-script.service.js — a non-English video speaks and labels in its own
 * language.
 *
 * Narration: makeVoiceoverSpeakable (tts-preprocessor.js) rewrites symbols and
 * maths into ENGLISH words ("percent", "plus", "is equal to", "one half") and
 * its ASCII-only patterns split accented hyphenated words ("pré-história" →
 * "pré minus história"). It ran on every language, so a pt-BR narration had
 * English spoken in the middle of it. It now runs for English only; the Soniox
 * path speaks symbols in the target language (tts/languages.js).
 *
 * Image labels: the prompt's only label example was English ("Label
 * 'Gravitational Pull' appears"), and the image model draws whatever label
 * text the script asks for. The prompt now tells the model that labels must be
 * in the video's language.
 */

function load() {
  jest.resetModules();
  const createChatCompletion = jest.fn();
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/openai.service', () => ({ createChatCompletion }));
  jest.doMock('../../bot/shared/services/tts', () => ({ synthesize: jest.fn() }));
  const Service = require('../../bot/shared/services/video/video-script.service');
  return { Service, createChatCompletion };
}

afterEach(() => jest.resetModules());

const NARRATION = '[excited] A pré-história durou 50% do tempo: 3 + 4 = 7, e 1/2 dos fósseis tem 30°.';

async function spokenTextFor(language, narration = NARRATION) {
  const { Service } = load();
  jest.spyOn(Service, 'generateSlideContent').mockResolvedValue({ slides: [{ narration }], funFacts: [] });
  const voice = jest.spyOn(Service, 'generateVoiceover').mockResolvedValue({ audioUrl: '/tmp/a.mp3', duration: 8 });
  await Service.generateScript('vr-1', { topic: 'Pré-história', language, slideCount: 1 });
  return voice.mock.calls[0][0];
}

describe('narration preprocessing', () => {
  test('pt-BR narration reaches the voice untouched — no English words, no split "pré-história"', async () => {
    const spoken = await spokenTextFor('pt-BR');
    expect(spoken).toBe(NARRATION);
    expect(spoken).not.toMatch(/\b(minus|percent|plus|is equal to|one half|degrees)\b/);
  });

  test('English narration is still made speakable', async () => {
    const spoken = await spokenTextFor('en', 'Prices rose 50% and 3 + 4 = 7.');
    expect(spoken).toContain('percent');
    expect(spoken).toContain('plus');
  });
});

describe('image label language in the script prompt', () => {
  async function promptFor(language) {
    const { Service, createChatCompletion } = load();
    createChatCompletion.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ slides: [], funFacts: [] }) } }] });
    await Service.generateSlideContent('Gravidade', language, 3, null);
    return createChatCompletion.mock.calls[0][0].messages[1].content;
  }

  test('pt-BR: labels must be Brazilian Portuguese, quoted, at most 3 words; no English label example', async () => {
    const prompt = await promptFor('pt-BR');
    expect(prompt).toMatch(/label text[^\n]*Brazilian Portuguese/i);
    expect(prompt).toMatch(/3 words/);
    expect(prompt).not.toContain("'Gravitational Pull'");
    expect(prompt).not.toContain("Label 'Gravity'");
  });

  test('English keeps its English example', async () => {
    const prompt = await promptFor('en');
    expect(prompt).toContain("'Gravitational Pull'");
  });
});
