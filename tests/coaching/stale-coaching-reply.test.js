'use strict';
/**
 * A teacher answering a reflective question more than an hour later used to be
 * stuck forever: every text message got an English "1 Try again / 2 Start
 * fresh" prompt and nothing ever read the 1 or 2, so the same prompt came
 * back on every reply. Now a reply within STALE_SESSION_HOURS is the answer;
 * past it the teacher is asked (in their language) and the 1/2/3 reply is
 * actually handled. The text handler runs for real; the database, Redis and
 * the outbound send are faked.
 */
const { makeFakeDb } = require('./fidelity/_fake-db');

const FROM = 'mtx:5500000000001';
const USER = { id: 'u1', preferred_language: 'pt-BR', language_preference_locked: true, first_name: 'Musha' };
const HOUR = 3_600_000;

describe('stale-session helpers', () => {
  const S = require('../../bot/shared/services/coaching/stale-coaching-session');

  test('a session quiet for under a day is not stale; over a day it is', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    expect(S.isStale({ updated_at: new Date(now - 20 * HOUR).toISOString() }, now)).toBe(false);
    expect(S.isStale({ updated_at: new Date(now - 25 * HOUR).toISOString() }, now)).toBe(true);
    expect(S.isStale({}, now)).toBe(false);
  });

  test('finds the question still waiting for an answer', () => {
    expect(S.pendingQuestionNumber({ questions: [{ question_number: 1, answer: 'x' }, { question_number: 2, answer: null }] })).toBe(2);
    expect(S.pendingQuestionNumber({ questions: [] })).toBe(1);
    expect(S.pendingQuestionNumber({ questions: [{ question_number: 1, answer: 'x' }] })).toBeNull();
  });

  test('the prompt is in Portuguese for pt-BR teachers', () => {
    expect(S.stalePrompt('pt-BR')).toMatch(/Concluir a sessão/);
    expect(S.stalePrompt('xx')).toMatch(/Complete it/);
  });
});

function load(sessionOver = {}) {
  jest.resetModules();
  const sent = [];
  const redisStore = new Map();
  const handleReflectiveResponse = jest.fn(async () => {});
  const conductReflectiveConversation = jest.fn(async () => {});
  const retryAnalysis = jest.fn(async () => {});
  const db = makeFakeDb({
    users: [{ ...USER, registration_pending_name: false }],
    coaching_sessions: [{
      id: 'cs1', user_id: 'u1', status: 'conducting_conversation', transcript_text: 'Professor: bom dia',
      conversation_state: { current_state: 'REFLECTIVE_QUESTION_1', questions: [{ question_number: 1, question: 'Q1?', answer: null }] },
      created_at: new Date(Date.now() - 30 * HOUR).toISOString(),
      updated_at: new Date(Date.now() - 2 * HOUR).toISOString(),
      ...sessionOver,
    }],
  });
  const rawRedis = {
    get: jest.fn(async (k) => (redisStore.has(k) ? redisStore.get(k) : null)),
    setex: jest.fn(async (k, _ttl, v) => { redisStore.set(k, v); return 'OK'; }),
    del: jest.fn(async (k) => { redisStore.delete(k); return 1; }),
  };
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/config/supabase', () => db);
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({
    startContinuousTypingIndicator: jest.fn(() => ({ stop: jest.fn() })),
    sendMessage: jest.fn(async (to, text) => { sent.push(text); return true; }),
    sendAudio: jest.fn(),
    sendReaction: jest.fn(async () => true),
  }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
    redis: rawRedis,
    get: jest.fn(async () => null),
    set: jest.fn(async () => true),
    delete: jest.fn(async () => true),
    setex: rawRedis.setex,
  }));
  jest.doMock('../../bot/shared/services/quiz/quiz-session.service', () => ({
    getPostQuizState: jest.fn(async () => null), getActiveState: jest.fn(async () => null),
  }));
  jest.doMock('../../bot/shared/database/bot-helpers', () => ({
    getOrCreateUser: jest.fn(), getOrCreateUserByChannel: jest.fn(),
    getOrCreateSession: jest.fn(async () => 'session-1'),
    updateSessionType: jest.fn(), storeConversation: jest.fn(), storeLessonPlan: jest.fn(),
  }));
  jest.doMock('../../bot/shared/services/coaching-orchestrator.service', () => ({ handleReflectiveResponse, retryAnalysis }));
  jest.doMock('../../bot/shared/services/coaching/reflective-conversation.service', () => ({ conductReflectiveConversation }));
  const { handleTextMessage } = require('../../bot/shared/handlers/text-message.handler');
  return { handleTextMessage, sent, db, redisStore, handleReflectiveResponse, conductReflectiveConversation, retryAnalysis };
}

// The real handler loads the bot's own packages, which the root CI pass runs before bot/ installs.
const botDepsInstalled = require('fs').existsSync(require('path').resolve(__dirname, '../../bot/node_modules'));
const describeWithBotDeps = botDepsInstalled ? describe : describe.skip;

describeWithBotDeps('a text reply to a reflective question, through the real text handler', () => {
  // As on the Nova Escola deployment: every teacher is in Brazilian Portuguese.
  const savedForced = process.env.FORCED_LANGUAGE;
  beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
  afterEach(() => { if (savedForced === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = savedForced; });

  test('two hours later, the reply is the answer (no recovery prompt)', async () => {
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, 'Eu quis valorizar a resposta dela.', USER);
    expect(t.handleReflectiveResponse).toHaveBeenCalledWith('cs1', FROM, 'Eu quis valorizar a resposta dela.', 'text', 'pt-BR');
    expect(t.sent.join('\n')).not.toMatch(/didn't complete properly|Concluir a sessão/);
  });

  test('over a day later, the teacher is asked in Portuguese, and "1" asks the waiting question again', async () => {
    const t = load({ updated_at: new Date(Date.now() - 26 * HOUR).toISOString() });

    await t.handleTextMessage({ id: 'm1' }, FROM, 'oi', USER);
    expect(t.sent[t.sent.length - 1]).toMatch(/Concluir a sessão/);
    expect(t.handleReflectiveResponse).not.toHaveBeenCalled();

    await t.handleTextMessage({ id: 'm2' }, FROM, '1', USER);
    expect(t.conductReflectiveConversation).toHaveBeenCalledWith('cs1', FROM, 1);
    expect(t.retryAnalysis).not.toHaveBeenCalled();
    expect(t.redisStore.size).toBe(0);
  });

  test('"2" after the prompt closes the old session and does not repeat the prompt', async () => {
    const t = load({ updated_at: new Date(Date.now() - 26 * HOUR).toISOString() });
    await t.handleTextMessage({ id: 'm1' }, FROM, 'oi', USER);
    const prompts = t.sent.length;

    await t.handleTextMessage({ id: 'm2' }, FROM, '2', USER);
    expect(t.db.tables.coaching_sessions[0].status).toBe('failed');
    expect(t.sent.length).toBe(prompts + 1);
    expect(t.sent[t.sent.length - 1]).toMatch(/começar do zero/);
  });
});

/**
 * A command is never the answer to a reflective question. "/lessonplan" sent
 * while question 1 was open was saved as the answer and question 2 came back
 * as a voice note; "menu" was swallowed the same way. And when a command opens
 * its own flow (lessonplan asks for a topic), the reply to THAT question
 * belongs to it, not to the coaching session still waiting in the background.
 */
describeWithBotDeps('a command while a reflective question is waiting', () => {
  const savedForced = process.env.FORCED_LANGUAGE;
  beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
  afterEach(() => { if (savedForced === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = savedForced; });
  const LP_TOPIC_KEY = 'user:u1:awaiting_lesson_plan_topic';

  test.each(['lessonplan', '/lessonplan', 'lesson plan'])('"%s" asks for the topic and is not saved as the answer', async (body) => {
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, body, USER);
    expect(t.handleReflectiveResponse).not.toHaveBeenCalled();
    expect(t.sent[t.sent.length - 1]).toMatch(/Sobre qual tema/);
    expect(t.redisStore.has(LP_TOPIC_KEY)).toBe(true);
  });

  test('the topic sent next goes to the lesson plan, not to the coaching question', async () => {
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, 'lessonplan', USER);
    await t.handleTextMessage({ id: 'm2' }, FROM, 'Frações para o 5º ano', USER);
    expect(t.handleReflectiveResponse).not.toHaveBeenCalled();
    expect(t.redisStore.has(LP_TOPIC_KEY)).toBe(false);
  });

  test('the topic reply is acknowledged in Portuguese even when the menu state says "en"', async () => {
    const savedGamma = process.env.GAMMA_API_KEY;
    process.env.GAMMA_API_KEY = 'test-gamma-key'; // lesson plans are on only when Gamma is configured
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, 'lessonplan', USER);
    const saved = JSON.parse(t.redisStore.get(LP_TOPIC_KEY));
    t.redisStore.set(LP_TOPIC_KEY, JSON.stringify({ ...saved, language: 'en' }));
    await t.handleTextMessage({ id: 'm2' }, FROM, 'Frações para o 4º ano', USER);
    expect(t.sent.join('\n')).toMatch(/Estou preparando um plano de aula detalhado para você/);
    expect(t.sent.join('\n')).not.toMatch(/I'm preparing|cinco etapas/);
    if (savedGamma === undefined) delete process.env.GAMMA_API_KEY; else process.env.GAMMA_API_KEY = savedGamma;
  });

  test.each(['/menu', 'menu'])('"%s" is not saved as the answer', async (body) => {
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, body, USER);
    expect(t.handleReflectiveResponse).not.toHaveBeenCalled();
  });

  test('over a day later, a command runs without the unfinished-session prompt', async () => {
    const t = load({ updated_at: new Date(Date.now() - 26 * HOUR).toISOString() });
    await t.handleTextMessage({ id: 'm1' }, FROM, 'lessonplan', USER);
    expect(t.sent.join('\n')).not.toMatch(/Concluir a sessão/);
    expect(t.sent[t.sent.length - 1]).toMatch(/Sobre qual tema/);
  });

  test('a command while the 1/2/3 choice is open runs instead of "reply 1, 2 or 3"', async () => {
    const t = load({ updated_at: new Date(Date.now() - 26 * HOUR).toISOString() });
    await t.handleTextMessage({ id: 'm1' }, FROM, 'oi', USER);
    await t.handleTextMessage({ id: 'm2' }, FROM, 'lessonplan', USER);
    expect(t.sent[t.sent.length - 1]).toMatch(/Sobre qual tema/);
    expect(t.sent.join('\n')).not.toMatch(/responda com \*1\*/i);
  });

  test('after the command, a plain reply still answers the question', async () => {
    const t = load();
    await t.handleTextMessage({ id: 'm1' }, FROM, 'menu', USER);
    await t.handleTextMessage({ id: 'm2' }, FROM, 'Eu quis valorizar a resposta dela.', USER);
    expect(t.handleReflectiveResponse).toHaveBeenCalledWith('cs1', FROM, 'Eu quis valorizar a resposta dela.', 'text', 'pt-BR');
  });
});
