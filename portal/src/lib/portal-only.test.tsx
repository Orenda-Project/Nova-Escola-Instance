import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { resolveIsPortal, resolvePortalOnly } from "./app-target.cjs";

// VITE_PORTAL_ONLY: a deployment served from a host that is not a `portal.`
// subdomain (a platform-assigned hostname) would show the marketing site at
// "/". With the flag, "/" is the portal's entry (login or the dashboard) and
// the marketing pages send teachers to the portal login. Unset, nothing
// changes. (The repo-root Jest suite, tests/portal/app-target.test.js, covers
// the rest of resolveIsPortal.)

describe("resolvePortalOnly", () => {
  it.each(["true", "TRUE", " true ", "1", "yes", true])("turns on for %j", (raw) => {
    expect(resolvePortalOnly(raw)).toBe(true);
  });

  it.each([undefined, null, "", "false", "0", "no", "ture", false, 1])("stays off for %j", (raw) => {
    expect(resolvePortalOnly(raw)).toBe(false);
  });
});

describe("resolveIsPortal with portalOnly", () => {
  it("a portal-only build serves the portal on any hostname", () => {
    expect(resolveIsPortal({ portalOnly: true, hostname: "dashboard-production-abcd.up.railway.app" })).toBe(true);
    expect(resolveIsPortal({ portalOnly: true, hostname: "localhost" })).toBe(true);
  });

  it("without it, hostname rules are unchanged", () => {
    expect(resolveIsPortal({ hostname: "dashboard-production-abcd.up.railway.app" })).toBe(false);
    expect(resolveIsPortal({ portalOnly: false, hostname: "example.org" })).toBe(false);
    expect(resolveIsPortal({ portalOnly: false, hostname: "portal.example.org" })).toBe(true);
    expect(resolveIsPortal({ portalOnly: false, isNative: true })).toBe(true);
  });
});

vi.mock("@/portal/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, login: vi.fn(), logout: vi.fn() }),
}));

// The first test loads the whole app's module graph, which is slow under a full parallel run.
describe("App routes in a portal-only build", { timeout: 30_000 }, () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
  });

  async function renderAppAt(path: string) {
    // The landing page and the chat lookup fetch; never answer.
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    // The sonner toaster reads the colour scheme; jsdom has no matchMedia.
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }));
    window.history.pushState({}, "", path);
    vi.resetModules();
    const i18n = (await import("@/i18n/config")).default;
    await i18n.changeLanguage("en");
    const { default: App } = await import("@/App");
    return render(<App />);
  }

  it("/ shows the portal login, not the marketing landing", async () => {
    vi.stubEnv("VITE_PORTAL_ONLY", "true");
    await renderAppAt("/");
    expect(await screen.findByRole("button", { name: "Log In" })).toBeInTheDocument();
  });

  it("/how-it-works is not served: it goes to the portal login", async () => {
    vi.stubEnv("VITE_PORTAL_ONLY", "true");
    await renderAppAt("/how-it-works");
    expect(await screen.findByRole("button", { name: "Log In" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/portal/login");
  });

  it("without the flag, / is still the marketing landing on a non-portal host", async () => {
    vi.stubEnv("VITE_PORTAL_ONLY", "");
    await renderAppAt("/");
    expect(await screen.findAllByText(/teaching alone/i)).not.toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Log In" })).toBeNull();
  });
});
