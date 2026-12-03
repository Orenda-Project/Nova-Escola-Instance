'use strict';
/**
 * On a host whose Chromium has no system fonts (Railway Nixpacks with only
 * `chromium` added), the commitment card came out with NO text at all —
 * embedded @font-face fonts included — and the 🎯 had no emoji font to draw
 * with. Chromium now starts with a fontconfig that adds the bundled fonts as
 * system fonts, and the card's target mark is an inline SVG, not a glyph.
 */
const fs = require('fs');
const path = require('path');

describe('bundled-fonts fontconfig', () => {
  test('keeps the inherited config, adds bot/shared/fonts, and sets rendering defaults', () => {
    jest.resetModules();
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
    const { _bundledFontConfig } = require('../../bot/shared/utils/html-to-pdf');
    const conf = fs.readFileSync(_bundledFontConfig(), 'utf8');
    expect(conf).toMatch(/<include ignore_missing="yes">[^<]+<\/include>/);
    expect(conf).toContain(`<dir>${path.resolve(__dirname, '../../bot/shared/fonts')}</dir>`);
    expect(conf).toMatch(/hintslight/);
    expect(fs.readdirSync(path.resolve(__dirname, '../../bot/shared/fonts')).some((f) => /^Lexend-/.test(f))).toBe(true);
  });

  test('Chromium is launched with it', () => {
    jest.resetModules();
    jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
    // Fail the launch on purpose: the options it was called with are all we need.
    const launch = jest.fn(async () => { throw new Error('no browser in tests'); });
    // The bot resolves playwright-core from bot/node_modules: mock that exact module.
    const botPlaywright = require.resolve('playwright-core', { paths: [path.resolve(__dirname, '../../bot')] });
    jest.doMock(botPlaywright, () => ({ chromium: { launch } }));
    const lib = require('../../bot/shared/utils/html-to-pdf');
    return lib.htmlToImage('<p>x</p>').catch(() => {}).then(() => {
      expect(launch).toHaveBeenCalled();
      expect(launch.mock.calls[0][0].env.FONTCONFIG_FILE).toBe(lib._bundledFontConfig());
    });
  });
});

describe('commitment card target mark', () => {
  const { buildCardHtml } = require('../../bot/shared/services/coaching/coaching-card/card-template');
  test.each(['pt-BR', 'en', 'ur'])('%s: an inline SVG, no emoji glyph', (language) => {
    const html = buildCardHtml({ commitment: 'c', action: 'a', highlights: [] }, { language });
    expect(html).not.toContain('🎯');
    expect(html).toMatch(/<svg class="em"/);
  });
});
