import assert from "node:assert/strict";
import test from "node:test";
import { easeOutExpo, interpolateNumber } from "../lib/number-motion.ts";

test("easeOutExpo clamps out-of-range inputs and satisfies exponential deceleration", () => {
  assert.equal(easeOutExpo(-1), 0);
  assert.equal(easeOutExpo(-0.001), 0);
  assert.equal(easeOutExpo(0), 0);

  assert.equal(easeOutExpo(1), 1);
  assert.equal(easeOutExpo(1.001), 1);
  assert.equal(easeOutExpo(4), 1);

  assert.equal(easeOutExpo(Number.NaN), 0);

  const quarter = easeOutExpo(0.25);
  const mid = easeOutExpo(0.5);
  const threeQuarters = easeOutExpo(0.75);

  assert.ok(mid > 0.5, `expected easeOutExpo(0.5) > 0.5 for fast deceleration, got ${mid}`);
  assert.ok(quarter > 0 && quarter < mid);
  assert.ok(mid < threeQuarters && threeQuarters < 1);
});

test("interpolateNumber rounds cleanly, clamps progress, and supports ascending and descending ranges", () => {
  assert.equal(interpolateNumber(0, 4500, -0.5), 0);
  assert.equal(interpolateNumber(0, 4500, 0), 0);
  assert.equal(interpolateNumber(0, 4500, 1), 4500);
  assert.equal(interpolateNumber(0, 4500, 1.5), 4500);

  const early = interpolateNumber(0, 4500, 0.2);
  const middle = interpolateNumber(0, 4500, 0.5);
  const late = interpolateNumber(0, 4500, 0.85);

  assert.equal(Number.isInteger(early), true);
  assert.equal(Number.isInteger(middle), true);
  assert.equal(Number.isInteger(late), true);
  assert.ok(early > 0 && early < middle && middle < late && late < 4500);
  assert.ok(middle > 2250, `expected fast ease-out progression past halfway at 0.5, got ${middle}`);

  // Descending range 100 -> 20
  assert.equal(interpolateNumber(100, 20, -1), 100);
  assert.equal(interpolateNumber(100, 20, 0), 100);
  assert.equal(interpolateNumber(100, 20, 1), 20);
  assert.equal(interpolateNumber(100, 20, 2), 20);

  const descMid = interpolateNumber(100, 20, 0.5);
  assert.equal(Number.isInteger(descMid), true);
  assert.ok(descMid < 60 && descMid > 20, `expected 100 -> 20 at 0.5 to be between 20 and 60, got ${descMid}`);

  // Fractional endpoints round to integer and avoid -0
  assert.equal(interpolateNumber(-0.1, 10.6, 0), 0);
  assert.equal(interpolateNumber(-0.1, 10.6, 1), 11);
});
