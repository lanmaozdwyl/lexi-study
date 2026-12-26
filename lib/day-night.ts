import { applyThemePreference, readThemePreference, THEME_STORAGE_KEY } from "./theme.ts";

export const CLOCK_KEY = "lexi-day-night-v1";
export const TURN_EVENT = "lexi-study-turn";
export type Clock = { day: string; night: string; quiet: boolean };
export type Appearance = Clock & { mode: "auto" | "light" | "dark" };
export const DEFAULT_CLOCK: Clock = { day: "06:00", night: "18:00", quiet: false };
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function validClock(value?: Partial<Clock> | null): value is Clock {
  return typeof value?.day === "string" && typeof value.night === "string"
    && timePattern.test(value.day) && timePattern.test(value.night) && value.day !== value.night
    && typeof value.quiet === "boolean";
}

export function themeAt({ day, night, mode }: Appearance, date = new Date()) {
  if (mode !== "auto") return mode;
  const time = [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
  const daytime = day < night ? time >= day && time < night : time >= day || time < night;
  return daytime ? "light" : "dark";
}

// The existing ES5 initializer handles fixed themes. Set the clock and motion
// before paint, even on phones where storage is unavailable.
export const CLOCK_INIT_SCRIPT = [
  "(function () {",
  "var root=document.documentElement, p, t=new Date(), m=t.getHours()*60+t.getMinutes();",
  "var day=" + JSON.stringify(DEFAULT_CLOCK.day) + ", night=" + JSON.stringify(DEFAULT_CLOCK.night) + ", clock=" + timePattern.toString() + ";",
  "function minutes(s){return Number(s.slice(0,2))*60+Number(s.slice(3));}",
  'try {p=JSON.parse(localStorage.getItem("' + CLOCK_KEY + '"));} catch(e) {}',
  'if(p && typeof p.day==="string" && typeof p.night==="string" && typeof p.quiet==="boolean" && clock.test(p.day) && clock.test(p.night) && p.day!==p.night){',
  '  day=p.day;night=p.night;if(p.quiet)root.setAttribute("data-quiet","");',
  "}",
  'if(root.getAttribute("data-theme"))return;',
  "var a=minutes(day),b=minutes(night),light=a<b?m>=a&&m<b:m>=a||m<b;",
  'root.setAttribute("data-theme",light?"light":"dark");',
  "})();",
].join("\n");

let temporary: Appearance | undefined;

export function readAppearance(): Appearance {
  if (temporary) return temporary;
  const pref = readThemePreference();
  const mode = pref === "system" ? "auto" : pref;
  try {
    const stored = JSON.parse(window.localStorage.getItem(CLOCK_KEY) ?? "null");
    if (validClock(stored)) return { day: stored.day, night: stored.night, quiet: stored.quiet, mode };
  } catch { /* Private browsing can disable storage. */ }
  return { ...DEFAULT_CLOCK, mode };
}

export function paintAppearance(settings: Appearance) {
  const root = document.documentElement;
  const theme = themeAt(settings);
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  root.toggleAttribute("data-quiet", settings.quiet || (memory !== undefined && memory <= 2));
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#0c1227" : "#fcf8ef";
}

export function saveAppearance(settings: Appearance) {
  const { mode, ...clock } = settings;
  if (!validClock(clock)) return false;
  temporary = undefined;
  try {
    window.localStorage.setItem(CLOCK_KEY, JSON.stringify(clock));
    applyThemePreference(mode === "auto" ? "system" : mode);
    if (localStorage.getItem(THEME_STORAGE_KEY) !== (mode === "auto" ? null : mode)) temporary = settings;
  } catch {
    temporary = settings;
  }
  paintAppearance(settings);
  return !temporary;
}
