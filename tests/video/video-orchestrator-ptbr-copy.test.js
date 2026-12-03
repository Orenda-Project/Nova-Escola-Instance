'use strict';
/**
 * video-orchestrator.service.js — the pt-BR teacher's words in the video flow.
 *
 *  - The customization prompt told a pt-BR teacher to type "skip", and the
 *    text handler accepted only skip/no (plus ur/ar/es words), so "pular" or
 *    "não" became the video's "focus". The prompt now says "pular" and the
 *    Portuguese replies are recognised (isSkipReply, used by the handler).
 *  - A stale style choice answered in English and pointed to /video, which on
 *    Matrix opens the Student Video Library, not the generator. The reply is
 *    localized and points to the menu.
 */

const fs = require('fs');
const path = require('path');

function load() {
  jest.resetModules();
  const whatsapp = { sendMessage: jest.fn().mockResolvedValue(true) };
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/whatsapp.service', () => whatsapp);
  jest.doMock('../../bot/shared/services/openai.service', () => ({ createChatCompletion: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
    redis: { setex: jest.fn().mockResolvedValue('OK'), get: jest.fn(), del: jest.fn() },
  }));
  jest.doMock('../../bot/shared/services/video/video-session.service', () => ({}));
  jest.doMock('../../bot/shared/services/video/video-job-queue.service', () => ({}));
  const Orchestrator = require('../../bot/shared/services/video/video-orchestrator.service');
  return { Orchestrator, whatsapp };
}

afterEach(() => jest.resetModules());

describe('the customization step', () => {
  test('the pt-BR prompt says "pular", never "skip"', async () => {
    const { Orchestrator, whatsapp } = load();
    jest.spyOn(Orchestrator, 'generateTopicSuggestions').mockResolvedValue('• Fósseis');
    await Orchestrator.askForCustomization('mtx:teacher-1', 'u-1', 's-1', 'pt-BR', 'Pré-história');
    const text = whatsapp.sendMessage.mock.calls[0][1];
    expect(text).toContain('Responda com a sua preferência ou digite "pular" para continuar.');
    expect(text).not.toMatch(/skip/i);
  });

  test.each(['pular', 'Pular', 'não', 'Não.', 'nao', 'nenhum', 'skip', 'no', 'saltar'])('"%s" skips', (reply) => {
    const { Orchestrator } = load();
    expect(Orchestrator.isSkipReply(reply)).toBe(true);
  });

  test.each(['fósseis e dinossauros', 'Pular corda na educação física', ''])('"%s" is a focus, not a skip', (reply) => {
    const { Orchestrator } = load();
    expect(Orchestrator.isSkipReply(reply)).toBe(false);
  });

  test('the text handler decides skip with isSkipReply (one list, not its own)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../bot/shared/handlers/text-message.handler.js'), 'utf8');
    expect(src).toContain('VideoOrchestrator.isSkipReply(');
    expect(src).not.toMatch(/skipKeywords\s*=\s*\[/);
  });
});

describe('a stale style choice', () => {
  test('pt-BR: localized, and points to the menu, not /video', () => {
    const { Orchestrator } = load();
    expect(Orchestrator.styleExpiredMessage('pt-BR'))
      .toBe('Essa escolha de estilo expirou. Abra o menu e escolha “Vídeos com IA” para começar de novo.');
  });

  test('English stays English but no longer points to /video', () => {
    const { Orchestrator } = load();
    const text = Orchestrator.styleExpiredMessage('en');
    expect(text).toMatch(/expired/);
    expect(text).not.toContain('/video');
  });

  test('whatsapp-bot.js sends the localized line on every stale-style path', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../bot/whatsapp-bot.js'), 'utf8');
    expect(src).not.toContain('That style selection has expired. Please use /video');
    expect((src.match(/VideoOrchestrator\.styleExpiredMessage\(/g) || []).length).toBe(3);
  });

  test('a failed language pick does not point to /video in English', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../bot/whatsapp-bot.js'), 'utf8');
    expect(src).not.toContain('Please try /video again.');
  });
});
