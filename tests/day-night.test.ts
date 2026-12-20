import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { assertPureEs5 } from "../lib/browser-compat.ts";
import { CLOCK_INIT_SCRIPT, CLOCK_KEY, DEFAULT_CLOCK, themeAt, validClock, type Appearance } from "../lib/day-night.ts";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "../lib/theme.ts";

const automatic: Appearance = { mode: "auto", ...DEFAULT_CLOCK };

function initial(settings: Appearance, time: Date, blocked = false) {
  const attrs = new Map<string, string>();
  const storage = new Map([[CLOCK_KEY, JSON.stringify(settings)]]);
  if (settings.mode !== "auto") storage.set(THEME_STORAGE_KEY, settings.mode);
  const script = new vm.Script(THEME_INIT_SCRIPT + "\n" + CLOCK_INIT_SCRIPT);
  script.runInNewContext({
    Date: class extends Date { constructor() { super(time); } },
    document: { documentElement: {
      setAttribute(name: string, value: string) { attrs.set(name, value); },
      getAttribute(name: string) { return attrs.get(name) ?? null; },
    } },
    localStorage: { getItem(key: string) {
      if (blocked) throw new Error("Private browsing");
      return storage.get(key) ?? null;
    } },
  });
  return attrs;
}

test("day and night start at the selected local minute, including overnight schedules", () => {
  assertPureEs5(CLOCK_INIT_SCRIPT);
  const overnight = { ...automatic, day: "21:35", night: "05:30", quiet: true };
  for (const [hour, minute, standard, shifted] of [
    [0, 0, "dark", "light"], [5, 29, "dark", "light"], [5, 30, "dark", "dark"],
    [5, 59, "dark", "dark"], [6, 0, "light", "dark"], [17, 59, "light", "dark"],
    [18, 0, "dark", "dark"], [21, 34, "dark", "dark"], [21, 35, "dark", "light"],
  ] as const) {
    const date = new Date(2026, 11, 20, hour, minute);
    assert.equal(themeAt(automatic, date), standard);
    assert.equal(themeAt(overnight, date), shifted);
    for (const settings of [automatic, overnight]) {
      const result = initial(settings, date);
      assert.equal(result.get("data-theme"), themeAt(settings, date));
      assert.equal(result.has("data-quiet"), settings.quiet);
    }
  }
});

test("existing manual preferences win, storage failures and malformed clocks use default hours", () => {
  for (const value of [null, {}, { ...DEFAULT_CLOCK, day: "9:5" }, { ...DEFAULT_CLOCK, night: "24:00" },
    { ...DEFAULT_CLOCK, day: "18:00" }, { ...DEFAULT_CLOCK, quiet: 1 }]) {
    assert.equal(validClock(value as Appearance), false);
  }
  for (const mode of ["light", "dark"] as const) {
    for (const hour of [3, 12, 20]) {
      const date = new Date(2026, 11, 20, hour);
      const fixed = { ...automatic, mode, quiet: true };
      assert.equal(initial(fixed, date).get("data-theme"), mode);
      assert.equal(themeAt(fixed, date), mode);
      assert.equal(initial(fixed, date, true).get("data-theme"), themeAt(automatic, date));
      assert.equal(initial({ ...automatic, night: "00:90" }, date).get("data-theme"), themeAt(automatic, date));
    }
  }
});
