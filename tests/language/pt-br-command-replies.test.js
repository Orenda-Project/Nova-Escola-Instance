'use strict';
/**
 * Every Rumi command, answered in Brazilian Portuguese — EXECUTED through the
 * real handleTextMessage for a pt-BR teacher on a FORCED_LANGUAGE=pt-BR
 * deployment. Each command's direct reply (and any form header/body/button it
 * opens) must contain no English. The far end of each command (menu, quiz,
 * portal, test paper, exam checker...) is mocked here and covered by its own
 * pt-BR suite.
 *
 * (Mock setup below is shared with tests/messaging/bare-command-routing.test.js.)
 *
 * Original harness notes:
 *
 * Element (the Matrix client) treats anything starting with "/" as one of its
 * own client commands, so on Matrix nobody can type "/quiz". For each command
 * in command-words.js this sends the slash form, records everything Rumi did
 * (each outbound send, each destination service it reached), then sends the
 * bare word and expects the very same trace — and a marker proving the trace
 * is that command's own handler, not general chat.
 *
 * Only the network/DB boundary (supabase, redis, the messaging facade, the
 * LLM) and the far end of each command (the service a command hands off to,
 * each with its own suite) are mocked; the routing in between is real.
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

// The messaging facade: every outbound call is recorded in one trace.
const mockTrace = [];
const record = (name, result) => (...args) => { mockTrace.push([name, args]); return Promise.resolve(result); };
jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendMessage: record('wa.sendMessage', true),
  sendInteractiveButtons: record('wa.sendInteractiveButtons', true),
  sendInteractiveMessage: record('wa.sendInteractiveMessage', true),
  sendLanguageSelectionList: record('wa.sendLanguageSelectionList', true),
  // A Flow-capable channel: the picker/form is "sent".
  sendFlow: record('wa.sendFlow', true),
  sendDocument: record('wa.sendDocument', true),
  sendTypingIndicator: jest.fn(),
  markAsRead: jest.fn(),
  startContinuousTypingIndicator: () => ({ stop: jest.fn() }),
}));

const mockDetectIntent = jest.fn(async () => { mockTrace.push(['llm.detectIntent', []]); return { type: 'general' }; });
jest.mock('../../bot/shared/services/openai.service', () => ({
  detectIntent: (...a) => mockDetectIntent(...a),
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
  getUserLanguage: jest.fn().mockResolvedValue('pt-BR'),
  setUserLanguage: jest.fn(),
}));
jest.mock('../../bot/shared/services/feature-registration.service', () => ({
  isPendingName: jest.fn().mockResolvedValue(false),
  checkAndTriggerRegistration: jest.fn(),
  sendNameQuestion: jest.fn(),
  countUserFeatures: jest.fn().mockResolvedValue(0),
  offerRegistration: jest.fn().mockResolvedValue(false),
}));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logError: jest.fn() }));
jest.mock('../../bot/shared/services/region-features.service', () => ({
  isVideoQuizzesEnabled: jest.fn(async () => true),
  getRegionFeatures: jest.fn(async () => ({})),
  isCurriculumLpEnabled: jest.fn(async () => false),
  isPicLpEnabled: jest.fn(async () => false),
}));

// Quiz state: nothing in flight.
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
jest.mock('../../bot/shared/services/quiz/quiz-follow-up.service', () => ({
  getAwaitingState: jest.fn().mockResolvedValue(null),
}));
jest.mock('../../bot/shared/services/quiz/transcript-quiz-offer.service', () => ({
  enabled: jest.fn(() => process.env.TRANSCRIPT_QUIZ_ENABLED === 'true'),
}));
// The lesson-quiz door itself (pure) is real; the list service's IO is not.
jest.mock('../../bot/shared/services/quiz/transcript-quiz-list.service', () => ({
  isQuizCommand: (t) => jest.requireActual('../../bot/shared/services/quiz/quiz-menu-request').isQuizMenuRequest(t),
  consumeTopicReply: jest.fn().mockResolvedValue(false),
}));

// ── the far end of each command ──
jest.mock('../../bot/shared/services/menu.service', () => ({
  sendMenu: record('menu.sendMenu', true),
  _handleLessonPlanningChoice: record('menu.lessonPlanning', true),
  _handleMediaLibraryChoice: jest.fn(),
  _handleClassroomCoachingChoice: jest.fn(),
  checkAwaitingLessonPlanTopic: jest.fn().mockResolvedValue(false),
  clearAwaitingLessonPlanTopic: jest.fn(),
  handleMenuChoice: jest.fn().mockResolvedValue(false),
}));
jest.mock('../../bot/shared/handlers/portal-command.handler', () => ({
  handlePortalCommand: record('portal.handlePortalCommand', ''),
}));
jest.mock('../../bot/shared/services/feature-intro.service', () => ({
  sendFirstUseIntroIfNeeded: record('featureIntro.sendFirstUseIntroIfNeeded', false),
  markFeatureUsed: record('featureIntro.markFeatureUsed', true),
}));
jest.mock('../../bot/shared/services/quiz/quiz-orchestrator.service', () => ({
  initiateQuizRequest: record('quiz.initiateQuizRequest', true),
  handleTopicReply: jest.fn(),
}));
jest.mock('../../bot/shared/services/quiz/quiz-menu-entry.service', () => ({
  openQuizMenu: record('quiz.openQuizMenu', true),
}));
jest.mock('../../bot/shared/services/quiz/providers/topic.provider', () => ({
  startTopicQuiz: record('quiz.startTopicQuiz', true),
}));
jest.mock('../../bot/shared/services/testpaper/testpaper-orchestrator.service', () => ({
  start: record('testpaper.start', true),
  showMyPapers: record('testpaper.showMyPapers', true),
  handleText: jest.fn().mockResolvedValue(false),
}));
jest.mock('../../bot/shared/services/exam-checker', () => ({
  ExamCheckerOrchestrator: {
    getSessionState: jest.fn().mockResolvedValue({ active: false }),
    process: (...args) => { mockTrace.push(['exam.process', args]); return Promise.resolve({ text: 'Send the exam photos.' }); },
  },
  ExamSessionService: {},
}));
jest.mock('../../bot/shared/services/attendance-entry.service', () => {
  const detector = jest.requireActual('../../bot/shared/services/attendance-detector.service');
  return {
    handleInSession: jest.fn().mockResolvedValue(false),
    // The real trigger's decision (the detector), its session start recorded.
    handleTrigger: jest.fn(async ({ user, messageBody }) => {
      if (!user?.id || !detector.detectAttendanceIntent(messageBody).detected) return false;
      mockTrace.push(['attendance.handleTrigger', [messageBody.trim().toLowerCase().replace(/^\//, '').replace(/[.!]+$/, '')]]);
      return true;
    }),
  };
});



const MATRIX = 'mtx:5500000000001';
const TEACHER = {
  id: 'u-teacher', phone_number: '5500000000001', first_name: 'Ana', name: 'Ana', preferred_language: 'pt-BR',
  language_locked: true, registration_completed: true, role: 'teacher',
};
// The exam checker is mocked to answer with this fixed line; it is not Rumi's copy.
const MOCKED_EXAM_REPLY = 'Send the exam photos.';
// English words that never belong in a pt-BR reply (command words like "menu",
// "quiz", "add class", "/observe" are allowed — the bot only recognises them).
const ENGLISH = /\b(the|you|your|you're|please|sorry|what|would|like|try again|later|available|nothing|running|settings|videos|welcome|let's|here's|choose|select|browse|open)\b/i;

let handler;
beforeAll(() => {
  process.env.FORCED_LANGUAGE = 'pt-BR';
  process.env.OBSERVE_ENABLED = 'true';
  handler = require('../../bot/shared/handlers/text-message.handler');
});
afterAll(() => { delete process.env.FORCED_LANGUAGE; });

/** The teacher-visible text of everything Rumi sent. */
function visibleTexts(trace) {
  const out = [];
  for (const [name, args] of trace) {
    if (!name.startsWith('wa.')) continue;
    const payload = args[1];
    if (typeof payload === 'string') out.push(payload);
    else if (payload && typeof payload === 'object') ['header', 'body', 'buttonText', 'footer'].forEach((k) => payload[k] && out.push(String(payload[k])));
  }
  return out.filter((t) => t !== MOCKED_EXAM_REPLY);
}

const { COMMAND_WORDS } = require('../../bot/shared/services/messaging/command-words');

describe('pt-BR command replies', () => {
  test.each([...COMMAND_WORDS, 'paper', 'exam', 'grade'])('/%s replies in Portuguese', async (word) => {
    mockTrace.length = 0;
    global.__TEST_USER__ = { ...TEACHER };
    const body = `/${word}`;
    await handler.handleTextMessage({ id: 'wamid.t', text: { body } }, MATRIX, body, { ...TEACHER });
    await new Promise((r) => setImmediate(r));
    for (const text of visibleTexts(JSON.parse(JSON.stringify(mockTrace)))) {
      expect([body, text.match(ENGLISH)?.[0] || null]).toEqual([body, null]);
    }
  });
});
