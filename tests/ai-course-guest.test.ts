import assert from "node:assert/strict";
import { test } from "node:test";

test("guest-only builds carry forward unscoped history on first write and never assign it to an account", async t => {
  const original = process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW;
  const before = Object.getOwnPropertyDescriptor(globalThis, "window");
  t.after(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW;
    else process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW = original;
    if (before) Object.defineProperty(globalThis, "window", before);
    else Reflect.deleteProperty(globalThis, "window");
  });
  process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW = "1";
  const { AI_COURSE_STORAGE_KEY: key, readAiCourseState, recordAiStageResult } = await import("../lib/ai-course-store.ts");
  const { ACTIVE_KEY, ACCESS_KEY } = await import("../public/offline-store.js");
  const { BYOK_STORAGE_KEY, readByokConfig } = await import("../lib/byok-ai.ts");
  const legacy = JSON.stringify({ abilities: { translation: { total: 4, passed: 2 } } });
  const data = new Map([
    [key, legacy],
    [BYOK_STORAGE_KEY, JSON.stringify({ baseUrl: "https://model.invalid/v1", model: "mock", apiKey: "guest-only" })],
  ]);
  const localStorage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) };
  Object.defineProperty(globalThis, "window", { configurable: true, value: Object.assign(new EventTarget(), { localStorage }) });
  assert.equal(readAiCourseState().abilities.translation.total, 4);
  assert.equal(readByokConfig()?.apiKey, "guest-only");
  recordAiStageResult("translation", true);
  assert.equal(data.get(key), legacy);
  assert.ok(data.has(key + ":guest"));
  for (const k of [ACTIVE_KEY, ACCESS_KEY]) data.set(k, "other");
  assert.equal(readAiCourseState().abilities.translation.total, 0);
  assert.equal(readByokConfig(), null);
  for (const k of [ACTIVE_KEY, ACCESS_KEY]) data.delete(k);
  assert.deepEqual(readAiCourseState().abilities.translation, { total: 5, passed: 3 });
});
