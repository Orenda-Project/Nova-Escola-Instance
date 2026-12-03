import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import es from './locales/es.json';
import ur from './locales/ur.json';
import ar from './locales/ar.json';
import ptBR from './locales/pt-BR.json';
import { buildI18nOptions, resolveForcedLanguage, type SupportedLanguage } from './forced-language';

/**
 * The build-time language lock (VITE_FORCED_LANGUAGE, see forced-language.ts):
 * a supported code, or null when the portal may follow the teacher's browser.
 */
export const FORCED_LANGUAGE: SupportedLanguage | null = resolveForcedLanguage(
  import.meta.env.VITE_FORCED_LANGUAGE
);

const translations = { en, es, ur, ar, 'pt-BR': ptBR };

// Its own instance rather than i18next's global one, so the listeners below
// (the lock's guard included) belong to this configuration only.
const i18n = i18next.createInstance();

// Locked: no detector at all, so neither the browser nor a stale localStorage
// value can pick another language, and nothing is cached.
if (!FORCED_LANGUAGE) i18n.use(LanguageDetector);

i18n.use(initReactI18next).init(buildI18nOptions(FORCED_LANGUAGE, translations));

// Function to apply language-specific styling
const applyLanguageStyle = (lng: string) => {
  const htmlElement = document.documentElement;

  // Set language attribute
  htmlElement.lang = lng;

  // Set direction
  htmlElement.dir = lng === 'ar' || lng === 'ur' ? 'rtl' : 'ltr';

  // Apply language-specific font with !important to override all styles
  if (lng === 'ur') {
    htmlElement.style.cssText = 'font-family: "Noto Nastaliq Urdu", serif !important;';
  } else if (lng === 'ar') {
    htmlElement.style.cssText = 'font-family: "Noto Sans Arabic", sans-serif !important;';
  } else {
    htmlElement.style.cssText = 'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;';
  }

  // A locked deployment also names the browser tab in its language.
  if (FORCED_LANGUAGE) document.title = i18n.t('meta.title');
};

// Apply on language change. Under a lock, any attempt to switch away is undone.
i18n.on('languageChanged', (lng) => {
  if (FORCED_LANGUAGE && lng !== FORCED_LANGUAGE) {
    i18n.changeLanguage(FORCED_LANGUAGE);
    return;
  }
  applyLanguageStyle(lng);
});

// Apply immediately on initialization (init is synchronous: resources are bundled).
if (i18n.isInitialized) {
  applyLanguageStyle(i18n.language);
} else {
  i18n.on('initialized', () => {
    applyLanguageStyle(i18n.language);
  });
}

export default i18n;
