'use strict';
/**
 * ExamSessionService — how long a session stays open, and what a burst of
 * photos does to it. Driven against an in-memory exam_check_sessions table.
 *
 *   B1  An abandoned session never expired: days later every message the
 *       teacher sent ("menu", chat, a new exam) was read as exam input. A
 *       session untouched for SESSION_MAX_IDLE_MS is no longer active.
 *   B7  addImage read the row, appended, and wrote it back. Two photos landing
 *       together each read the same list, and one page was lost.
 *   B10 processing_started_at was stamped only for OCR, so a session the
 *       teacher had been answering for 15+ minutes reached 'grading' already
 *       "stale", and the recovery sweep graded it a second time.
 */

const HOUR = 60 * 60 * 1000;

function makeSupabase(rows) {
  return {
    from(table) {
      if (table !== 'exam_check_sessions') throw new Error(`Unexpected table: ${table}`);
      const ctx = { filters: [], openOnly: false, patch: null, insert: null };
      const run = async () => {
        await new Promise((r) => setImmediate(r)); // a database round trip
        if (ctx.insert) {
          const row = { id: `exam-${rows.length + 1}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...ctx.insert };
          rows.push(row);
          return { data: { ...row }, error: null };
        }
        let matched = rows.filter((r) => ctx.filters.every(([c, v]) => r[c] === v));
        if (ctx.openOnly) matched = matched.filter((r) => !['completed', 'cancelled', 'error'].includes(r.status));
        if (ctx.patch) matched.forEach((r) => Object.assign(r, JSON.parse(JSON.stringify(ctx.patch))));
        matched.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
        return matched.length
          ? { data: JSON.parse(JSON.stringify(matched[0])), error: null }
          : { data: null, error: { message: 'no rows' } };
      };
      const b = {
        select: () => b,
        eq: (c, v) => { ctx.filters.push([c, v]); return b; },
        not: () => { ctx.openOnly = true; return b; },
        order: () => b,
        limit: () => b,
        update: (patch) => { ctx.patch = patch; return b; },
        insert: (row) => { ctx.insert = row; return b; },
        single: run,
        then: (resolve, reject) => run().then(resolve, reject),
      };
      return b;
    },
  };
}

function load(rows, cache = new Map()) {
  jest.resetModules();
  jest.doMock('../../bot/shared/config/supabase', () => makeSupabase(rows));
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({
    get: jest.fn(async (k) => cache.get(k) || null),
    setex: jest.fn(async (k, ttl, v) => { cache.set(k, v); return 'OK'; }),
    delete: jest.fn(async (k) => { cache.delete(k); return true; }),
  }));
  return require('../../bot/shared/services/exam-checker/exam-session.service');
}

const ago = (ms) => new Date(Date.now() - ms).toISOString();
const row = (over = {}) => ({
  id: 'exam-old', user_id: 'u1', status: 'collecting_answers', original_images: [],
  created_at: ago(30 * HOUR), updated_at: ago(30 * HOUR), ...over,
});

afterEach(() => jest.resetModules());

describe('B1: an abandoned session expires', () => {
  it('the idle limit is a named 24-hour constant', () => {
    const ExamSessionService = load([]);
    expect(ExamSessionService.SESSION_MAX_IDLE_MS).toBe(24 * HOUR);
  });

  it('getActive ignores a session untouched for more than 24 hours', async () => {
    const ExamSessionService = load([row()]);
    expect(await ExamSessionService.getActive('u1')).toBeNull();
  });

  it('getActive still returns a session touched within 24 hours', async () => {
    const ExamSessionService = load([row({ updated_at: ago(2 * HOUR) })]);
    expect((await ExamSessionService.getActive('u1')).id).toBe('exam-old');
  });

  it('a stale copy in the Redis cache is ignored too', async () => {
    const cache = new Map([['exam_session:u1', JSON.stringify(row())]]);
    const ExamSessionService = load([], cache);
    expect(await ExamSessionService.getActive('u1')).toBeNull();
  });

  it('getOrCreate starts a new session instead of resuming an expired one', async () => {
    const rows = [row()];
    const ExamSessionService = load(rows);
    const session = await ExamSessionService.getOrCreate('u1', '15550001111');
    expect(session.id).not.toBe('exam-old');
    expect(session.status).toBe('collecting_images');
  });
});

describe('B7: photos sent together are all kept', () => {
  it('two concurrent addImage calls keep both pages, numbered 1 and 2', async () => {
    const rows = [row({ status: 'collecting_images', updated_at: ago(0) })];
    const ExamSessionService = load(rows);

    const counts = await Promise.all([
      ExamSessionService.addImage('exam-old', 'file:///p1.jpg'),
      ExamSessionService.addImage('exam-old', 'file:///p2.jpg'),
    ]);

    expect(rows[0].original_images.map((i) => i.url).sort()).toEqual(['file:///p1.jpg', 'file:///p2.jpg']);
    expect(rows[0].original_images.map((i) => i.pageNumber).sort()).toEqual([1, 2]);
    expect(counts.sort()).toEqual([1, 2]);
  });
});

describe('B10: grading is stamped when it starts', () => {
  it('updateStatus("grading") sets processing_started_at to now', async () => {
    const rows = [row({ processing_started_at: ago(40 * 60 * 1000), updated_at: ago(0) })];
    const ExamSessionService = load(rows);

    await ExamSessionService.updateStatus('exam-old', 'grading');

    expect(Date.now() - Date.parse(rows[0].processing_started_at)).toBeLessThan(60 * 1000);
  });
});
