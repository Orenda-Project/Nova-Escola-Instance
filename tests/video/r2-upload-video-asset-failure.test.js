'use strict';
/**
 * r2.js#uploadVideoAsset — a failed upload must fail, not return a local path.
 *
 * After its retries it returned the local /tmp path as if it were the uploaded
 * URL. Callers then treated "/tmp/…/final.mp4" as the R2 URL: the final video
 * was sent with sendVideoFromUrl, which the Matrix relay refuses for a local
 * path, and the teacher got nothing. Every caller already has a proper
 * fallback for a thrown error (the raw-buffer send, the provider's own URL),
 * so the function now throws.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const SAVED = { ...process.env };
afterEach(() => { process.env = { ...SAVED }; jest.resetModules(); jest.useRealTimers(); });

function load(send) {
  jest.resetModules();
  Object.assign(process.env, {
    R2_ENDPOINT: 'https://acct.r2.cloudflarestorage.com', R2_ACCESS_KEY_ID: 'k', R2_SECRET_ACCESS_KEY: 's', R2_BUCKET_NAME: 'b',
  });
  jest.doMock('@aws-sdk/client-s3', () => ({
    S3Client: jest.fn(function S3Client() { this.send = send; }),
    PutObjectCommand: jest.fn(), DeleteObjectCommand: jest.fn(), GetObjectCommand: jest.fn(),
  }));
  jest.doMock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: jest.fn() }));
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  return require('../../bot/shared/storage/r2');
}

function tempVideo() {
  const file = path.join(os.tmpdir(), `r2-video-${process.pid}-${Date.now()}.mp4`);
  fs.writeFileSync(file, 'mp4');
  return file;
}

test('throws after its retries instead of returning the local path', async () => {
  const r2 = load(jest.fn().mockRejectedValue(new Error('R2 unreachable')));
  const file = tempVideo();
  jest.useFakeTimers();
  try {
    const result = r2.uploadVideoAsset(file, 'vr-1', 'final.mp4');
    const assertion = expect(result).rejects.toThrow('R2 unreachable');
    await jest.advanceTimersByTimeAsync(10000);
    await assertion;
  } finally {
    fs.unlinkSync(file);
  }
});

test('a successful upload still returns the R2 URL', async () => {
  const r2 = load(jest.fn().mockResolvedValue({}));
  const file = tempVideo();
  try {
    const url = await r2.uploadVideoAsset(file, 'vr-1', 'final.mp4');
    expect(url).toBe('https://acct.r2.cloudflarestorage.com/b/videos/vr-1/final/final.mp4');
  } finally {
    fs.unlinkSync(file);
  }
});
