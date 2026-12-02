'use strict';
/**
 * Matrix is end-to-end encrypted, so neither the homeserver nor the logs show
 * what Rumi said — reviewing a test run (did any English leak into a pt-BR
 * flow?) was impossible. LOG_MESSAGE_TEXT=true adds each outbound message's
 * text to the "Matrix message sent" log line. Off (the default) the line stays
 * exactly as before: no message bodies, for teacher privacy.
 */

function load() {
  jest.resetModules();
  const client = {
    sendMessage: jest.fn(async () => '$event123'),
    sendEvent: jest.fn(async () => '$event456'),
    setTyping: jest.fn(async () => {}),
    dms: { getOrCreateDm: jest.fn(async () => '!room:example.org') },
    storageProvider: { readValue: jest.fn(async () => null), storeValue: jest.fn(async () => {}) },
  };
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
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
  const logger = require('../../bot/shared/utils/logger');
  const sentLine = () => logger.logToFile.mock.calls.find(([msg]) => msg === '✅ Matrix message sent');
  return { service, sentLine };
}

const saved = process.env.LOG_MESSAGE_TEXT;
afterEach(() => {
  if (saved === undefined) delete process.env.LOG_MESSAGE_TEXT; else process.env.LOG_MESSAGE_TEXT = saved;
  jest.resetModules();
});

describe('Matrix outbound log · message text', () => {
  test('off by default: the log line carries no text', async () => {
    delete process.env.LOG_MESSAGE_TEXT;
    const { service, sentLine } = load();
    await service.sendMessage('matrix:@teacher:example.org', 'Olá, Ana!');
    expect(sentLine()[1]).not.toHaveProperty('text');
  });

  test('LOG_MESSAGE_TEXT=true: the log line carries what was sent', async () => {
    process.env.LOG_MESSAGE_TEXT = 'true';
    const { service, sentLine } = load();
    await service.sendMessage('matrix:@teacher:example.org', 'Olá, Ana!');
    expect(sentLine()[1]).toEqual(expect.objectContaining({ type: 'text', text: 'Olá, Ana!' }));
  });

  test('any other value keeps it off', async () => {
    process.env.LOG_MESSAGE_TEXT = 'nope';
    const { service, sentLine } = load();
    await service.sendMessage('matrix:@teacher:example.org', 'Olá');
    expect(sentLine()[1]).not.toHaveProperty('text');
  });
});
