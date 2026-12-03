/**
 * Build-time language lock.
 *
 * A deployment that must never show teachers another language builds the
 * portal with VITE_FORCED_LANGUAGE set to one of the supported codes (for
 * example `pt-BR`). The portal then always renders in that language: no
 * browser detection, no stale localStorage value, no language switcher.
 * Unset (or an unsupported value), the portal behaves as it always has.
 *
 * Pure functions only, so the rule is unit-testable without a DOM.
 */
import type { InitOptions, Resource, ResourceLanguage } from 'i18next';

export const SUPPORTED_LANGUAGES = ['en', 'es', 'ur', 'ar', 'pt-BR'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/** The supported code a raw env value names (case/underscore tolerant), or null. */
export function resolveForcedLanguage(raw: unknown): SupportedLanguage | null {
  if (typeof raw !== 'string') return null;
  const wanted = raw.trim().replace(/_/g, '-').toLowerCase();
  if (!wanted) return null;
  return SUPPORTED_LANGUAGES.find((code) => code.toLowerCase() === wanted) ?? null;
}

type Json = Record<string, unknown>;

const isPlainObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** `over` on top of `base`, recursively; returns a new object (neither input is mutated). */
export function mergeTranslations(base: Json, over: Json): Json {
  const out: Json = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const prev = out[key];
    out[key] = isPlainObject(prev) && isPlainObject(value) ? mergeTranslations(prev, value) : value;
  }
  return out;
}

/**
 * i18next init options for a lock (or none).
 *
 * Locked: the language is fixed, it is the only supported language, and
 * nothing is detected or cached. A locked language may not have every key yet
 * (es/ur/ar only translate the landing page), and i18next will not fall back
 * to a language outside `supportedLngs`, so the locked language's resources
 * are laid over the English ones: a missing key reads as it does today
 * (English), never as a raw key.
 */
export function buildI18nOptions(
  forced: SupportedLanguage | null,
  translations: Record<SupportedLanguage, Json>
): InitOptions {
  const common: InitOptions = {
    interpolation: { escapeValue: false },
    // Resources are bundled, so there is nothing to wait for: the first render
    // already has the right language.
    initAsync: false,
  };

  if (!forced) {
    const resources: Resource = {};
    for (const code of SUPPORTED_LANGUAGES) {
      resources[code] = { translation: translations[code] as ResourceLanguage };
    }
    return {
      ...common,
      resources,
      fallbackLng: DEFAULT_LANGUAGE,
      supportedLngs: [...SUPPORTED_LANGUAGES],
      detection: {
        order: ['localStorage', 'navigator', 'htmlTag'],
        caches: ['localStorage'],
      },
    };
  }

  const translation =
    forced === DEFAULT_LANGUAGE
      ? translations[forced]
      : mergeTranslations(translations[DEFAULT_LANGUAGE], translations[forced]);

  return {
    ...common,
    lng: forced,
    resources: { [forced]: { translation: translation as ResourceLanguage } },
    fallbackLng: forced,
    supportedLngs: [forced],
  };
}
