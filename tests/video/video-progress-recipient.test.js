'use strict';
/**
 * video-session.service.js#sendProgressUpdate — where "Etapa 1/4…" goes.
 *
 * Progress updates were sent to users.phone_number, so a teacher on Matrix
 * (or Slack/Discord) never saw them — or a different chat did. The request's
 * recipient_identifier (stored by the orchestrator at start, the exact channel
 * the request came in on) is the destination; the phone number is used only
 * for an old request that has none.
 */

function load(row) {
  jest.resetModules();
  const selects = [];
  const supabase = {
    from: jest.fn(() => {
      const b = {
        select: (cols) => { selects.push(cols); return b; },
        eq: () => b,
        single: () => Promise.resolve({ data: row, error: null }),
        update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
      };
      return b;
    }),
  };
  const whatsapp = { sendMessage: jest.fn().mockResolvedValue(true) };
  jest.doMock('../../bot/shared/config/supabase', () => supabase);
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
    get: jest.fn().mockResolvedValue(null), setex: jest.fn().mockResolvedValue('OK'),
  }));
  jest.doMock('../../bot/shared/services/whatsapp.service', () => whatsapp);
  const Service = require('../../bot/shared/services/video/video-session.service');
  return { Service, whatsapp, selects };
}

afterEach(() => jest.resetModules());

test('goes to the request\'s recipient_identifier (a Matrix teacher), not the phone number', async () => {
  const { Service, whatsapp } = load({
    id: 'vr-1', recipient_identifier: 'mtx:teacher-1', users: { phone_number: '5511999990000' },
  });

  await Service.sendProgressUpdate('vr-1', 1, 'pt-BR');

  expect(whatsapp.sendMessage).toHaveBeenCalledTimes(1);
  expect(whatsapp.sendMessage.mock.calls[0][0]).toBe('mtx:teacher-1');
  expect(whatsapp.sendMessage.mock.calls[0][1]).not.toMatch(/Step \d/);
});

test('falls back to the phone number for a request with no recipient_identifier', async () => {
  const { Service, whatsapp } = load({ id: 'vr-2', recipient_identifier: null, users: { phone_number: '5511999990000' } });

  await Service.sendProgressUpdate('vr-2', 2, 'pt-BR');

  expect(whatsapp.sendMessage.mock.calls[0][0]).toBe('5511999990000');
});
