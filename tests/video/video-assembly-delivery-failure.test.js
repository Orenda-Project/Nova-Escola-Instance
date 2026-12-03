'use strict';
/**
 * video-assembly.service.js — a delivery the channel refused is a failure.
 *
 * Every channel driver reports a failed send by returning false (the Matrix
 * driver never throws). The assembly ignored that, so a video the teacher never
 * got was reported as delivered and the request was marked completed. Now:
 *   - a refused URL send falls back to uploading the local file;
 *   - if that is refused too, assembleAndDeliver rejects (the worker then
 *     retries or apologises, in the teacher's language);
 *   - the assembly itself never messages the teacher (it used to send a
 *     hardcoded English error, on top of the worker's own apology);
 *   - a refused slide-deck PDF is not recorded as sent (so a retry resends it).
 */

jest.mock('pdfkit', () => class FakePDFDocument {}, { virtual: true });

const updates = [];
jest.mock('../../bot/shared/config/supabase', () => ({
  from: jest.fn(() => ({
    update: jest.fn((u) => { updates.push(u); return { eq: jest.fn().mockResolvedValue({ data: null, error: null }) }; }),
  })),
}));
jest.mock('../../bot/shared/storage/r2', () => ({ uploadVideoAsset: jest.fn() }));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendVideo: jest.fn(),
  sendVideoFromUrl: jest.fn(),
  sendMessage: jest.fn().mockResolvedValue(true),
  sendDocument: jest.fn(),
}));
jest.mock('../../bot/shared/utils/language-cache', () => ({ getUserLanguage: jest.fn().mockResolvedValue('pt-BR') }));
jest.mock('../../bot/shared/config/branding', () => ({ portalUrl: jest.fn(() => null) }));
jest.mock('../../bot/shared/services/video/video-session.service', () => ({
  getProgressMessages: jest.fn(() => ({ complete: 'Aqui está o seu vídeo!', pdfReady: 'Seus slides estão prontos!' })),
}));
jest.mock('../../bot/shared/services/video/video-watermark.service', () => ({
  addWatermark: jest.fn().mockResolvedValue({ success: true, path: '/tmp/final.mp4' }),
}));
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  copyFileSync: jest.fn(),
  readFileSync: jest.fn(() => Buffer.from('fake-video-bytes')),
  existsSync: jest.fn(() => true),
  rmSync: jest.fn(),
  mkdirSync: jest.fn(),
}));

const VideoAssemblyService = require('../../bot/shared/services/video/video-assembly.service');
const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const { uploadVideoAsset } = require('../../bot/shared/storage/r2');

const R2_URL = 'https://acct.r2.cloudflarestorage.com/bucket/videos/vr/final/final.mp4';
const OPTIONS = {
  from: 'mtx:teacher-1', userId: 'u1', language: 'pt-BR',
  videoPaths: ['/tmp/v1.mp4'], audioPaths: ['/tmp/a1.mp3'], slideUrls: [],
};

beforeEach(() => {
  updates.length = 0;
  jest.clearAllMocks();
  jest.spyOn(VideoAssemblyService, 'syncAudioVideo').mockResolvedValue(['/tmp/adjusted1.mp4']);
  jest.spyOn(VideoAssemblyService, 'concatenateVideos').mockResolvedValue(undefined);
  jest.spyOn(VideoAssemblyService, 'concatenateAudio').mockResolvedValue(undefined);
  jest.spyOn(VideoAssemblyService, 'mergeVideoAudio').mockResolvedValue(undefined);
  uploadVideoAsset.mockResolvedValue(R2_URL);
});

describe('assembleAndDeliver — a refused delivery', () => {
  test('a refused URL send falls back to uploading the file itself', async () => {
    WhatsAppService.sendVideoFromUrl.mockResolvedValue(false);
    WhatsAppService.sendVideo.mockResolvedValue(true);

    await expect(VideoAssemblyService.assembleAndDeliver('vr', OPTIONS)).resolves.toEqual({ videoUrl: R2_URL });

    expect(WhatsAppService.sendVideo).toHaveBeenCalledTimes(1);
    expect(WhatsAppService.sendVideo.mock.calls[0][0]).toBe('mtx:teacher-1');
  });

  test('refused both ways: rejects, and the assembly sends the teacher nothing (no English)', async () => {
    WhatsAppService.sendVideoFromUrl.mockResolvedValue(false);
    WhatsAppService.sendVideo.mockResolvedValue(false);

    await expect(VideoAssemblyService.assembleAndDeliver('vr', OPTIONS)).rejects.toThrow(/deliver/i);

    expect(WhatsAppService.sendMessage).not.toHaveBeenCalled();
    expect(updates.some((u) => u.video_url)).toBe(false);
  });

  test('a successful URL send is not repeated as a file upload', async () => {
    WhatsAppService.sendVideoFromUrl.mockResolvedValue(true);

    await VideoAssemblyService.assembleAndDeliver('vr', OPTIONS);

    expect(WhatsAppService.sendVideo).not.toHaveBeenCalled();
  });
});

describe('generateAndSendPDF — a refused slide deck', () => {
  test('is not reported as sent (returns null so a retry sends it again)', async () => {
    jest.spyOn(VideoAssemblyService, 'generatePDF').mockResolvedValue(undefined);
    uploadVideoAsset.mockResolvedValue('https://acct.r2.cloudflarestorage.com/bucket/videos/vr/pdf/slides.pdf');
    WhatsAppService.sendDocument.mockResolvedValue(false);

    const result = await VideoAssemblyService.generateAndSendPDF('vr', { from: 'mtx:teacher-1', language: 'pt-BR', slideUrls: [] });

    expect(result).toBeNull();
  });

  test('a delivered slide deck returns its stored URL', async () => {
    jest.spyOn(VideoAssemblyService, 'generatePDF').mockResolvedValue(undefined);
    const pdfUrl = 'https://acct.r2.cloudflarestorage.com/bucket/videos/vr/pdf/slides.pdf';
    uploadVideoAsset.mockResolvedValue(pdfUrl);
    WhatsAppService.sendDocument.mockResolvedValue(true);

    expect(await VideoAssemblyService.generateAndSendPDF('vr', { from: 'mtx:teacher-1', language: 'pt-BR', slideUrls: [] })).toBe(pdfUrl);
  });
});
