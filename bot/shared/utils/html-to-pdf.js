/**
 * HTML→PDF Conversion Utility — Playwright engine.
 *
 * Used to render HTML strings to print-quality PDFs (and PNGs) — e.g. the
 * reading-assessment report, which needs proper Urdu/Nastaliq glyph shaping
 * that Chromium's HarfBuzz pipeline provides.
 *
 * Design decisions:
 * - Lazy-initialized browser singleton: launches are expensive (1-2s),
 *   so we reuse a single browser instance across calls. A launch lock
 *   prevents concurrent first-time launches from spawning two browsers.
 * - waitUntil: 'domcontentloaded' is the fast path. We then await
 *   `document.fonts.ready` before page.pdf() to ensure embedded base64
 *   fonts have been parsed and applied — without this, glyphs render
 *   blank for languages that depend on the embedded fonts (Urdu, etc.).
 * - System Chromium discovery: playwright-core does NOT bundle Chromium.
 *   We look for a system install (set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH or
 *   PUPPETEER_EXECUTABLE_PATH, or install chromium at /usr/bin/chromium).
 *   When no Chromium is found, page.pdf throws a clear "browser not found"
 *   error — callers (e.g. the reading report) fall back to a PDFKit renderer,
 *   so a deployment without Chromium still produces reports.
 * - Process exit cleanup: browser is killed on SIGINT/SIGTERM/exit.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright-core');
const { logToFile } = require('./logger');

// The fonts the bot ships (Lexend, Fraunces, Noto Nastaliq/Naskh).
const BUNDLED_FONTS_DIR = path.join(__dirname, '..', 'fonts');

const xmlEscape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A fontconfig file that keeps whatever fonts Chromium would see anyway and
 * adds the bundled ones as system fonts. A host whose Chromium has NO system
 * fonts (a Nixpacks image with only `chromium` added) drew every image with
 * no text at all — not even the @font-face fonts embedded in the page — so
 * the commitment card and report arrived blank. Written once per process.
 *
 * @returns {string|null} path to the config, or null when it can't be written
 */
let _fontConfigPath;
function bundledFontConfig() {
  if (_fontConfigPath !== undefined) return _fontConfigPath;
  try {
    const dir = path.join(os.tmpdir(), `rumi-fontconfig-${process.pid}`);
    fs.mkdirSync(path.join(dir, 'cache'), { recursive: true });
    const inherited = process.env.FONTCONFIG_FILE || '/etc/fonts/fonts.conf';
    const conf = [
      '<?xml version="1.0"?>',
      '<!DOCTYPE fontconfig SYSTEM "fonts.dtd">',
      '<fontconfig>',
      `  <include ignore_missing="yes">${xmlEscape(inherited)}</include>`,
      `  <dir>${xmlEscape(BUNDLED_FONTS_DIR)}</dir>`,
      // Rendering defaults a desktop config would supply; without them glyph
      // spacing drifts ("estudant e") on a host that has no config of its own.
      '  <match target="font">',
      '    <edit name="antialias" mode="assign"><bool>true</bool></edit>',
      '    <edit name="hinting" mode="assign"><bool>true</bool></edit>',
      '    <edit name="hintstyle" mode="assign"><const>hintslight</const></edit>',
      '    <edit name="rgba" mode="assign"><const>none</const></edit>',
      '    <edit name="lcdfilter" mode="assign"><const>lcddefault</const></edit>',
      '  </match>',
      `  <cachedir>${xmlEscape(path.join(dir, 'cache'))}</cachedir>`,
      '</fontconfig>',
      '',
    ].join('\n');
    const file = path.join(dir, 'fonts.conf');
    fs.writeFileSync(file, conf);
    _fontConfigPath = file;
  } catch (error) {
    logToFile('⚠️ Could not write the bundled-fonts config (images may lack text on hosts without fonts)', { error: error.message });
    _fontConfigPath = null;
  }
  return _fontConfigPath;
}

function resolveChromiumPath() {
  // Explicit env vars first (PLAYWRIGHT_* preferred; PUPPETEER_* accepted for
  // compatibility with hosts that set it for a legacy Puppeteer wrapper).
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/nix/var/nix/profiles/default/bin/chromium',
    '/usr/bin/google-chrome-stable',
  ].filter(Boolean);
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch {}
  }
  return null; // playwright-core will throw a clear "browser not found" error
}

/** @type {import('playwright-core').Browser|null} */
let _browser = null;

/** @type {Promise<import('playwright-core').Browser>|null} */
let _launchPromise = null;

async function getBrowser() {
  if (_browser && _browser.isConnected()) return _browser;
  if (_launchPromise) return _launchPromise;

  _launchPromise = (async () => {
    try {
      logToFile('Launching Playwright Chromium for HTML→PDF');

      const launchOptions = {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-extensions',
          '--font-render-hinting=none',
        ],
      };

      // Use system Chromium when present so we don't pull the bundled
      // Playwright binary into the build image.
      // The bundled fonts as system fonts (see bundledFontConfig).
      const fontConfig = bundledFontConfig();
      if (fontConfig) launchOptions.env = { ...process.env, FONTCONFIG_FILE: fontConfig };

      const execPath = resolveChromiumPath();
      if (execPath) {
        launchOptions.executablePath = execPath;
        logToFile('Playwright using system Chromium', { executablePath: execPath });
      }

      const browser = await chromium.launch(launchOptions);

      browser.on('disconnected', () => {
        logToFile('Playwright browser disconnected');
        _browser = null;
      });

      _browser = browser;
      logToFile('Playwright browser launched successfully');
      return browser;
    } catch (error) {
      _browser = null;
      logToFile('Failed to launch Playwright browser', { error: error.message });
      throw error;
    } finally {
      _launchPromise = null;
    }
  })();

  return _launchPromise;
}

/**
 * A browser context for one render.
 *
 * `untrusted: true` is for pages built from text a model or a user wrote (the
 * lesson-quiz figures, cards, teacher PDF and class report). Such a page needs
 * neither script nor network, its fonts and images being data: URIs, so the
 * context runs no page JavaScript and aborts every request that is not data:
 * or about:. Markup that slipped past escaping can then neither run nor make
 * the server's browser fetch an internal URL. Without the option the context
 * is exactly what it always was.
 *
 * The route alone is not enough: it sees what the page's renderer asks for,
 * but Chromium's prefetch and preconnect, and the frames an iframe or object
 * opens, go out from the browser's own network service. `offline` and a proxy
 * that nothing listens on (port 9, discard) close that path as well.
 */
const LOCAL_URL = /^(data|about):/i;
const DEAD_PROXY = { server: 'http://127.0.0.1:9' };
async function newRenderContext(browser, contextOptions, untrusted) {
  if (!untrusted) return contextOptions ? browser.newContext(contextOptions) : browser.newContext();
  const ctx = await browser.newContext({
    ...(contextOptions || {}), javaScriptEnabled: false, offline: true, proxy: DEAD_PROXY,
  });
  try {
    await ctx.route('**/*', (route) => (LOCAL_URL.test(route.request().url()) ? route.continue() : route.abort()));
  } catch (error) {
    await ctx.close().catch(() => {});
    throw error;
  }
  return ctx;
}

/**
 * Convert an HTML string to a PDF buffer.
 *
 * Waits for `document.fonts.ready` before PDF capture so embedded
 * @font-face data: URIs render correctly. Without this, glyphs that
 * depend on a custom font (e.g. Noto Nastaliq Urdu) render blank.
 *
 * @param {string} html - The full HTML string to convert.
 * @param {Object} [options]
 * @param {number} [options.timeout=30000] - Max ms to wait for setContent.
 * @param {Object} [options.pdfOptions] - Passed directly to page.pdf().
 *   Defaults: format A4, printBackground=true, 50px margins.
 * @param {boolean} [options.untrusted=false] - No page JavaScript, no
 *   requests other than data:/about: (see newRenderContext).
 * @returns {Promise<Buffer>} The generated PDF as a Buffer.
 */
async function htmlToPdf(html, options = {}) {
  const browser = await getBrowser();
  const ctx = await newRenderContext(browser, null, options.untrusted);
  const page = await ctx.newPage();
  try {
    await page.setContent(html, {
      waitUntil: 'domcontentloaded',
      timeout: options.timeout || 30000,
    });
    // Critical for embedded base64 fonts: glyphs render blank otherwise.
    await page.evaluate(() => document.fonts.ready);

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '50px', right: '50px', bottom: '50px', left: '50px' },
      ...options.pdfOptions,
    });

    logToFile('PDF generated successfully', {
      sizeKB: (pdfBuffer.length / 1024).toFixed(2),
    });
    return pdfBuffer;
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Render an HTML string to a PNG image Buffer (for WhatsApp image cards etc.).
 *
 * Same browser singleton + `document.fonts.ready` discipline as htmlToPdf, so
 * base64-embedded @font-face data URIs (Nastaliq / Naskh / Inter) render. By
 * default it screenshots the `.card` element (variable-height card crops to
 * content); if that selector is absent it falls back to a full-page shot.
 *
 * @param {string} html - The full HTML string to render.
 * @param {Object} [options]
 * @param {number} [options.width=680] - Layout viewport width in CSS px.
 * @param {number} [options.deviceScaleFactor=2] - Retina scale (2 = crisp on phones).
 * @param {string} [options.selector='.card'] - Element to crop to. Falsy → full page.
 * @param {number} [options.timeout=30000] - Max ms to wait for setContent.
 * @param {boolean} [options.untrusted=false] - No page JavaScript, no
 *   requests other than data:/about: (see newRenderContext).
 * @returns {Promise<Buffer>} PNG image as a Buffer.
 */
async function htmlToImage(html, options = {}) {
  const {
    width = 680,
    deviceScaleFactor = 2,
    selector = '.card',
    timeout = 30000,
    untrusted = false,
  } = options;

  const browser = await getBrowser();
  const ctx = await newRenderContext(browser, {
    viewport: { width, height: 100 }, // height grows to content for element shots
    deviceScaleFactor,
  }, untrusted);
  const page = await ctx.newPage();
  try {
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout });
    // Critical for embedded base64 fonts: glyphs render blank otherwise.
    await page.evaluate(() => document.fonts.ready);

    const el = selector ? await page.$(selector) : null;
    const target = el || page;
    const pngBuffer = await target.screenshot({ type: 'png' });

    logToFile('Image generated successfully', {
      sizeKB: (pngBuffer.length / 1024).toFixed(2),
      croppedToSelector: !!el,
    });
    return pngBuffer;
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Explicitly close the shared browser instance.
 * Useful for graceful shutdown or test teardown.
 */
async function closeBrowser() {
  if (_browser) {
    try {
      await _browser.close();
      logToFile('Playwright browser closed');
    } catch (error) {
      logToFile('Error closing Playwright browser', { error: error.message });
    } finally {
      _browser = null;
    }
  }
}

// Cleanup on process exit
process.on('exit', () => {
  if (_browser) _browser.close().catch(() => {});
});
process.on('SIGINT', () => closeBrowser().finally(() => process.exit()));
process.on('SIGTERM', () => closeBrowser().finally(() => process.exit()));

module.exports = {
  _bundledFontConfig: bundledFontConfig, htmlToPdf, htmlToImage, closeBrowser };
