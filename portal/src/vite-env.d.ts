/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Lock the portal to one supported language, e.g. "pt-BR" (src/i18n/forced-language.ts). */
  readonly VITE_FORCED_LANGUAGE?: string;
  /** "true": serve only the portal, no marketing pages (src/lib/app-target.cjs, resolvePortalOnly). */
  readonly VITE_PORTAL_ONLY?: string;
}
