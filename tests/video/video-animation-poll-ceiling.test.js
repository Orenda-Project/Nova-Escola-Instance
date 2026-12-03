'use strict';
/**
 * video-animation.service.js — how long a Kling clip is waited for.
 *
 * The poll ceiling was 60 x 5 s = 5 minutes, but a 10-second Kling 2.1 Pro
 * clip routinely takes longer on Kie.ai, so healthy renders were abandoned as
 * "timed out" and the whole video failed. The ceiling is now
 * VIDEO_ANIMATION_MAX_POLLS (default 150 polls = 12.5 minutes).
 */

function load(env = {}) {
  jest.resetModules();
  delete process.env.VIDEO_ANIMATION_MAX_POLLS;
  Object.assign(process.env, env);
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/storage/r2', () => ({
    uploadVideoAsset: jest.fn().mockResolvedValue('https://acct.r2.cloudflarestorage.com/b/videos/vr/final/slide_1.mp4'),
    isPermanentR2Url: () => true,
    toPublicUrl: (u) => u,
  }));
  const Service = require('../../bot/shared/services/video/video-animation.service');
  jest.spyOn(Service, 'pollForCompletion').mockResolvedValue('https://kie.example/clip.mp4');
  jest.spyOn(Service, 'downloadVideoForAssembly').mockResolvedValue('/tmp/video-generation/vr/slide_1.mp4');
  const supabase = { from: () => ({ update: () => ({ eq: () => ({ eq: () => Promise.resolve({}) }) }) }) };
  return { Service, supabase };
}

const ENV = { ...process.env };
afterEach(() => { jest.resetModules(); process.env = { ...ENV }; });

describe('the Kling poll ceiling', () => {
  test('defaults to 150 polls of 5 s (12.5 minutes)', async () => {
    const { Service, supabase } = load();
    await Service.pollAndCompleteVideo('task-1', 'vr', 1, supabase);
    expect(Service.pollForCompletion).toHaveBeenCalledWith('task-1', 150, 5000);
  });

  test('VIDEO_ANIMATION_MAX_POLLS overrides it', async () => {
    const { Service, supabase } = load({ VIDEO_ANIMATION_MAX_POLLS: '240' });
    await Service.pollAndCompleteVideo('task-1', 'vr', 1, supabase);
    expect(Service.pollForCompletion).toHaveBeenCalledWith('task-1', 240, 5000);
  });

  test('a nonsense value falls back to the default', async () => {
    const { Service, supabase } = load({ VIDEO_ANIMATION_MAX_POLLS: 'lots' });
    await Service.pollAndCompleteVideo('task-1', 'vr', 1, supabase);
    expect(Service.pollForCompletion).toHaveBeenCalledWith('task-1', 150, 5000);
  });
});
