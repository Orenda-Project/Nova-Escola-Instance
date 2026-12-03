import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import i18next from "i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";
import ur from "./locales/ur.json";
import ar from "./locales/ar.json";
import ptBR from "./locales/pt-BR.json";
import { buildI18nOptions, mergeTranslations, resolveForcedLanguage } from "./forced-language";

// VITE_FORCED_LANGUAGE locks the portal to one language at build time: the
// teacher's browser, a stale localStorage choice and the switcher can no
// longer pick another one. Unset, nothing changes.

const translations = { en, es, ur, ar, "pt-BR": ptBR };

describe("resolveForcedLanguage", () => {
  it.each([
    ["pt-BR", "pt-BR"],
    ["pt-br", "pt-BR"],
    [" pt_BR ", "pt-BR"],
    ["es", "es"],
    ["EN", "en"],
  ])("accepts %j as %s", (raw, code) => {
    expect(resolveForcedLanguage(raw)).toBe(code);
  });

  it.each([undefined, null, "", "  ", "pt", "fr", "pt-PT", 42])("ignores %j (no lock)", (raw) => {
    expect(resolveForcedLanguage(raw)).toBeNull();
  });
});

describe("mergeTranslations", () => {
  it("lays one tree over another without touching either", () => {
    const base = { a: "A", n: { x: "X", y: "Y" } };
    const over = { n: { y: "Y2" } };
    expect(mergeTranslations(base, over)).toEqual({ a: "A", n: { x: "X", y: "Y2" } });
    expect(base).toEqual({ a: "A", n: { x: "X", y: "Y" } });
  });
});

describe("buildI18nOptions", () => {
  afterEach(() => localStorage.clear());

  it("unlocked: today's options (every language, English fallback, browser detection cached)", () => {
    const options = buildI18nOptions(null, translations);
    expect(options.lng).toBeUndefined();
    expect(options.fallbackLng).toBe("en");
    expect(options.supportedLngs).toEqual(["en", "es", "ur", "ar", "pt-BR"]);
    expect(options.detection).toMatchObject({ order: ["localStorage", "navigator", "htmlTag"], caches: ["localStorage"] });
  });

  it("locked: one fixed language, nothing detected or cached", () => {
    const options = buildI18nOptions("pt-BR", translations);
    expect(options.lng).toBe("pt-BR");
    expect(options.supportedLngs).toEqual(["pt-BR"]);
    expect(options.detection).toBeUndefined();
    expect(Object.keys(options.resources ?? {})).toEqual(["pt-BR"]);
  });

  it("locked: a stale localStorage language is ignored", async () => {
    localStorage.setItem("i18nextLng", "en");
    const instance = i18next.createInstance();
    await instance.init(buildI18nOptions("pt-BR", translations));
    expect(instance.language).toBe("pt-BR");
    expect(instance.t("portal.common.logout")).toBe("Sair");
    expect(localStorage.getItem("i18nextLng")).toBe("en");
  });

  it("locked to a language with fewer keys: missing ones read as English, never as raw keys", async () => {
    const instance = i18next.createInstance();
    await instance.init(buildI18nOptions("es", translations));
    expect(instance.t("nav.meetRumi")).toBe((es as { nav: { meetRumi: string } }).nav.meetRumi);
    expect(instance.t("portal.common.logout")).toBe("Logout");
  });
});

describe("config.ts and LanguageSwitcher under the build-time lock", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.resetModules();
    localStorage.clear();
  });

  async function load() {
    vi.resetModules();
    const config = await import("./config");
    const { default: LanguageSwitcher } = await import("@/components/LanguageSwitcher");
    return { config, LanguageSwitcher };
  }

  it("VITE_FORCED_LANGUAGE=pt-BR: Portuguese, html lang pt-BR, no switcher, cannot be switched away", async () => {
    vi.stubEnv("VITE_FORCED_LANGUAGE", "pt-BR");
    localStorage.setItem("i18nextLng", "en");
    const { config, LanguageSwitcher } = await load();
    expect(config.FORCED_LANGUAGE).toBe("pt-BR");
    expect(config.default.language).toBe("pt-BR");
    expect(document.documentElement.lang).toBe("pt-BR");
    expect(document.title).toBe("Rumi - Ensinar não precisa ser solitário");

    const { container } = render(<LanguageSwitcher />);
    expect(container).toBeEmptyDOMElement();

    await config.default.changeLanguage("en");
    expect(config.default.language).toBe("pt-BR");
  });

  it("no VITE_FORCED_LANGUAGE: English by default and the switcher is shown", async () => {
    vi.stubEnv("VITE_FORCED_LANGUAGE", "");
    const { config, LanguageSwitcher } = await load();
    expect(config.FORCED_LANGUAGE).toBeNull();
    await config.default.changeLanguage("en");
    expect(config.default.language).toBe("en");
    const { container } = render(<LanguageSwitcher />);
    expect(container).not.toBeEmptyDOMElement();
  });
});
