import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
// @ts-expect-error - CommonJS module shared with the Jest test suite
import { assertAppBuildConfig } from "./src/lib/app-build-guard.cjs";
// @ts-expect-error - CommonJS module, unit-tested from vitest
import { localizeIndexHtml } from "./src/lib/html-locale.cjs";
import { resolveForcedLanguage } from "./src/i18n/forced-language";
import { readFileSync } from "fs";
import type { Plugin } from "vite";

/**
 * VITE_FORCED_LANGUAGE (see src/i18n/forced-language.ts): a build locked to one
 * language also ships index.html in it (lang attribute, title, link previews),
 * so nothing English shows before React mounts. Unset: index.html untouched.
 */
function lockedLanguageHtml(raw: string | undefined): Plugin | false {
  const lang = resolveForcedLanguage(raw);
  if (!lang) return false;
  const locale = JSON.parse(readFileSync(path.resolve(__dirname, `src/i18n/locales/${lang}.json`), "utf8"));
  return {
    name: "rumi-locked-language-html",
    transformIndexHtml: (html) => localizeIndexHtml(html, lang, locale.meta),
  };
}

// https://vitejs.dev/config/
export default defineConfig(async ({ mode }) => {
  // `--mode app` (npm run build:app) is the bundle the Android app ships; it
  // must carry an absolute https API url or it white-screens on launch.
  assertAppBuildConfig({ mode, env: loadEnv(mode, process.cwd(), "") });
  const env = loadEnv(mode, process.cwd(), "");

  return {
    server: {
      host: "::",
      port: 8080,
    },
    // The component tagger is a dev-server aid and a devDependency. Imported
    // only for a development build, so a production install
    // (npm ci --omit=dev) can still run `npm run build`.
    plugins: [
      react(),
      mode === "development" && (await import("lovable-tagger")).componentTagger(),
      lockedLanguageHtml(env.VITE_FORCED_LANGUAGE),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
