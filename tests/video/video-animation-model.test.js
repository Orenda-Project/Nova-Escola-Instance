'use strict';
/**
 * Kie.ai retired kling/v2-1-pro: every slide failed with "The current model is
 * no longer available". The model is now a setting with a working default, and
 * a clip task that failed is recorded as failed, so a retry starts a fresh task
 * instead of re-polling the dead one (the retry hit the same three task ids).
 * Kie.ai and the database are faked at their boundaries.
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/storage/r2', () => ({
  uploadVideoAsset: jest.fn(async () => 'https://pub-abc123.r2.dev/videos/vr/slide_1.mp4'),
  isPermanentR2Url: (u) => Boolean(u) && u.includes('.r2.dev'),
  toPublicUrl: jest.fn(async (u) => u),
}));

const VideoAnimationService = require('../../bot/shared/services/video/video-animation.service');

function fakeSupabase(task) {
  const updates = [];
  const upserts = [];
  const chain = (result) => {
    const c = { eq: () => c, single: async () => result, then: (res) => res(result) };
    return c;
  };
  return {
    updates,
    upserts,
    from: () => ({
      select: () => chain({ data: task }),
      update: (patch) => { updates.push(patch); return chain({ error: null }); },
      upsert: async (row) => { upserts.push(row); return { error: null }; },
    }),
  };
}

const FAILED_POLL = {
  json: async () => ({ code: 200, data: { state: 'fail', failMsg: 'The current model is no longer available.' } }),
};

const realFetch = global.fetch;
const savedModel = process.env.KIE_VIDEO_MODEL;
let createBodies;
beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.KIE_VIDEO_MODEL;
  createBodies = [];
  global.fetch = jest.fn(async (url, opts) => {
    if (String(url).endsWith('/createTask')) {
      createBodies.push(JSON.parse(opts.body));
      return { json: async () => ({ code: 200, data: { taskId: `new-${createBodies.length}` } }) };
    }
    return FAILED_POLL;
  });
});
afterAll(() => {
  global.fetch = realFetch;
  if (savedModel === undefined) delete process.env.KIE_VIDEO_MODEL; else process.env.KIE_VIDEO_MODEL = savedModel;
});

const run = (supabase) => VideoAnimationService.generateVideoWithTaskPersistence(
  'https://x.invalid/a.png', 'https://x.invalid/b.png', 'p', 10, 'vr-1', 1, supabase,
);

describe('Kie.ai clip model', () => {
  test('defaults to a model Kie.ai still serves, with start and end frames', async () => {
    await expect(run(fakeSupabase(null))).rejects.toThrow(/Task failed/);
    const body = createBodies[0];
    expect(body.model).toBe('kling/v2-5-turbo-image-to-video-pro');
    expect(body.model).not.toBe('kling/v2-1-pro');
    expect(body.input).toMatchObject({ image_url: 'https://x.invalid/a.png', tail_image_url: 'https://x.invalid/b.png', duration: '10' });
  });

  test('KIE_VIDEO_MODEL swaps the model without a code change', async () => {
    process.env.KIE_VIDEO_MODEL = 'kling/some-newer-model';
    await expect(run(fakeSupabase(null))).rejects.toThrow(/Task failed/);
    expect(createBodies[0].model).toBe('kling/some-newer-model');
  });
});

describe('a failed clip task', () => {
  test('is recorded as failed, so the next attempt does not re-poll it', async () => {
    const supabase = fakeSupabase(null);
    await expect(run(supabase)).rejects.toThrow(/Task failed/);
    expect(supabase.updates).toContainEqual(expect.objectContaining({ status: 'failed' }));
  });

  test('a task stored as failed is replaced by a fresh one on retry', async () => {
    const supabase = fakeSupabase({ task_id: 'dead-1', status: 'failed', result_url: null });
    await expect(run(supabase)).rejects.toThrow(/Task failed/);
    expect(createBodies).toHaveLength(1);
    const polled = global.fetch.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('recordInfo'));
    expect(polled.every((u) => u.includes('new-1'))).toBe(true);
  });
});
