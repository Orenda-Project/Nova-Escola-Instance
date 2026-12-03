'use strict';
/**
 * An open exam session must not swallow the teacher's other messages —
 * EXECUTED through the real handleTextMessage and the real orchestrator.
 *
 *   B1  The exam check runs before /menu, so with a session open "menu" (a
 *       bare command word, the only kind Element can send) was read as exam
 *       input — during the answer key it was SAVED AS THE ANSWER. A command
 *       now passes through, and a new "Correção de provas" (/checkexam)
 *       mid-session starts a clean session instead of being an answer.
 *   B2  Element eats "/cancel", and a bare "cancel" during the answer key is
 *       the answer, so a Matrix teacher had no way out. "cancelar correção"
 *       always cancels; "cancelar" / "cancela" / "parar" cancel elsewhere.
 *       The pt-BR prompts say so, and stop offering a voice note nobody routes.
 *   Portuguese trigger phrases open a session; a Portuguese question stays chat.
 *
 * Mocked: the boundaries and an in-memory exam session store (same harness as
 * exam-question-is-chat.test.js).
 */

jest.mock('jsonrepair', () => ({ jsonrepair: (s) => s }), { virtual: true });
const { mockBotDependency } = require('../_helpers/mock-bot-dependency');
mockBotDependency('aws-sdk', () => ({ config: { update: () => {} }, SQS: function SQS() {} }));
jest.mock('pdfkit', () => ({}), { virtual: true });
jest.mock('uuid', () => ({ v4: () => 'stub-uuid' }), { virtual: true });

jest.mock('../../bot/shared/config/supabase', () => {
  const chain = () => {
    const b = {
      select: () => b, eq: () => b, neq: () => b, in: () => b, is: () => b, not: () => b, gte: () => b,
      lte: () => b, order: () => b, limit: () => b, update: () => b, insert: () => b, upsert: () => b,
      delete: () => b, gt: () => b, lt: () => b, ilike: () => b, or: () => b, range: () => b,
      single: () => Promise.resolve({ data: null, error: null }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      then: (resolve) => resolve({ data: [], error: null }),
    };
    return b;
  };
  return { from: jest.fn(() => chain()), rpc: jest.fn().mockResolvedValue({ data: null, error: null }) };
});

jest.mock('../../bot/shared/services/cache/railway-redis.service', () => ({
  redis: { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn() },
  isAvailable: () => true,
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  setNX: jest.fn().mockResolvedValue(true),
  delete: jest.fn().mockResolvedValue(true),
  del: jest.fn().mockResolvedValue(true),
  getJSON: jest.fn().mockResolvedValue(null),
  setJSON: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendMessage: jest.fn(async () => true),
  sendInteractiveButtons: jest.fn(async () => true),
  sendInteractiveMessage: jest.fn(async () => true),
  sendLanguageSelectionList: jest.fn(async () => true),
  sendFlow: jest.fn(async () => true),
  sendDocument: jest.fn(async () => true),
  sendTypingIndicator: jest.fn(),
  markAsRead: jest.fn(),
  startContinuousTypingIndicator: () => ({ stop: jest.fn() }),
}));

jest.mock('../../bot/shared/services/openai.service', () => ({
  detectIntent: jest.fn(async () => ({ type: 'general' })),
  getResponseWithFormat: jest.fn().mockResolvedValue('a warm answer'),
  generateResponse: jest.fn().mockResolvedValue('ok'),
  createChatCompletion: jest.fn().mockResolvedValue({ choices: [{ message: { content: 'ok' } }] }),
}));

jest.mock('../../bot/shared/database/bot-helpers', () => ({
  getOrCreateUser: jest.fn(async () => global.__TEST_USER__),
  getOrCreateUserByChannel: jest.fn(async () => global.__TEST_USER__),
  getOrCreateSession: jest.fn().mockResolvedValue('sess-1'),
  updateSessionType: jest.fn(),
  storeConversation: jest.fn(),
  storeLessonPlan: jest.fn(),
  getConversationHistory: jest.fn().mockResolvedValue([]),
}));
jest.mock('../../bot/shared/utils/language-cache', () => ({
  getUserLanguage: jest.fn().mockResolvedValue('en'),
  setUserLanguage: jest.fn(),
}));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logError: jest.fn() }));
jest.mock('../../bot/shared/services/region-features.service', () => ({
  isVideoQuizzesEnabled: jest.fn(async () => true),
  getRegionFeatures: jest.fn(async () => ({})),
  isCurriculumLpEnabled: jest.fn(async () => false),
  isPicLpEnabled: jest.fn(async () => false),
}));
jest.mock('../../bot/shared/services/quiz/quiz-session.service', () => ({
  getPostQuizState: jest.fn().mockResolvedValue(null),
  getActiveState: jest.fn().mockResolvedValue(null),
}));
jest.mock('../../bot/shared/services/quiz/video-quiz.service', () => ({
  answerTypedLetter: jest.fn().mockResolvedValue(false),
  stopTyped: jest.fn().mockResolvedValue(false),
}));
jest.mock('../../bot/shared/services/quiz/video-quiz-share.service', () => ({
  parseShareCode: jest.fn(() => null),
  consumeJoinReply: jest.fn().mockResolvedValue(false),
}));
jest.mock('../../bot/shared/services/testpaper/testpaper-orchestrator.service', () => ({
  start: jest.fn(),
  showMyPapers: jest.fn(),
  handleText: jest.fn().mockResolvedValue(false),
}));

// In-memory exam session store: one row per user, same shape as exam_check_sessions.
const mockStore = { sessions: new Map(), nextId: 1 };
const mockActive = (userId) => {
  const s = mockStore.sessions.get(userId);
  return s && !['completed', 'cancelled', 'error'].includes(s.status) ? s : null;
};
const mockFindById = (id) => [...mockStore.sessions.values()].find((s) => s.id === id) || null;
jest.mock('../../bot/shared/services/exam-checker/exam-session.service', () => ({
  getActive: jest.fn(async (userId) => mockActive(userId)),
  getOrCreate: jest.fn(async (userId, from) => {
    const existing = mockActive(userId);
    if (existing) return existing;
    const created = {
      id: `exam-session-${mockStore.nextId++}`,
      user_id: userId,
      status: 'collecting_images',
      original_images: [],
      recipient_identifier: from || null,
    };
    mockStore.sessions.set(userId, created);
    return created;
  }),
  getById: jest.fn(async (id) => mockFindById(id)),
  updateStatus: jest.fn(async (id, status) => {
    const s = mockFindById(id);
    s.status = status;
    return s;
  }),
  update: jest.fn(async (id, patch) => Object.assign(mockFindById(id), patch)),
  addAnswer: jest.fn(async (id, questionId, answer) => {
    const s = mockFindById(id);
    const scheme = s.marking_scheme || { questions: [], totalMarks: 0 };
    scheme.questions.push({ id: questionId, answer: answer.answer, marks: 1 });
    scheme.totalMarks += 1;
    s.marking_scheme = scheme;
  }),
}));

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const OpenAIService = require('../../bot/shared/services/openai.service');
const BotHelpers = require('../../bot/shared/database/bot-helpers');
const FeatureRegistrationService = require('../../bot/shared/services/feature-registration.service');
const { handleTextMessage } = require('../../bot/shared/handlers/text-message.handler');

const FROM = '15550100002';
const TEACHER = {
  id: 'u-teacher', phone_number: FROM, first_name: 'Asha', name: 'Asha',
  preferred_language: 'en', registration_completed: true, role: 'teacher',
};

const session = () => mockStore.sessions.get(TEACHER.id);
const sent = () => [
  ...WhatsAppService.sendMessage.mock.calls.map((c) => String(c[1])),
  ...WhatsAppService.sendInteractiveMessage.mock.calls.map((c) => JSON.stringify(c[1])),
].join('\n');
const storedRoles = () => BotHelpers.storeConversation.mock.calls.map((c) => c[1]);

async function send(body) {
  global.__TEST_USER__ = { ...TEACHER };
  await handleTextMessage({ id: 'wamid.test', text: { body } }, FROM, body, { ...TEACHER });
  await new Promise((r) => setImmediate(r));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.sessions.clear();
  mockStore.nextId = 1;
  delete process.env.EXAM_CHECKER_ENABLED;
  jest.spyOn(FeatureRegistrationService, 'isPendingName').mockResolvedValue(false);
});

afterEach(() => jest.restoreAllMocks());

const MenuService = require('../../bot/shared/services/menu.service');
const { handleExamText } = require('../../bot/shared/handlers/exam-checker.handler');

const SAVED_FORCED = process.env.FORCED_LANGUAGE;
afterEach(() => {
  if (SAVED_FORCED === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = SAVED_FORCED;
});

// The store is keyed by user, so a new session replaces this row in it: keep a
// handle on the row itself.
let answerKeyRow = null;
const answerKeySession = () => answerKeyRow;
const openAnswerKey = () => {
  answerKeyRow = {
    id: 'exam-session-answers',
    user_id: TEACHER.id,
    status: 'collecting_answers',
    original_images: [{ url: 'https://files.example.test/p1.jpg', pageNumber: 1 }],
    detected_questions: [
      { id: 'Q1', type: 'short_answer', text: 'Capital of Brazil?' },
      { id: 'Q2', type: 'short_answer', text: 'Name a primary colour.' },
    ],
    marking_scheme: { questions: [], totalMarks: 0 },
  };
  mockStore.sessions.set(TEACHER.id, answerKeyRow);
};

describe('B1: a command passes through an open session', () => {
  beforeEach(() => {
    jest.spyOn(MenuService, 'sendMenu').mockResolvedValue(undefined);
    jest.spyOn(MenuService, 'checkAwaitingLessonPlanTopic').mockResolvedValue(null);
  });

  test('"menu" during the answer key shows the menu and is not saved as an answer', async () => {
    openAnswerKey();

    await send('menu');

    expect(MenuService.sendMenu).toHaveBeenCalledTimes(1);
    expect(answerKeySession().marking_scheme.questions).toEqual([]);
    expect(sent()).not.toMatch(/Q2:/);
  });

  test('after "menu" the next chat is ordinary chat, not the next answer', async () => {
    openAnswerKey();

    await send('menu');
    await send('fractions for grade 4 please');

    expect(answerKeySession().marking_scheme.questions).toEqual([]);
    expect(OpenAIService.getResponseWithFormat).toHaveBeenCalled();
  });
});

describe('B1: "Correção de provas" mid-session starts again cleanly', () => {
  test('the menu entry (/checkexam) during the answer key cancels the old session and asks for photos', async () => {
    openAnswerKey();

    const result = await handleExamText({ id: null, text: { body: '/checkexam' } }, FROM, { ...TEACHER });

    expect(result).toEqual({ handled: true });
    expect(answerKeySession().status).toBe('cancelled');
    expect(answerKeySession().marking_scheme.questions).toEqual([]);
    expect(session().status).toBe('collecting_images');
    expect(session().id).not.toBe('exam-session-answers');
    expect(sent()).toMatch(/Send photos of student exams/);
  });
});

describe('B2: Portuguese ways out', () => {
  test.each(['cancelar correção', 'Cancelar correção!', 'cancelar correcao'])(
    '"%s" ends the answer key', async (body) => {
      openAnswerKey();

      await send(body);

      expect(answerKeySession().status).toBe('cancelled');
      expect(answerKeySession().marking_scheme.questions).toEqual([]);
    }
  );

  test('a bare "cancelar" during the answer key is still the answer', async () => {
    openAnswerKey();

    await send('cancelar');

    expect(answerKeySession().status).toBe('collecting_answers');
    expect(answerKeySession().marking_scheme.questions).toEqual([{ id: 'Q1', answer: 'cancelar', marks: 1 }]);
  });

  test.each(['cancelar', 'Cancela', 'parar', 'cancelar correção'])('"%s" cancels outside the answer key', async (body) => {
    mockStore.sessions.set(TEACHER.id, {
      id: 'exam-session-open', user_id: TEACHER.id, status: 'confirming_scheme',
      original_images: [{ url: 'https://files.example.test/p1.jpg', pageNumber: 1 }],
    });

    await send(body);

    expect(session().status).toBe('cancelled');
  });

  test('pt-BR: the answer prompt says "cancelar correção", never /cancel or a voice note', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    openAnswerKey();

    await send('Brasília');

    const prompt = sent();
    expect(prompt).toMatch(/Q2: Name a primary colour/);
    expect(prompt).toContain('cancelar correção');
    expect(prompt).not.toMatch(/\/cancel/);
    expect(prompt).not.toMatch(/voz|🎤/);
  });
});

describe('Portuguese trigger phrases', () => {
  test.each(['corrigir provas', 'Corrigir prova', 'corrigir as provas', 'correção de provas', 'correcao de prova',
    'corrigir avaliações', 'corrigir atividades'])('"%s" opens a session', async (body) => {
    await send(body);

    expect(session().status).toBe('collecting_images');
    expect(OpenAIService.getResponseWithFormat).not.toHaveBeenCalled();
  });

  test.each(['como corrigir provas', 'qual a melhor forma de corrigir provas', 'por que corrigir provas',
    'o que é correção de provas', 'quando corrigir provas'])('"%s" is ordinary chat', async (body) => {
    await send(body);

    expect(session()).toBeUndefined();
    expect(OpenAIService.getResponseWithFormat).toHaveBeenCalledTimes(1);
  });
});
