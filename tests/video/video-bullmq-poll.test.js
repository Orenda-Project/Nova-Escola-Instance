'use strict';
/**
 * The worker polls the video queue on the BullMQ driver.
 *
 * BullMQ always routes video jobs to its own queue (bullmq-queue.service
 * queueVideoJob → rumi-video), and QUEUE_DRIVER=bullmq needs no AWS queue URL.
 * The worker polled that queue only when SQS_VIDEO_QUEUE_URL was set, so on an
 * AWS-free deployment every video request was queued and never generated.
 * Mirrors tests/quiz/lesson-quiz-bullmq-poll.test.js.
 */

const { mockBotDependency } = require('../_helpers/mock-bot-dependency');

function load({ driver = 'bullmq', videoUrl = null } = {}) {
  jest.resetModules();
  process.env.QUEUE_DRIVER = driver;
  process.env.REDIS_URL = 'redis://127.0.0.1:6379/0';
  if (videoUrl) process.env.SQS_VIDEO_QUEUE_URL = videoUrl; else delete process.env.SQS_VIDEO_QUEUE_URL;
  delete process.env.SQS_QUIZ_QUEUE_URL;
  mockBotDependency('aws-sdk', () => ({ config: { update: jest.fn() }, SQS: jest.fn(() => ({})) }));
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logError: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({}));
  jest.doMock('../../bot/shared/utils/structured-logger', () => ({
    runWithCorrelation: (id, fn) => fn(),
    generateCorrelationId: () => 'corr-1',
    getCurrentCorrelationId: () => 'corr-1',
    logEvent: jest.fn(),
  }));
  jest.doMock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
  jest.doMock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn() }));
  jest.doMock('../../bot/shared/services/coaching-orchestrator.service', () => ({}));
  jest.doMock('../../bot/workers/lesson-plan-extraction.worker', () => ({}));
  jest.doMock('../../bot/workers/lesson-plan-generation.worker', () => ({}));
  jest.doMock('../../bot/workers/video-generation.worker', () => ({}));
  jest.doMock('../../bot/workers/exam-grading.worker', () => ({}));
  const Queue = require('../../bot/shared/services/queue');
  jest.spyOn(Queue, 'receiveJobs').mockResolvedValue([]);
  jest.spyOn(Queue, 'receiveVideoJobs').mockResolvedValue([]);
  jest.spyOn(Queue, 'receiveQuizJobs').mockResolvedValue([]);
  const { SQSCoachingWorker } = require('../../bot/workers/sqs-worker');
  return { worker: new SQSCoachingWorker('test-worker'), Queue };
}

const ENV = { ...process.env };
afterEach(() => { jest.resetModules(); process.env = { ...ENV }; });

describe('the worker polls the video queue', () => {
  test('QUEUE_DRIVER=bullmq without SQS_VIDEO_QUEUE_URL: the video queue is polled', async () => {
    const { worker, Queue } = load();
    expect(Queue.constructor.name).toBe('BullMQQueueService');
    await worker.processNextBatch(5);
    expect(Queue.receiveVideoJobs).toHaveBeenCalledTimes(1);
  });

  test('a video job pulled from the BullMQ video queue is processed as a video-queue job', async () => {
    const { worker, Queue } = load();
    const job = {
      receiptHandle: 'video:v1-video_generation:tok', messageId: 'v1-video_generation',
      body: { version: '1.0', videoRequestId: 'v1', jobType: 'video_generation', payload: {} },
    };
    Queue.receiveVideoJobs.mockResolvedValueOnce([job]);
    const seen = [];
    jest.spyOn(worker, 'processJob').mockImplementation((j) => seen.push(j));
    await worker.processNextBatch(5);
    expect(seen).toHaveLength(1);
    expect(seen[0].sourceQueue).toBe('video');
  });

  test('SQS driver without SQS_VIDEO_QUEUE_URL: unchanged, video jobs ride the main queue', async () => {
    const { worker, Queue } = load({ driver: 'sqs' });
    await worker.processNextBatch(5);
    expect(Queue.receiveVideoJobs).not.toHaveBeenCalled();
  });

  test('SQS driver with SQS_VIDEO_QUEUE_URL: the video queue is polled', async () => {
    const { worker, Queue } = load({ driver: 'sqs', videoUrl: 'https://sqs.example/123/video.fifo' });
    await worker.processNextBatch(5);
    expect(Queue.receiveVideoJobs).toHaveBeenCalledTimes(1);
  });
});
