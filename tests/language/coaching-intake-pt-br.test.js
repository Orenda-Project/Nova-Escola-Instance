'use strict';
/**
 * The first things a pt-BR teacher sees after sending a classroom recording:
 * "is this a lesson to analyse?", progress steps 1 and 2, the classroom-photo
 * question and the lesson-plan question. Each was English (no pt-BR branch, or
 * no language passed at all).
 */
const fs = require('fs');
const path = require('path');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');
const { buildPhotoPrompt } = require('../../bot/shared/services/coaching/classroom-photo/photo-prompt.service');
const { buildLPSelectionList } = require('../../bot/shared/services/coaching/lp-coaching/lp-selection-list.service');

const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

const ENGLISH_WORD = /\b(Yes|No|Select|Upload|Untitled|Grade|Options|Recent|Lesson Plan|Rumi Digital Coach)\b/;

describe('classroom-photo question', () => {
  test('Portuguese body and buttons, even when handed "en"', () => {
    const p = buildPhotoPrompt('cs1', 'en');
    expect(p.body).toMatch(/foto da sua sala de aula/);
    expect(p.buttons.map((b) => b.title)).toEqual(['Sim', 'Não']);
  });
});

describe('lesson-plan question', () => {
  test('no recent plans: Portuguese yes/no', () => {
    const r = buildLPSelectionList('cs1', [], 'en');
    expect(r.body).toMatch(/Você tem um plano de aula/);
    expect(r.buttons.map((b) => b.title)).toEqual(['Sim', 'Não']);
  });

  test('recent plans: every visible string of the list is Portuguese', () => {
    const r = buildLPSelectionList('cs1', [{ id: 'lp1', topic: null, grade: '4', created_at: '2026-12-02T10:00:00Z' }], 'en');
    const L = r.listData;
    const visible = [L.header.text, L.body.text, L.footer.text, L.action.button,
      ...L.action.sections.flatMap((s) => [s.title, ...s.rows.flatMap((row) => [row.title, row.description])])];
    for (const text of visible) expect([text, ENGLISH_WORD.test(text) || looksEnglish(text)]).toEqual([text, false]);
    expect(L.action.sections[0].rows[0].description).toMatch(/4º ano/);
  });
});

describe('recording confirmation', () => {
  test('asks in Portuguese, with Portuguese buttons', async () => {
    jest.resetModules();
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
    jest.doMock('../../bot/shared/services/limits/daily-caps', () => ({ allowOrExplain: jest.fn(async () => true) }));
    const sendInteractiveButtons = jest.fn(async () => true);
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendInteractiveButtons, sendMessage: jest.fn() }));
    const { makeFakeDb } = require('../coaching/fidelity/_fake-db');
    jest.doMock('../../bot/shared/config/supabase', () => makeFakeDb({ users: [{ id: 'u1', first_name: 'Musha', registration_completed: true }], coaching_sessions: [] }));
    const CoachingSessionService = require('../../bot/shared/services/coaching/coaching-session.service');
    await CoachingSessionService.initiateSession('u1', 's1', 'audio1', 'mtx:1', 1260);
    const { body, buttons } = sendInteractiveButtons.mock.calls[0][1];
    expect(body).toMatch(/Recebi uma gravação de áudio de 21 min/);
    expect(buttons.map((b) => b.title)).toEqual(['Sim, analisar', 'Não']);
  });
});

describe('the menu\'s "send your audio" state', () => {
  test('ends when the recording arrives, so later plain messages are answered normally', async () => {
    jest.resetModules();
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
    jest.doMock('../../bot/shared/services/limits/daily-caps', () => ({ allowOrExplain: jest.fn(async () => true) }));
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendInteractiveButtons: jest.fn(async () => true), sendMessage: jest.fn() }));
    const { makeFakeDb } = require('../coaching/fidelity/_fake-db');
    const db = makeFakeDb({
      users: [{ id: 'u1', first_name: 'Musha' }],
      coaching_sessions: [],
      conversations: [
        { id: 'c1', user_id: 'u1', session_id: 's1', current_state: 'AWAITING_CLASSROOM_AUDIO' },
        { id: 'c2', user_id: 'u1', session_id: 'other', current_state: 'AWAITING_CLASSROOM_AUDIO' },
      ],
    });
    jest.doMock('../../bot/shared/config/supabase', () => db);
    const CoachingSessionService = require('../../bot/shared/services/coaching/coaching-session.service');
    await CoachingSessionService.initiateSession('u1', 's1', 'audio1', 'mtx:1', 1260);
    expect(db.tables.conversations.find((c) => c.id === 'c1').current_state).toBeNull();
    expect(db.tables.conversations.find((c) => c.id === 'c2').current_state).toBe('AWAITING_CLASSROOM_AUDIO');
  });
});

describe('progress steps 1 and 2', () => {
  test.each([
    ['transcription-processor.service.js', 1],
    ['analysis-processor.service.js', 2],
  ])('%s passes the session language with step %i', (file, step) => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../bot/shared/services/coaching', file), 'utf8');
    expect(src).toMatch(new RegExp(`sendProgressUpdate\\(from, ${step}, coachingLanguageFor\\(session\\)\\)`));
    expect(src).toMatch(/users!inner\(phone_number, first_name[^)]*preferred_language\)/);
  });
});
