'use strict';
/**
 * video-generation.worker.js — what the teacher sees when a generation fails.
 *
 * The worker used to apologise only once retry_count reached MAX_RETRIES and
 * then re-throw, relying on the queue to redeliver the job for the second
 * attempt. SQS does redeliver; the BullMQ driver (manual pull mode) does not,
 * so on QUEUE_DRIVER=bullmq the first failure was the last thing that ever
 * happened: no retry, no apology, the teacher waited forever.
 *
 * Now the worker owns its retries: the first failure re-queues a resume job
 * itself (with a distinct dedup nonce so the queue does not drop it as a
 * duplicate of the job still being processed), and the final failure always
 * ends with ONE apology in the teacher's language. Neither path re-throws, so
 * no queue redelivery can run the pipeline (or apologise) a second time.
 *
 * Also pinned: the "Did You Know?" fun-fact heading is localized (a pt-BR
 * teacher never sees English) and is sent once per request even when a retry
 * re-runs the animation step.
 */

const PT_APOLOGY = 'Desculpe, houve um erro ao gerar o seu vídeo. Tente de novo mais tarde.';

function load({ row = {}, redisGet = async () => null, queueVideoJob = jest.fn().mockResolvedValue('msg-2') } = {}) {
  jest.resetModules();
  const updates = [];
  const requestRow = { status: 'processing', retry_count: 0, current_step: 0, ...row };
  const supabase = {
    from: jest.fn(() => {
      const b = {
        select: () => b,
        eq: () => b,
        single: () => Promise.resolve({ data: requestRow, error: null }),
        update: (u) => { updates.push(u); return { eq: () => Promise.resolve({ data: null, error: null }) }; },
      };
      return b;
    }),
  };
  const redis = { get: jest.fn(redisGet), setex: jest.fn().mockResolvedValue('OK') };
  const whatsapp = { sendMessage: jest.fn().mockResolvedValue(true) };
  const script = { generateScript: jest.fn(), applyStyleToPrompts: (slides) => slides };
  const assembly = { generateAndSendPDF: jest.fn().mockResolvedValue(null), assembleAndDeliver: jest.fn() };
  const animation = { generateVideos: jest.fn() };
  const images = { generateImages: jest.fn() };

  jest.doMock('../../bot/shared/config/supabase', () => supabase);
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => redis);
  jest.doMock('../../bot/shared/services/whatsapp.service', () => whatsapp);
  jest.doMock('../../bot/shared/services/video/video-session.service', () => ({ sendProgressUpdate: jest.fn() }));
  jest.doMock('../../bot/shared/services/video/video-script.service', () => script);
  jest.doMock('../../bot/shared/services/video/video-image.service', () => images);
  jest.doMock('../../bot/shared/services/video/video-animation.service', () => animation);
  jest.doMock('../../bot/shared/services/video/video-assembly.service', () => assembly);
  jest.doMock('../../bot/shared/services/feature-registration.service', () => ({ checkAndTriggerRegistration: jest.fn() }));
  jest.doMock('../../bot/shared/services/queue', () => ({ queueVideoJob }));

  const Worker = require('../../bot/workers/video-generation.worker');
  return { Worker, updates, redis, whatsapp, script, assembly, animation, images, queueVideoJob };
}

const JOB = {
  videoRequestId: 'vr-1', userId: 'u-1', from: 'mtx:teacher-1', topic: 'Pré-história',
  language: 'pt-BR', sessionId: 's-1', customization: null, style: 'cartoon',
};

afterEach(() => { jest.resetModules(); jest.useRealTimers(); });

describe('a failed video generation', () => {
  test('first failure: re-queues a resume job itself, says nothing yet, and does not throw', async () => {
    const { Worker, script, queueVideoJob, whatsapp, updates } = load({ row: { retry_count: 0 } });
    script.generateScript.mockRejectedValue(new Error('LLM down'));

    await expect(Worker.process(JOB)).resolves.toBeUndefined();

    expect(queueVideoJob).toHaveBeenCalledTimes(1);
    const [id, jobType, payload] = queueVideoJob.mock.calls[0];
    expect(id).toBe('vr-1');
    expect(jobType).toBe('video_generation');
    expect(payload).toMatchObject({ videoRequestId: 'vr-1', from: 'mtx:teacher-1', language: 'pt-BR', style: 'cartoon' });
    expect(payload.dedupNonce).toBeTruthy();
    expect(whatsapp.sendMessage).not.toHaveBeenCalled();
    expect(updates.find((u) => u.retry_count === 1)).toMatchObject({ status: 'pending' });
  });

  test('final failure: ONE apology in pt-BR to the teacher, status failed, no re-queue, no throw', async () => {
    const { Worker, script, queueVideoJob, whatsapp, updates } = load({ row: { retry_count: 1 } });
    script.generateScript.mockRejectedValue(new Error('LLM down again'));

    await expect(Worker.process(JOB)).resolves.toBeUndefined();

    expect(queueVideoJob).not.toHaveBeenCalled();
    expect(whatsapp.sendMessage).toHaveBeenCalledTimes(1);
    expect(whatsapp.sendMessage).toHaveBeenCalledWith('mtx:teacher-1', PT_APOLOGY);
    expect(updates.find((u) => u.retry_count === 2)).toMatchObject({ status: 'failed' });
  });

  test('a re-queue that fails ends in the apology instead of silence', async () => {
    const queueVideoJob = jest.fn().mockRejectedValue(new Error('Redis down'));
    const { Worker, script, whatsapp, updates } = load({ row: { retry_count: 0 }, queueVideoJob });
    script.generateScript.mockRejectedValue(new Error('LLM down'));

    await Worker.process(JOB);

    expect(whatsapp.sendMessage).toHaveBeenCalledWith('mtx:teacher-1', PT_APOLOGY);
    expect(updates.find((u) => u.retry_count === 1)).toMatchObject({ status: 'failed' });
  });

  test('a Redis outage on the dedup check still apologises (fail open)', async () => {
    const { Worker, script, whatsapp } = load({
      row: { retry_count: 1 },
      redisGet: async () => { throw new Error('ECONNREFUSED'); },
    });
    script.generateScript.mockRejectedValue(new Error('boom'));

    await Worker.process(JOB);

    expect(whatsapp.sendMessage).toHaveBeenCalledWith('mtx:teacher-1', PT_APOLOGY);
  });

  test('an apology already sent for this request is not sent twice', async () => {
    const { Worker, script, whatsapp } = load({ row: { retry_count: 1 }, redisGet: async () => 'true' });
    script.generateScript.mockRejectedValue(new Error('boom'));

    await Worker.process(JOB);

    expect(whatsapp.sendMessage).not.toHaveBeenCalled();
  });

  test('a delivery failure (assembly throws) never marks the request completed', async () => {
    const { Worker, script, images, animation, assembly, updates } = load({ row: { retry_count: 1 } });
    script.generateScript.mockResolvedValue({ slides: [{}], audioPaths: ['/tmp/a.mp3'], audioDurations: [8], funFacts: [] });
    images.generateImages.mockResolvedValue([{ slideId: 1, startUrl: 's', endUrl: 'e' }]);
    animation.generateVideos.mockResolvedValue(['/tmp/v.mp4']);
    assembly.assembleAndDeliver.mockRejectedValue(new Error('Video delivery failed'));

    await Worker.process(JOB);

    expect(updates.some((u) => u.status === 'completed')).toBe(false);
    expect(updates.some((u) => u.status === 'failed')).toBe(true);
  });
});

describe('fun facts while the video renders', () => {
  test('the heading is localized for pt-BR — never "Did You Know?"', async () => {
    const { Worker, whatsapp } = load();
    await Worker.sendFunFacts('mtx:teacher-1', ['O Brasil tem 26 estados.'], 'vr-1', 'pt-BR');
    expect(whatsapp.sendMessage).toHaveBeenCalledTimes(1);
    const text = whatsapp.sendMessage.mock.calls[0][1];
    expect(text).toContain('*Você sabia?*');
    expect(text).not.toMatch(/Did You Know/i);
  });

  test('English keeps its heading', async () => {
    const { Worker, whatsapp } = load();
    await Worker.sendFunFacts('15550001', ['Fact.'], 'vr-1', 'en');
    expect(whatsapp.sendMessage.mock.calls[0][1]).toContain('*Did You Know?*');
  });

  test('a retry that re-runs the animation step does not resend the fun facts', async () => {
    const { Worker, whatsapp } = load({ redisGet: async (key) => (key === 'video:vr-1:funfacts' ? 'true' : null) });
    await Worker.sendFunFacts('mtx:teacher-1', ['Fato.'], 'vr-1', 'pt-BR');
    expect(whatsapp.sendMessage).not.toHaveBeenCalled();
  });

  test('the worker passes the video language to the fun facts', async () => {
    const { Worker, script, images, animation, assembly } = load();
    script.generateScript.mockResolvedValue({ slides: [{}], audioPaths: ['/tmp/a.mp3'], audioDurations: [8], funFacts: ['Fato.'] });
    images.generateImages.mockResolvedValue([{ slideId: 1, startUrl: 's', endUrl: 'e' }]);
    animation.generateVideos.mockResolvedValue(['/tmp/v.mp4']);
    assembly.assembleAndDeliver.mockResolvedValue({ videoUrl: 'https://x.r2.cloudflarestorage.com/final.mp4' });
    const spy = jest.spyOn(Worker, 'sendFunFacts').mockResolvedValue();

    await Worker.process(JOB);

    expect(spy).toHaveBeenCalledWith('mtx:teacher-1', ['Fato.'], 'vr-1', 'pt-BR');
  });
});
