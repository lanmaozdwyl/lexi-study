import assert from "node:assert/strict";
import test from "node:test";
import {
  MOBILE_BREAKPOINTS,
  PRIMARY_SHORTCUT_COUNT,
  STUDY_SHORTCUTS,
  TARGET_TOUCH_MIN_HEIGHT_PX,
  getShortcutsToggleState,
  getVisibleShortcuts,
  isSecondaryShortcutCollapsed,
  partitionStudyShortcuts,
  toggleShortcutsCollapsed,
} from "../lib/study-shortcuts-mobile.ts";

test("STUDY_SHORTCUTS preserves focused dashboard shortcut routes and touch contract", () => {
  assert.equal(STUDY_SHORTCUTS.length, 6);
  assert.deepEqual(
    STUDY_SHORTCUTS.map((item) => item.href),
    [
      "/vocab-test",
      "/wordbooks",
      "/collection",
      "/mistakes",
      "/practice?scope=all",
      "/reports",
    ],
  );
  assert.deepEqual(
    STUDY_SHORTCUTS.filter((item) => item.prefetch === false).map((item) => item.href),
    ["/mistakes"],
  );
});

test("partitionStudyShortcuts keeps core and secondary entries distinct and exhaustive", () => {
  const groups = partitionStudyShortcuts();
  assert.equal(groups.core.length, PRIMARY_SHORTCUT_COUNT);
  assert.equal(groups.secondary.length, 2);
  assert.equal(groups.all.length, 6);
  assert.deepEqual(
    groups.core.map((item) => item.href),
    ["/vocab-test", "/wordbooks", "/collection", "/mistakes"],
  );
  assert.ok(groups.secondary.some((item) => item.href === "/reports"));
});

test("getVisibleShortcuts keeps all 6 entries expanded by default and on desktop even when collapsed", () => {
  assert.equal(getVisibleShortcuts(false, true).length, 6);
  assert.equal(getVisibleShortcuts(false, false).length, 6);
  assert.equal(getVisibleShortcuts(true, false).length, 6);

  const collapsedNarrow = getVisibleShortcuts(true, true);
  assert.equal(collapsedNarrow.length, PRIMARY_SHORTCUT_COUNT);
  assert.deepEqual(
    collapsedNarrow.map((item) => item.href),
    ["/vocab-test", "/wordbooks", "/collection", "/mistakes"],
  );
});

test("isSecondaryShortcutCollapsed only collapses secondary items on narrow viewports", () => {
  assert.equal(isSecondaryShortcutCollapsed("secondary", true, true), true);
  assert.equal(isSecondaryShortcutCollapsed("core", true, true), false);
  assert.equal(isSecondaryShortcutCollapsed("secondary", false, true), false);
  assert.equal(isSecondaryShortcutCollapsed("secondary", true, false), false);
});

test("toggle and breakpoint helpers maintain predictable labels and dimensions", () => {
  assert.equal(TARGET_TOUCH_MIN_HEIGHT_PX, 46);
  assert.deepEqual(MOBILE_BREAKPOINTS, { tablet: 820, compact: 640, narrow: 480 });
  assert.deepEqual(getShortcutsToggleState(false), {
    expanded: true,
    label: "收起次要入口",
    hiddenCount: 0,
  });
  assert.deepEqual(getShortcutsToggleState(true), {
    expanded: false,
    label: "展开更多入口",
    hiddenCount: 2,
  });
  assert.equal(toggleShortcutsCollapsed(false), true);
  assert.equal(toggleShortcutsCollapsed(true), false);
});
