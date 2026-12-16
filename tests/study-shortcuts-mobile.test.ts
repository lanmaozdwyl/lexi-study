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

test("STUDY_SHORTCUTS preserves all 9 dashboard shortcut routes, labels, prefetch flags, and import span", () => {
  assert.equal(STUDY_SHORTCUTS.length, 9);
  assert.deepEqual(
    STUDY_SHORTCUTS.map((item) => item.href),
    [
      "/mistakes",
      "/stats#review",
      "/collection",
      "/practice?scope=all",
      "/reports",
      "/stats#spelling",
      "/wordbooks#offline",
      "/account/check-export",
      "/wordbooks/import",
    ],
  );
  assert.equal(STUDY_SHORTCUTS[3].label, "专项练习");
  assert.equal(STUDY_SHORTCUTS[8].fullWidth, true);
  assert.deepEqual(
    STUDY_SHORTCUTS.filter((item) => item.prefetch === false).map((item) => item.href),
    ["/mistakes", "/stats#review", "/account/check-export", "/wordbooks/import"],
  );
});

test("partitionStudyShortcuts keeps core and secondary entries distinct and exhaustive", () => {
  const groups = partitionStudyShortcuts();
  assert.equal(groups.core.length, PRIMARY_SHORTCUT_COUNT);
  assert.equal(groups.secondary.length, 5);
  assert.equal(groups.all.length, 9);
  assert.deepEqual(
    groups.core.map((item) => item.href),
    ["/mistakes", "/stats#review", "/collection", "/practice?scope=all"],
  );
  assert.ok(groups.secondary.some((item) => item.href === "/reports"));
  assert.ok(groups.secondary.some((item) => item.href === "/wordbooks/import"));
});

test("getVisibleShortcuts keeps all 9 entries expanded by default and on desktop even when collapsed", () => {
  assert.equal(getVisibleShortcuts(false, true).length, 9);
  assert.equal(getVisibleShortcuts(false, false).length, 9);
  assert.equal(getVisibleShortcuts(true, false).length, 9);

  const collapsedNarrow = getVisibleShortcuts(true, true);
  assert.equal(collapsedNarrow.length, PRIMARY_SHORTCUT_COUNT);
  assert.deepEqual(
    collapsedNarrow.map((item) => item.href),
    ["/mistakes", "/stats#review", "/collection", "/practice?scope=all"],
  );
});

test("toggle state, breakpoints, and touch target constants match mobile accessibility thresholds", () => {
  assert.equal(TARGET_TOUCH_MIN_HEIGHT_PX, 46);
  assert.ok(TARGET_TOUCH_MIN_HEIGHT_PX >= 44);
  assert.deepEqual(MOBILE_BREAKPOINTS, { tablet: 820, compact: 640, narrow: 480 });

  assert.deepEqual(getShortcutsToggleState(false), {
    expanded: true,
    label: "收起次要入口",
    hiddenCount: 0,
  });
  assert.deepEqual(getShortcutsToggleState(true), {
    expanded: false,
    label: "展开次要入口",
    hiddenCount: 5,
  });

  assert.equal(toggleShortcutsCollapsed(false), true);
  assert.equal(toggleShortcutsCollapsed(true), false);

  assert.equal(isSecondaryShortcutCollapsed("core", true, true), false);
  assert.equal(isSecondaryShortcutCollapsed("secondary", false, true), false);
  assert.equal(isSecondaryShortcutCollapsed("secondary", true, false), false);
  assert.equal(isSecondaryShortcutCollapsed("secondary", true, true), true);
});
