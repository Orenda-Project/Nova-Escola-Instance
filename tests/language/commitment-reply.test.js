'use strict';
/**
 * "Topa experimentar isso na sua próxima aula?" — Sim / Talvez depois / Não é
 * pra mim. No handler existed for these buttons, so the teacher's answer met
 * silence ("Unknown button ID"). Now each is acknowledged in the teacher's
 * language and kept on the card the session stored.
 */
const { makeFakeDb } = require('../coaching/fidelity/_fake-db');

function load(rows) {
  jest.resetModules();
  const sent = [];
  const db = makeFakeDb({ coaching_sessions: rows });
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn() }));
  jest.doMock('../../bot/shared/config/supabase', () => db);
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn(async (to, t) => { sent.push(t); return true; }) }));
  const svc = require('../../bot/shared/services/coaching/coaching-card/commitment-reply.service');
  return { svc, sent, db };
}

const USER = { id: 'u1', preferred_language: 'pt-BR' };
const ROW = { id: 'cs1', user_id: 'u1', prioritized_action: { action: 'Na próxima aula...' } };
const saved = process.env.FORCED_LANGUAGE;
beforeEach(() => { process.env.FORCED_LANGUAGE = 'pt-BR'; });
afterAll(() => { if (saved === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = saved; });

describe('commitment buttons', () => {
  test.each([
    ['card_yes_cs1', 'yes', /Que bom/],
    ['card_later_cs1', 'later', /Sem pressa/],
    ['card_no_cs1', 'no', /Tudo bem/],
  ])('%s is acknowledged in Portuguese and kept on the card', async (id, choice, rx) => {
    const t = load([{ ...ROW }]);
    expect(await t.svc.handleCommitmentReply(USER, 'mtx:1', id)).toBe(true);
    expect(t.sent[0]).toMatch(rx);
    expect(t.db.tables.coaching_sessions[0].prioritized_action).toEqual(expect.objectContaining({ action: 'Na próxima aula...', commitment_response: choice }));
  });

  test("another teacher's session is not touched, but the tap is still answered", async () => {
    const t = load([{ ...ROW, user_id: 'someone-else' }]);
    expect(await t.svc.handleCommitmentReply(USER, 'mtx:1', 'card_yes_cs1')).toBe(true);
    expect(t.db.tables.coaching_sessions[0].prioritized_action.commitment_response).toBeUndefined();
    expect(t.sent).toHaveLength(1);
  });

  test('other buttons are not claimed', async () => {
    const t = load([]);
    expect(await t.svc.handleCommitmentReply(USER, 'mtx:1', 'photo_yes_cs1')).toBe(false);
  });
});
