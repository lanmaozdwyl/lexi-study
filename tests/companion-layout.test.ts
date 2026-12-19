import assert from "node:assert/strict";
import test from "node:test";
import { dialogueAnchor, dockPosition } from "../lib/companion-layout.ts";

const desktop = { width: 1340, height: 840 };
const lane = { left: 389, right: 1149, sidebar: 198, topbar: 58 };

test("keep a chosen spot and only project the axes that overlap study controls", () => {
  assert.deepEqual(dockPosition({ x: 250, y: 160 }, desktop, 88, lane), { x: 250, y: 160 });
  assert.deepEqual(dockPosition({ x: -10, y: 5 }, desktop, 88, lane), { x: 210, y: 70 });
  assert.deepEqual(dockPosition({ x: 525, y: 350 }, desktop, 88, lane), { x: 289, y: 350 });
  assert.deepEqual(dockPosition({ x: 920, y: 850 }, desktop, 88, lane), { x: 1161, y: 740 });
});

test("narrowing or entering focus mode never blocks the reading column or mutates the saved spot", () => {
  const saved = Object.freeze({ x: 275, y: 136 });
  const narrow = { left: 319, right: 1079, sidebar: 198, topbar: 58 };
  const focus = { left: 280, right: 1060, sidebar: 0, topbar: 0 };
  assert.equal(dockPosition(saved, { width: 1200, height: 695 }, 88, narrow).x, 219);
  assert.equal(dockPosition(saved, desktop, 88, focus).x, 180);
  assert.deepEqual(dockPosition(saved, desktop, 88, lane), saved);
  // When only one margin can hold the character, use that margin.
  assert.equal(dockPosition(saved, desktop, 88, { ...lane, left: 300 }).x, 1161);
  assert.equal(dockPosition({ x: 1110, y: 100 }, desktop, 88, { ...lane, right: 1260 }).x, 289);
});

test("outside study, floating positions only respect viewport edges", () => {
  const view = { width: 1024, height: 640 };
  assert.deepEqual(dockPosition({ x: 1250, y: 742 }, view, 88), { x: 924, y: 540 });
  assert.deepEqual(dockPosition({ x: 500, y: 300 }, view, 88), { x: 500, y: 300 });
});

test("a growing answer keeps the near edge anchored and fits all four corners", () => {
  const small = { width: 372, height: 230 };
  const big = { width: 372, height: 580 };
  const left = { x: 294, y: 204 };
  const right = { x: 1200, y: 760 };
  assert.deepEqual(dialogueAnchor(left, desktop, small), { left: 258, top: 168, origin: "left top" });
  assert.equal(dialogueAnchor(left, desktop, big).top, 168);
  const beside = dialogueAnchor(left, desktop, big, lane);
  assert.ok(beside.left + big.width <= lane.left && beside.left + big.width > left.x);
  assert.equal(dialogueAnchor(right, desktop, big, lane).left, desktop.width - big.width - 12);
  assert.equal(dialogueAnchor(right, desktop, big).top + big.height,
    dialogueAnchor(right, desktop, small).top + small.height);
  for (const x of [0, desktop.width]) {
    for (const y of [0, desktop.height]) {
      const panel = dialogueAnchor({ x, y }, desktop, big);
      assert.ok(panel.left >= 12 && panel.left + big.width <= desktop.width - 12);
      assert.ok(panel.top >= 12 && panel.top + big.height <= desktop.height - 12);
    }
  }
});
