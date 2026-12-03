import { describe, it, expect } from "vitest";
import en from "./locales/en.json";
import ptBR from "./locales/pt-BR.json";

// A deployment locked to Brazilian Portuguese must never fall back to English,
// so pt-BR has to translate every key en.json has, keep each interpolation
// placeholder (a missing {{name}} would print nothing; a renamed one would
// print the raw braces) and keep any markup the screen expects.

type Tree = Record<string, unknown>;

function flatten(tree: unknown, prefix = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (tree !== null && typeof tree === "object") {
    for (const [key, value] of Object.entries(tree as Tree)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === "object") {
        for (const [k, v] of flatten(value, path)) out.set(k, v);
      } else {
        out.set(path, value);
      }
    }
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

const enKeys = flatten(en);
const ptKeys = flatten(ptBR);

describe("pt-BR locale", () => {
  it("has every key en.json has", () => {
    const missing = [...enKeys.keys()].filter((k) => !ptKeys.has(k));
    expect(missing).toEqual([]);
  });

  it("translates every key to a non-empty string (a deliberately empty source stays empty)", () => {
    const empty = [...enKeys.entries()]
      .filter(([k, v]) => typeof v === "string" && v !== "" && (typeof ptKeys.get(k) !== "string" || ptKeys.get(k) === ""))
      .map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("keeps the same interpolation placeholders and markup as English", () => {
    const drift = [...enKeys.entries()]
      .filter(([, v]) => typeof v === "string")
      .filter(([k, v]) => {
        const pt = String(ptKeys.get(k) ?? "");
        return placeholders(v as string).join() !== placeholders(pt).join() || tags(v as string).join() !== tags(pt).join();
      })
      .map(([k]) => k);
    expect(drift).toEqual([]);
  });

  it("covers the portal, not just the landing page", () => {
    expect(ptKeys.get("portal.common.loading")).toBe("Carregando...");
    expect(ptKeys.get("portal.common.logout")).toBe("Sair");
    expect(ptKeys.get("portal.common.downloadPdf")).toBe("Baixar PDF");
    expect(ptKeys.get("portal.reading.accuracy")).toBe("Precisão");
    expect(String(ptKeys.get("portal.reading.wordsPerMinute"))).toMatch(/PCPM \(palavras corretas por minuto\)/);
  });
});
