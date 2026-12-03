type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The English copy, for callers (and tests) without a translator. */
const english: Translate = (key, options) =>
  key === "portal.dashboard.welcomeName" ? `Welcome back, ${String(options?.name)}!` : "Welcome back!";

/**
 * The dashboard's greeting; no name yet (Rumi may not have learned it) means
 * no name, not an empty one. Pass i18next's `t` for the active language.
 */
export function welcomeBack(firstName: string | null | undefined, t: Translate = english): string {
  const name = (firstName || "").trim();
  return name ? t("portal.dashboard.welcomeName", { name }) : t("portal.dashboard.welcome");
}
