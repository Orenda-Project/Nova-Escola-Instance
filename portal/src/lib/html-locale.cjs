/**
 * index.html for a language-locked build (VITE_FORCED_LANGUAGE).
 *
 * The page's static shell says lang="en" and carries an English title and
 * description, which a browser tab, a link preview or a screen reader shows
 * before (or without) React. A locked build rewrites them at build time from
 * the locked language's `meta` strings. Pure and dependency-free (CommonJS) so
 * vite.config.ts can use it and it is unit-testable.
 */

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * @param {string} html  index.html as Vite has it
 * @param {string} lang  the locked language code, e.g. "pt-BR"
 * @param {{ title?: string, description?: string }} [meta] that language's meta strings
 * @returns {string}
 */
function localizeIndexHtml(html, lang, meta = {}) {
  let out = html.replace(/<html([^>]*)\blang="[^"]*"/i, `<html$1lang="${escapeHtml(lang)}"`);
  if (meta.title) {
    const title = escapeHtml(meta.title);
    out = out
      .replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`)
      .replace(/(<meta\s+(?:property|name)="(?:og|twitter):title"\s+content=")[^"]*(")/gi, `$1${title}$2`);
  }
  if (meta.description) {
    const description = escapeHtml(meta.description);
    out = out.replace(/(<meta\s+(?:property|name)="(?:description|og:description|twitter:description)"\s+content=")[^"]*(")/gi, `$1${description}$2`);
  }
  return out;
}

module.exports = { localizeIndexHtml };
