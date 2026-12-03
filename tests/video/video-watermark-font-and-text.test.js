'use strict';
/**
 * video-watermark.service.js — the watermark on a host with no system fonts,
 * and in the video's language.
 *
 *  - The drawtext font was looked up only in system font folders (DejaVu,
 *    macOS). The Railway image has none, so drawtext had no font and the
 *    (non-blocking) watermark silently failed. It now falls back to the font
 *    the repo ships (bot/shared/fonts/Lexend-Regular.ttf), quoted so a path
 *    with spaces or colons survives the filter syntax.
 *  - The text was "Created with Rumi" for everyone; a pt-BR video now says
 *    "Criado com Rumi" unless VIDEO_WATERMARK_TEXT is set.
 */

const path = require('path');

const SAVED = { ...process.env };

function load(env = {}, { execSync } = {}) {
  jest.resetModules();
  delete process.env.VIDEO_WATERMARK_TEXT;
  Object.assign(process.env, env);
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  if (execSync) jest.doMock('child_process', () => ({ ...jest.requireActual('child_process'), execSync }));
  return require('../../bot/shared/services/video/video-watermark.service');
}

afterEach(() => { process.env = { ...SAVED }; jest.resetModules(); jest.restoreAllMocks(); });

const BUNDLED = path.resolve(__dirname, '../../bot/shared/fonts/Lexend-Regular.ttf');

describe('the drawtext font', () => {
  test('falls back to the bundled Lexend when the host has no system fonts', () => {
    const Service = load();
    const fs = require('fs');
    const realExists = fs.existsSync;
    jest.spyOn(fs, 'existsSync').mockImplementation((p) => (String(p).startsWith('/usr/share/fonts') || String(p).startsWith('/System') || String(p).startsWith('/Library') ? false : realExists(p)));
    expect(path.resolve(Service._getFontPath())).toBe(BUNDLED);
  });

  test('the font path is quoted in the filter', () => {
    const Service = load();
    jest.spyOn(Service, '_getFontPath').mockReturnValue('/srv/my app/fonts/Lexend-Regular.ttf');
    const filter = Service._buildFilterComplex(Service.getWatermarkConfig(), null, true);
    expect(filter).toContain("fontfile='/srv/my app/fonts/Lexend-Regular.ttf':");
  });
});

describe('the watermark text', () => {
  test('pt-BR with VIDEO_WATERMARK_TEXT unset: "Criado com Rumi"', () => {
    const Service = load();
    expect(Service.watermarkText('pt-BR')).toBe('Criado com Rumi');
  });

  test('English keeps "Created with Rumi"', () => {
    const Service = load();
    expect(Service.watermarkText('en')).toBe('Created with Rumi');
  });

  test('VIDEO_WATERMARK_TEXT wins when set', () => {
    const Service = load({ VIDEO_WATERMARK_TEXT: 'Minha Escola' });
    expect(Service.watermarkText('pt-BR')).toBe('Minha Escola');
  });

  test('addWatermark draws the text for the language it is given', async () => {
    const execSync = jest.fn(() => Buffer.from(''));
    const Service = load({}, { execSync });
    const fs = require('fs');
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    const build = jest.spyOn(Service, '_buildFilterComplex');
    await Service.addWatermark('/tmp/in.mp4', '/tmp/out.mp4', { language: 'pt-BR' });
    expect(build.mock.calls[0][0].text).toBe('Criado com Rumi');
    expect(execSync).toHaveBeenCalled();
  });
});
