'use strict';
/**
 * Two lines told teachers how long a classroom recording must be — "at least
 * 15 minutes" — hardcoded, while the real minimum is COACHING_MIN_AUDIO_SECONDS
 * (one minute on a test deployment). The document reply was also English.
 * Both now state the configured minimum, in the teacher's language.
 */
const fs = require('fs');
const path = require('path');
const { getCoachingMessage } = require('../../bot/shared/config/coaching-messages');

const savedEnv = { min: process.env.COACHING_MIN_AUDIO_SECONDS, forced: process.env.FORCED_LANGUAGE };
afterEach(() => {
  for (const [k, v] of [['COACHING_MIN_AUDIO_SECONDS', savedEnv.min], ['FORCED_LANGUAGE', savedEnv.forced]]) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  jest.resetModules();
});

describe('minimum recording length in the copy', () => {
  test('the coaching menu choice states the configured minimum, in Portuguese', async () => {
    process.env.COACHING_MIN_AUDIO_SECONDS = '60';
    process.env.FORCED_LANGUAGE = 'pt-BR';
    jest.resetModules();
    const sent = [];
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn(async (to, t) => { sent.push(t); return true; }) }));
    jest.doMock('../../bot/shared/config/supabase', () => ({
      from: () => ({ update: () => ({ eq: async () => ({ error: null }) }), select: () => ({ eq: () => ({ single: async () => ({ data: { conversation_state: {} } }) }) }) }),
    }));
    const MenuService = require('../../bot/shared/services/menu.service');
    await MenuService._handleClassroomCoachingChoice('u1', 's1', 'mtx:1', 'en');
    expect(sent[0]).toMatch(/pelo menos 1 minuto\./);
    expect(sent[0]).not.toMatch(/15 minutos/);
  });

  test('the document reply is in the catalog, in Portuguese, with the minimum filled in', () => {
    expect(getCoachingMessage('document_noSession', 'pt-BR')).toMatch(/Recebi o seu documento.*\{minutes\}/s);
    expect(getCoachingMessage('document_error', 'pt-BR')).toMatch(/^Desculpe/);
    const src = fs.readFileSync(path.resolve(__dirname, '../../bot/whatsapp-bot.js'), 'utf8');
    expect(src).not.toMatch(/classroom audio recording first \(15\+ minutes\)/);
    expect(src).not.toMatch(/Sorry, I encountered an error processing your document/);
  });
});
