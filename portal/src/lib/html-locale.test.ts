import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { localizeIndexHtml } from "./html-locale.cjs";
import ptBR from "@/i18n/locales/pt-BR.json";

// A build locked to one language (VITE_FORCED_LANGUAGE) must not ship an
// English page shell: lang attribute, tab title and link-preview text.

const indexHtml = readFileSync(path.resolve(__dirname, "../../index.html"), "utf8");

describe("localizeIndexHtml", () => {
  const html = localizeIndexHtml(indexHtml, "pt-BR", ptBR.meta);

  it("sets html lang to the locked language", () => {
    expect(html).toMatch(/<html lang="pt-BR">/);
  });

  it("replaces the title and every preview title/description", () => {
    expect(html).toContain("<title>Rumi - Ensinar não precisa ser solitário</title>");
    expect(html).not.toMatch(/Not Teaching Alone|teaching companion|WhatsApp/);
    expect(html.match(/Ensinar não precisa ser solitário"/g)).toHaveLength(2);
  });

  it("escapes what it writes", () => {
    const out = localizeIndexHtml('<html lang="en"><title>x</title>', "pt-BR", { title: 'a "b" <c>' });
    expect(out).toBe('<html lang="pt-BR"><title>a &quot;b&quot; &lt;c&gt;</title>');
  });

  it("only touches lang when there are no meta strings", () => {
    expect(localizeIndexHtml(indexHtml, "es")).toBe(indexHtml.replace('<html lang="en">', '<html lang="es">'));
  });
});
