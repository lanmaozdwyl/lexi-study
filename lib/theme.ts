export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "lexi-theme-v1";
export const THEME_CHANGE_EVENT = "lexi-theme-change";

/**
 * Pure ES5 inline theme initialization script.
 * Executes synchronously in <head> before first paint to prevent light/dark flash.
 */
export const THEME_INIT_SCRIPT = [
  "(function () {",
  "  try {",
  '    var storage = typeof localStorage !== "undefined" ? localStorage : (typeof window !== "undefined" ? window.localStorage : null);',
  "    if (!storage) return;",
  '    var value = storage.getItem("' + THEME_STORAGE_KEY + '");',
  '    if ((value === "dark" || value === "light") && typeof document !== "undefined" && document.documentElement) {',
  '      document.documentElement.setAttribute("data-theme", value);',
  "    }",
  "  } catch (e) {}",
  "})();",
].join("\n");

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (value === "dark" || value === "light") return value;
  } catch {
    // Ignore blocked storage contexts
  }
  return "system";
}

export function resolveEffectiveTheme(pref?: ThemePreference): "light" | "dark" {
  const current = pref ?? readThemePreference();
  if (current === "dark" || current === "light") return current;
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyThemePreference(pref: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    if (pref === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    }
  } catch {
    // Ignore blocked storage contexts
  }

  if (typeof document !== "undefined" && document.documentElement) {
    if (pref === "dark" || pref === "light") {
      document.documentElement.setAttribute("data-theme", pref);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }

  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}
