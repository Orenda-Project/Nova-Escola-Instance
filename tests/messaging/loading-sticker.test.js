'use strict';
/**
 * The "working on it" sticker sent while a lesson plan is made. No sticker
 * file shipped, so on Matrix every request logged an error and the teacher saw
 * nothing. A default sticker now ships (bot/marketing/loading-sticker.webp,
 * drawn by bot/scripts/deployment/make-loading-sticker.py); a deployment
 * without one is skipped quietly, as bot/marketing/README.md promises.
 */
const fs = require('fs');
const path = require('path');

const STICKER = path.resolve(__dirname, '../../bot/marketing/loading-sticker.webp');

/** Canvas size from a VP8X (extended, e.g. animated) WebP header. */
function webpSize(buffer) {
  expect(buffer.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buffer.toString('ascii', 8, 16)).toBe('WEBPVP8X');
  return { w: 1 + buffer.readUIntLE(24, 3), h: 1 + buffer.readUIntLE(27, 3) };
}

describe('the shipped loading sticker', () => {
  test('is a 512x512 WebP under the 100 KB sticker limit', () => {
    const buffer = fs.readFileSync(STICKER);
    expect(webpSize(buffer)).toEqual({ w: 512, h: 512 });
    expect(buffer.length).toBeLessThan(100 * 1024);
  });

  test('is the path the bot sends', () => {
    expect(require('../../bot/shared/utils/constants').LOADING_STICKER_PATH).toBe(STICKER);
  });
});

describe('Matrix sendSticker', () => {
  function load() {
    jest.resetModules();
    const logToFile = jest.fn();
    const client = {
      sendMessage: jest.fn(async () => '$m'), sendEvent: jest.fn(async () => '$sticker'), setTyping: jest.fn(async () => {}),
      uploadContent: jest.fn(async () => 'mxc://example.org/sticker'),
      dms: { getOrCreateDm: jest.fn(async () => '!room:example.org') },
      storageProvider: { readValue: jest.fn(async () => null), storeValue: jest.fn(async () => {}) },
    };
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile }));
    jest.doMock('../../bot/shared/services/messaging/pending-options', () => ({
      remember: jest.fn(), get: jest.fn(async () => null), clear: jest.fn(), resolveSelection: jest.fn(() => null),
    }));
    jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
      set: jest.fn().mockRejectedValue(new Error('off')), get: jest.fn().mockRejectedValue(new Error('off')), delete: jest.fn().mockRejectedValue(new Error('off')),
    }));
    jest.doMock('../../bot/shared/services/messaging/matrix-connection', () => ({
      getClient: jest.fn(async () => client), isE2eeActive: jest.fn(() => false), roomIsEncrypted: jest.fn(async () => false),
    }));
    require('../../bot/shared/services/messaging/matrix-outbound-relay').ownConnectionInThisProcess();
    return { service: require('../../bot/shared/services/messaging/matrix-channel.service'), client, logToFile };
  }

  test('a missing sticker file is skipped quietly, not logged as an error', async () => {
    const { service, client, logToFile } = load();
    expect(await service.sendSticker('matrix:@t:example.org', '/nowhere/loading-sticker.webp')).toBe(false);
    expect(client.sendEvent).not.toHaveBeenCalled();
    expect(logToFile.mock.calls.map(([m]) => m).join('\n')).not.toMatch(/❌/);
  });

  test('the shipped sticker goes out as an m.sticker with its size', async () => {
    const { service, client } = load();
    expect(await service.sendSticker('matrix:@t:example.org', STICKER)).toBe(true);
    const [, type, content] = client.sendEvent.mock.calls[0];
    expect(type).toBe('m.sticker');
    expect(content.info).toEqual(expect.objectContaining({ mimetype: 'image/webp', w: 512, h: 512 }));
  });
});
