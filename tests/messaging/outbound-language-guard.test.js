'use strict';
/**
 * On a FORCED_LANGUAGE deployment a teacher must never read English. Copy is
 * fixed at its source, but English-first code kept leaking (menu prompts,
 * "I'm preparing a detailed five-step lesson plan..."), so every outbound text
 * passes the guard just before it is sent: English is translated, the leak is
 * logged, and the send itself never fails because of it.
 */
const LEAKED = "What topic would you like a lesson plan or presentation on?\n\nFor example: 'Photosynthesis for Grade 5'";
const TRANSLATED = "Sobre qual tema você quer um plano de aula ou uma apresentação?\n\nPor exemplo: 'Fotossíntese para o 5º ano'";
const PORTUGUESE = '**Veja o que eu posso fazer!**\n\n1. Planos de aula\n2. Retorno sobre a aula\n\nResponda com o número ou o nome -- ex.: "1".';

function load({ reply = TRANSLATED, fail = false } = {}) {
  jest.resetModules();
  const create = jest.fn(async () => {
    if (fail) throw new Error('provider down');
    return { choices: [{ message: { content: reply } }] };
  });
  const logToFile = jest.fn();
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile, logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/services/llm-client', () => ({ getClient: () => ({ chat: { completions: { create } } }) }));
  const guard = require('../../bot/shared/services/messaging/outbound-language-guard');
  return { guard, create, logToFile };
}

const saved = process.env.FORCED_LANGUAGE;
afterEach(() => {
  if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved;
  jest.resetModules();
});

describe('looksEnglish', () => {
  const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

  test.each([
    LEAKED,
    "I'm preparing a detailed five-step lesson plan for you. Please wait a moment...",
    'Sorry, there was an error creating the lesson plan. Please try again.',
    `${PORTUGUESE}\n\nNext step: the debrief — a growth conversation with the teacher.`,
  ])('English: %s', (text) => expect(looksEnglish(text)).toBe(true));

  test.each([
    PORTUGUESE,
    '✅ Seu plano de aula está pronto!\n\nTema: Reprodução para o 2º ano',
    'Para começar, mande menu ou quiz frações: https://example.org/the/path/of/your/file',
    'ok',
    'Oi, Musha! Como posso ajudar você hoje na sua aula?',
    'Responda com 1, 2 ou 3',
  ])('not English: %s', (text) => expect(looksEnglish(text)).toBe(false));
});

describe('ensure', () => {
  test('a deployment without FORCED_LANGUAGE sends text unchanged and never calls the model', async () => {
    delete process.env.FORCED_LANGUAGE;
    const { guard, create } = load();
    expect(await guard.ensure(LEAKED)).toBe(LEAKED);
    expect(create).not.toHaveBeenCalled();
  });

  test('Portuguese on a pt-BR deployment goes out as is, with no model call', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { guard, create } = load();
    expect(await guard.ensure(PORTUGUESE)).toBe(PORTUGUESE);
    expect(create).not.toHaveBeenCalled();
  });

  test('English on a pt-BR deployment is translated, logged as a leak, and cached', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { guard, create, logToFile } = load();
    expect(await guard.ensure(LEAKED)).toBe(TRANSLATED);
    expect(await guard.ensure(LEAKED)).toBe(TRANSLATED);
    expect(create).toHaveBeenCalledTimes(1);
    const system = create.mock.calls[0][0].messages[0].content;
    expect(system).toMatch(/Portuguese \(Brazil\)/);
    expect(system).toMatch(/menu, register/);
    expect(logToFile).toHaveBeenCalledWith(expect.stringMatching(/language\.leak/), expect.objectContaining({ outcome: 'translated' }));
  });

  test('a failed translation never blocks the send: the original goes out', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { guard } = load({ fail: true });
    expect(await guard.ensure(LEAKED)).toBe(LEAKED);
  });

  test('a deployment forced to English is left alone', async () => {
    process.env.FORCED_LANGUAGE = 'en';
    const { guard, create } = load();
    expect(await guard.ensure(LEAKED)).toBe(LEAKED);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('Matrix driver sends pass the guard', () => {
  function loadMatrix() {
    const { create } = load();
    const client = {
      sendMessage: jest.fn(async () => '$event123'),
      sendEvent: jest.fn(async () => '$event456'),
      setTyping: jest.fn(async () => {}),
      uploadContent: jest.fn(async () => 'mxc://example.org/file'),
      dms: { getOrCreateDm: jest.fn(async () => '!room:example.org') },
      storageProvider: { readValue: jest.fn(async () => null), storeValue: jest.fn(async () => {}) },
    };
    jest.doMock('../../bot/shared/services/messaging/pending-options', () => ({
      remember: jest.fn().mockResolvedValue(undefined), get: jest.fn().mockResolvedValue(null),
      clear: jest.fn().mockResolvedValue(undefined), resolveSelection: jest.fn(() => null),
    }));
    jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
      set: jest.fn().mockRejectedValue(new Error('off')), get: jest.fn().mockRejectedValue(new Error('off')),
      delete: jest.fn().mockRejectedValue(new Error('off')),
    }));
    jest.doMock('../../bot/shared/services/messaging/matrix-connection', () => ({
      getClient: jest.fn(async () => client), isE2eeActive: jest.fn(() => false),
      roomIsEncrypted: jest.fn(async () => false),
    }));
    require('../../bot/shared/services/messaging/matrix-outbound-relay').ownConnectionInThisProcess();
    const service = require('../../bot/shared/services/messaging/matrix-channel.service');
    return { service, client, create };
  }

  test('an English text message reaches the room in Portuguese', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { service, client } = loadMatrix();
    await service.sendMessage('matrix:@teacher:example.org', LEAKED);
    expect(client.sendMessage.mock.calls[0][1].body).toBe(TRANSLATED);
  });

  test('a numbered menu built inside the driver passes the guard too', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const { service, client } = loadMatrix();
    await service.sendInteractiveButtons('matrix:@teacher:example.org', {
      body: LEAKED, buttons: [{ id: 'a', title: 'Sim' }, { id: 'b', title: 'Não' }],
    });
    const bodies = client.sendMessage.mock.calls.map(([, content]) => content.body).join('\n');
    expect(bodies).not.toMatch(/What topic/);
  });
});
