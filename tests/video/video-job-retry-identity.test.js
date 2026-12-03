'use strict';
/**
 * A video job's dedup identity must include its retry / recovery nonce.
 *
 * Every driver deduplicated video jobs on `${videoRequestId}-${jobType}` alone.
 * A retry queued by the worker (while the failed job is still being processed)
 * or a stale-request recovery (while the lost job still sits in BullMQ's active
 * set, since manual mode never moves a stalled job back) then collided with the
 * original id and was silently dropped: BullMQ ignores an add with an existing
 * jobId, SQS dedups on the Redis idempotency key / MessageDeduplicationId.
 * A first enqueue (no nonce) keeps exactly the old identity.
 */

const { mockBotDependency } = require('../_helpers/mock-bot-dependency');

jest.setTimeout(30000);

afterEach(() => {
  jest.resetModules();
  delete process.env.SQS_QUEUE_URL;
  delete process.env.SQS_VIDEO_QUEUE_URL;
  delete process.env.REDIS_URL;
});

function loadSqs() {
  jest.resetModules();
  const sendMessage = jest.fn(() => ({ promise: () => Promise.resolve({ MessageId: 'm1' }) }));
  const redisGet = jest.fn().mockResolvedValue(null);
  mockBotDependency('aws-sdk', () => ({ config: { update: jest.fn() }, SQS: jest.fn(() => ({ sendMessage })) }));
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({ get: redisGet, set: jest.fn() }));
  jest.doMock('../../bot/shared/utils/structured-logger', () => ({ getCurrentCorrelationId: () => 'c1', logEvent: jest.fn() }));
  process.env.SQS_QUEUE_URL = 'https://sqs/main.fifo';
  process.env.SQS_VIDEO_QUEUE_URL = 'https://sqs/video.fifo';
  return { q: require('../../bot/shared/services/queue/sqs-queue.service'), sendMessage, redisGet };
}

function loadBullmq() {
  jest.resetModules();
  const added = [];
  class Queue {
    constructor(name) { this.name = name; }
    async add(jobName, data, opts = {}) { added.push({ queue: this.name, opts }); return { id: opts.jobId }; }
  }
  jest.doMock('bullmq', () => ({ Queue, Worker: class {}, Job: {} }), { virtual: true });
  jest.doMock('ioredis', () => function IORedis() { return {}; }, { virtual: true });
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/cache/railway-redis.service', () => ({}));
  jest.doMock('../../bot/shared/utils/structured-logger', () => ({ getCurrentCorrelationId: () => 'c1', logEvent: jest.fn() }));
  process.env.REDIS_URL = 'redis://localhost:6379';
  return { q: require('../../bot/shared/services/queue/bullmq-queue.service'), added };
}

describe('BullMQ video-job identity', () => {
  test('a first enqueue keeps `${id}-${jobType}`', async () => {
    const { q } = loadBullmq();
    expect(await q.queueVideoJob('v1', 'video_generation', { videoRequestId: 'v1' })).toBe('v1-video_generation');
  });

  test('a retry nonce gives the job a distinct id, so it is not dropped as a duplicate', async () => {
    const { q } = loadBullmq();
    expect(await q.queueVideoJob('v1', 'video_generation', { dedupNonce: 'retry-1' })).toBe('v1-video_generation-retry-1');
  });
});

describe('SQS video-job identity', () => {
  test('a first enqueue keeps the old dedup id and idempotency key', async () => {
    const { q, sendMessage, redisGet } = loadSqs();
    await q.queueVideoJob('v1', 'video_generation', {});
    expect(sendMessage.mock.calls[0][0].MessageDeduplicationId).toBe('v1-video_generation');
    expect(redisGet).toHaveBeenCalledWith('video:job:v1:video_generation');
  });

  test('a retry nonce is part of the dedup id and idempotency key', async () => {
    const { q, sendMessage, redisGet } = loadSqs();
    await q.queueVideoJob('v1', 'video_generation', { dedupNonce: 'retry-1' });
    expect(sendMessage.mock.calls[0][0].MessageDeduplicationId).toBe('v1-video_generation-retry-1');
    expect(redisGet).toHaveBeenCalledWith('video:job:v1:video_generation:retry-1');
  });
});

describe('memory video-job identity', () => {
  test('a retry nonce gives the job a distinct id', async () => {
    jest.resetModules();
    const memoryQueue = require('../../bot/shared/services/queue/memory-queue.service');
    memoryQueue.clear();
    expect(await memoryQueue.queueVideoJob('v1', 'video_generation', {})).toBe('v1-video_generation');
    expect(await memoryQueue.queueVideoJob('v1', 'video_generation', { dedupNonce: 'retry-1' })).toBe('v1-video_generation-retry-1');
  });
});
