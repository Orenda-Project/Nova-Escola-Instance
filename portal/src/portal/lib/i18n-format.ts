/**
 * Locale-aware formatting for the portal.
 *
 * English keeps the exact locale each screen always used (en-US or en-GB), so
 * English rendering does not change; every other language formats dates and
 * decimals in its own locale (pt-BR: "12 de mar. de 2026", "72,5").
 */
import type { i18n as I18n } from 'i18next';

const isEnglish = (lang: string | undefined): boolean => !lang || lang.toLowerCase().startsWith('en');

/** The locale to format with: the screen's historic English locale, or the active language. */
export function dateLocale(lang: string | undefined, englishLocale: string): string {
  return isEnglish(lang) ? englishLocale : (lang as string);
}

/** A date in the active language; English keeps `englishLocale`. */
export function formatDate(
  value: string | number | Date,
  lang: string | undefined,
  options: Intl.DateTimeFormatOptions,
  englishLocale = 'en-US'
): string {
  return new Date(value).toLocaleDateString(dateLocale(lang, englishLocale), options);
}

/** A fixed-decimals number: `toFixed` in English (as before), the locale's separator otherwise. */
export function formatDecimal(value: number, lang: string | undefined, digits: number): string {
  if (isEnglish(lang)) return value.toFixed(digits);
  return new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

/**
 * Text for a failed request. The server's own message is English; a language
 * with its own translation of the generic message shows that instead, so a
 * locked Portuguese portal never surfaces an English server sentence. English
 * (and languages without the key) keep the server's message, as before.
 */
export function requestErrorText(i18n: I18n, key: string, serverMessage?: unknown): string {
  const lang = i18n.language;
  const hasOwnTranslation = !isEnglish(lang) && i18n.getResource(lang, 'translation', key) !== undefined;
  if (hasOwnTranslation) return i18n.t(key);
  return typeof serverMessage === 'string' && serverMessage ? serverMessage : i18n.t(key);
}

/** "Above Benchmark" -> "above_benchmark": the key for a value the server sends as English text. */
export function slugKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
