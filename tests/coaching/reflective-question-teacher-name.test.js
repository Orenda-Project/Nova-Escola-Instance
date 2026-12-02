'use strict';
/**
 * The reflective questions address the teacher by first name. The name used to
 * be read from analysis_data.teacherFirstName, which nothing ever writes, so
 * the question chain always got '' — and the prompt filled the gap with its
 * example name, so every teacher was called "Afshan".
 */
const { makeFakeDb } = require('./fidelity/_fake-db');

let mockDb;
const mockV12 = jest.fn(async () => 'Musha, uma pergunta?');
jest.mock('jsonrepair', () => ({ jsonrepair: (s) => s }), { virtual: true });
jest.mock('../../bot/shared/config/supabase', () => new Proxy({}, { get: (_t, k) => mockDb[k] }));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../bot/shared/services/gpt5-mini.service', () => ({ _generateReflectiveQuestionV12: (...a) => mockV12(...a) }));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({ sendAudio: jest.fn(async () => true), sendMessage: jest.fn(async () => true) }));
jest.mock('../../bot/shared/services/elevenlabs.service', () => ({ generateSpeechForLanguage: jest.fn() }));
jest.mock('../../bot/shared/services/tts', () => ({ synthesize: jest.fn(async () => ({ provider: 'soniox', ok: true })) }));
jest.mock('../../bot/shared/services/tts/deliver', () => ({ deliverTts: jest.fn(async () => true) }));
jest.mock('../../bot/shared/utils/language-cache', () => ({ getUserLanguage: jest.fn(async () => 'pt-BR'), setUserLanguage: jest.fn() }));
jest.mock('../../bot/shared/services/coaching/coaching-session.service', () => ({
  updateConversationState: jest.fn(async () => {}), updateStatus: jest.fn(async () => {}),
}));

const ReflectiveConversationService = require('../../bot/shared/services/coaching/reflective-conversation.service');
const { buildQuestionPrompt } = require('../../bot/shared/services/coaching/reflective-questions/question-prompt');
const { resolveProfile } = require('../../bot/shared/services/coaching/reflective-questions/language-profiles');

const CORPUS = { lesson_throughline: 'fractions with pizza', moments: [] };

function seed(analysisData) {
  mockDb = makeFakeDb({
    coaching_sessions: [{
      id: 's1', user_id: 'u1', transcript_text: 'Professor: bom dia', conversation_state: {},
      analysis_data: analysisData, users: { first_name: 'Musha' },
    }],
  });
}

beforeEach(() => mockV12.mockClear());

describe('reflective question · teacher name', () => {
  test('uses the teacher\'s first name from the users row', async () => {
    seed({ reflective_corpus: CORPUS });
    await ReflectiveConversationService.conductReflectiveConversation('s1', 'mtx:1', 1);
    expect(mockV12).toHaveBeenCalledTimes(1);
    expect(mockV12.mock.calls[0][4]).toBe('Musha');
  });

  test('a name already stored in analysis_data still wins', async () => {
    seed({ reflective_corpus: CORPUS, teacherFirstName: 'Ana' });
    await ReflectiveConversationService.conductReflectiveConversation('s1', 'mtx:1', 1);
    expect(mockV12.mock.calls[0][4]).toBe('Ana');
  });
});

describe('reflective question prompt · no invented name', () => {
  const profile = resolveProfile('pt-BR');

  test('without a name, the prompt names nobody', () => {
    for (const q of [1, 2, 3]) {
      expect(buildQuestionPrompt(q, CORPUS, profile, '')).not.toMatch(/Afshan/);
    }
  });

  test('with a name, the prompt addresses the teacher by it', () => {
    const prompt = buildQuestionPrompt(1, CORPUS, profile, 'Musha');
    expect(prompt).toMatch(/"Musha"/);
    expect(prompt).not.toMatch(/Afshan/);
  });
});
