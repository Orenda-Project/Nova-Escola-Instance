'use strict';
/**
 * A teacher answers a reflective question by voice. The speech engine labels
 * the answer 'pt' (or 'en' for a short, mixed answer), and that label used to
 * overwrite the conversation's language and the teacher's preference: the
 * next question was generated for 'pt' (no Brazilian profile, no Portuguese
 * voice) or in English. On a forced deployment the language never changes;
 * elsewhere the label is normalised before it is used.
 */
function load(state) {
  jest.resetModules();
  const updates = [];
  const setUserLanguage = jest.fn(async () => true);
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/config/supabase', () => ({
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { conversation_state: state, user_id: 'u1' }, error: null }) }) }) }),
  }));
  jest.doMock('../../bot/shared/utils/language-cache', () => ({ getUserLanguage: jest.fn(async () => 'pt-BR'), setUserLanguage }));
  jest.doMock('../../bot/shared/services/coaching/coaching-session.service', () => ({
    updateConversationState: jest.fn(async (id, s) => { updates.push(s); }), updateStatus: jest.fn(),
  }));
  const svc = require('../../bot/shared/services/coaching/reflective-conversation.service');
  const next = jest.spyOn(svc, 'conductReflectiveConversation').mockResolvedValue(undefined);
  return { svc, updates, setUserLanguage, next };
}

const STATE = () => ({ current_state: 'REFLECTIVE_QUESTION_1', conversation_language: 'pt-BR', questions: [{ question_number: 1, question: 'Q1?', answer: null }] });
const saved = process.env.FORCED_LANGUAGE;
afterEach(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('the language of a reflective answer', () => {
  test.each(['en', 'pt'])('forced pt-BR: an answer labelled "%s" leaves the conversation in pt-BR', async (label) => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const t = load(STATE());
    await t.svc.handleReflectiveResponse('cs1', 'mtx:1', 'Eu quis valorizar a resposta.', 'voice', label);
    expect(t.updates[0].conversation_language).toBe('pt-BR');
    expect(t.updates[0].questions[0].language).toBe('pt-BR');
    expect(t.setUserLanguage).not.toHaveBeenCalled();
    expect(t.next).toHaveBeenCalledWith('cs1', 'mtx:1', 2);
  });

  test('not forced: an engine label is normalised ("pt" -> "pt-BR"), so nothing changes', async () => {
    delete process.env.FORCED_LANGUAGE;
    const t = load(STATE());
    await t.svc.handleReflectiveResponse('cs1', 'mtx:1', 'Eu quis valorizar a resposta.', 'voice', 'pt');
    expect(t.updates[0].conversation_language).toBe('pt-BR');
    expect(t.setUserLanguage).not.toHaveBeenCalled();
  });
});
