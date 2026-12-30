import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import {
  getRetentionFactor,
  readRetentionTarget,
  RETENTION_CHANGE_EVENT,
  RETENTION_PRESETS,
  RETENTION_STORAGE_KEY,
  saveRetentionTarget,
  subscribeRetentionTarget,
  type RetentionTarget,
} from "../lib/retention-target.ts";
import { applyAnswer, computeAdaptiveReview, createProgress, type WordProgress } from "../lib/study-engine.ts";
import { readProgress, recordAnswer, saveProgress } from "../lib/study-progress.ts";

function installMockWindow(options?: { throwGet?: boolean; throwSet?: boolean; throwStorageAccess?: boolean }) {
  const store = new Map<string, string>();
  const target = new EventTarget();
  const dispatchedEvents: string[] = [];

  const localStorage = {
    getItem: (key: string) => {
      if (options?.throwGet) throw new Error("getItem blocked");
      return store.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (options?.throwSet) throw new Error("setItem blocked");
      store.set(key, value);
    },
  };

  const mockWindow = Object.assign(target, {});
  if (options?.throwStorageAccess) {
    Object.defineProperty(mockWindow, "localStorage", {
      get() {
        throw new Error("localStorage access denied");
      },
      configurable: true,
    });
  } else {
    Object.defineProperty(mockWindow, "localStorage", {
      value: localStorage,
      configurable: true,
    });
  }

  const origDispatch = target.dispatchEvent.bind(target);
  mockWindow.dispatchEvent = (event: Event) => {
    dispatchedEvents.push(event.type);
    return origDispatch(event);
  };

  Object.defineProperty(globalThis, "window", {
    value: mockWindow,
    configurable: true,
    writable: true,
  });

  return { store, mockWindow, dispatchedEvents };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("lib/retention-target", () => {
  it("exposes expected presets, storage key, and event constants", () => {
    assert.equal(RETENTION_STORAGE_KEY, "lexi-retention-target-v1");
    assert.equal(RETENTION_CHANGE_EVENT, "lexi-retention-target-change");
    assert.deepEqual(
      RETENTION_PRESETS.map((p) => [p.id, p.shortLabel, p.percent, p.factor]),
      [
        ["relaxed", "85%", 85, 1.25],
        ["standard", "90%", 90, 1.0],
        ["intensive", "95%", 95, 0.78],
      ],
    );
    for (const preset of RETENTION_PRESETS) {
      assert.ok(preset.label.length > 0);
      assert.ok(preset.hint.length > 0);
    }
  });

  it("handles SSR safely when window is undefined", () => {
    assert.equal(readRetentionTarget(), "standard");
    assert.equal(getRetentionFactor(), 1.0);
    assert.equal(getRetentionFactor("relaxed"), 1.25);
    assert.equal(getRetentionFactor("intensive"), 0.78);
    assert.doesNotThrow(() => saveRetentionTarget("intensive"));
    const unsubscribe = subscribeRetentionTarget(() => {});
    assert.equal(typeof unsubscribe, "function");
    assert.doesNotThrow(() => unsubscribe());
  });

  it("survives missing or throwing localStorage and window event APIs", () => {
    installMockWindow({ throwStorageAccess: true });
    assert.equal(readRetentionTarget(), "standard");
    assert.doesNotThrow(() => saveRetentionTarget("relaxed"));

    installMockWindow({ throwGet: true, throwSet: true });
    assert.equal(readRetentionTarget(), "standard");
    assert.doesNotThrow(() => saveRetentionTarget("intensive"));

    Object.defineProperty(globalThis, "window", {
      value: {
        get localStorage() {
          throw new Error("denied");
        },
        addEventListener() {
          throw new Error("blocked");
        },
        removeEventListener() {
          throw new Error("blocked");
        },
        dispatchEvent() {
          throw new Error("blocked");
        },
      },
      configurable: true,
      writable: true,
    });
    assert.equal(readRetentionTarget(), "standard");
    assert.doesNotThrow(() => saveRetentionTarget("intensive"));
    const unsub = subscribeRetentionTarget(() => {});
    assert.doesNotThrow(() => unsub());
  });

  it("persists valid targets, falls back on corrupt storage, and notifies subscribers", () => {
    const { store, mockWindow, dispatchedEvents } = installMockWindow();

    assert.equal(readRetentionTarget(), "standard");

    store.set(RETENTION_STORAGE_KEY, "invalid-value");
    assert.equal(readRetentionTarget(), "standard");

    let notifications = 0;
    const unsubscribe = subscribeRetentionTarget(() => {
      notifications += 1;
    });

    saveRetentionTarget("intensive");
    assert.equal(store.get(RETENTION_STORAGE_KEY), "intensive");
    assert.equal(readRetentionTarget(), "intensive");
    assert.equal(getRetentionFactor(), 0.78);
    assert.equal(notifications, 1);
    assert.ok(dispatchedEvents.includes(RETENTION_CHANGE_EVENT));

    saveRetentionTarget("relaxed");
    assert.equal(readRetentionTarget(), "relaxed");
    assert.equal(getRetentionFactor(), 1.25);
    assert.equal(notifications, 2);

    // Matching storage event notifies, unrelated storage key does not
    mockWindow.dispatchEvent(Object.assign(new Event("storage"), { key: RETENTION_STORAGE_KEY }));
    assert.equal(notifications, 3);

    mockWindow.dispatchEvent(Object.assign(new Event("storage"), { key: "other-key" }));
    assert.equal(notifications, 3);

    // Storage clear (key: null) notifies
    mockWindow.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
    assert.equal(notifications, 4);

    // Invalid runtime value normalizes to standard
    saveRetentionTarget("bogus" as RetentionTarget);
    assert.equal(store.get(RETENTION_STORAGE_KEY), "standard");
    assert.equal(readRetentionTarget(), "standard");
    assert.equal(notifications, 5);

    unsubscribe();
    saveRetentionTarget("intensive");
    assert.equal(notifications, 5);
  });
});

describe("retentionFactor in adaptive review", () => {
  const now = new Date("2026-12-17T08:00:00Z");

  it("preserves exact default behavior when retentionFactor is omitted or 1", () => {
    const prior: WordProgress = {
      attempts: 2,
      correct: 2,
      stage: 2,
      stability: 4,
      difficulty: 5,
      dueAt: now.toISOString(),
      lastAnsweredAt: "2026-12-13T08:00:00Z",
      mistaken: false,
    };

    for (const rating of ["again", "hard", "good", "easy"] as const) {
      const correct = rating !== "again";
      assert.deepEqual(
        computeAdaptiveReview(prior, correct, now, rating),
        computeAdaptiveReview(prior, correct, now, rating, 1),
      );
      assert.deepEqual(
        computeAdaptiveReview(undefined, correct, now, rating),
        computeAdaptiveReview(undefined, correct, now, rating, Number.NaN),
      );
    }
  });

  it("keeps initial interval ordering again < hard < good < easy and monotonic across presets", () => {
    const factors = [0.78, 1.0, 1.25] as const;
    const byRating: Record<"again" | "hard" | "good" | "easy", number[]> = {
      again: [],
      hard: [],
      good: [],
      easy: [],
    };

    for (const factor of factors) {
      const again = computeAdaptiveReview(undefined, false, now, "again", factor);
      const hard = computeAdaptiveReview(undefined, true, now, "hard", factor);
      const good = computeAdaptiveReview(undefined, true, now, "good", factor);
      const easy = computeAdaptiveReview(undefined, true, now, "easy", factor);

      assert.ok(Date.parse(again.dueAt) < Date.parse(hard.dueAt));
      assert.ok(Date.parse(hard.dueAt) < Date.parse(good.dueAt));
      assert.ok(Date.parse(good.dueAt) < Date.parse(easy.dueAt));

      byRating.again.push(Date.parse(again.dueAt));
      byRating.hard.push(Date.parse(hard.dueAt));
      byRating.good.push(Date.parse(good.dueAt));
      byRating.easy.push(Date.parse(easy.dueAt));
    }

    for (const rating of ["again", "hard", "good", "easy"] as const) {
      const [intensive, standard, relaxed] = byRating[rating];
      assert.ok(intensive <= standard && standard <= relaxed);
    }

    assert.equal(computeAdaptiveReview(undefined, true, now, "easy", 0.78).stability, 2);
    assert.equal(computeAdaptiveReview(undefined, true, now, "easy", 1.0).stability, 3);
    assert.equal(computeAdaptiveReview(undefined, true, now, "easy", 1.25).stability, 4);
  });

  it("keeps subsequent review intervals strictly ordered and monotonic intensive <= standard <= relaxed", () => {
    const prior: WordProgress = {
      attempts: 3,
      correct: 3,
      stage: 2,
      stability: 5,
      difficulty: 5,
      dueAt: now.toISOString(),
      lastAnsweredAt: "2026-12-12T08:00:00Z",
      mistaken: false,
    };

    const byRating: Record<"again" | "hard" | "good" | "easy", number[]> = {
      again: [],
      hard: [],
      good: [],
      easy: [],
    };

    for (const factor of [0.78, 1.0, 1.25]) {
      const again = computeAdaptiveReview(prior, false, now, "again", factor);
      const hard = computeAdaptiveReview(prior, true, now, "hard", factor);
      const good = computeAdaptiveReview(prior, true, now, "good", factor);
      const easy = computeAdaptiveReview(prior, true, now, "easy", factor);

      assert.ok(Date.parse(again.dueAt) < Date.parse(hard.dueAt));
      assert.ok(Date.parse(hard.dueAt) < Date.parse(good.dueAt));
      assert.ok(Date.parse(good.dueAt) < Date.parse(easy.dueAt));

      byRating.again.push(Date.parse(again.dueAt));
      byRating.hard.push(Date.parse(hard.dueAt));
      byRating.good.push(Date.parse(good.dueAt));
      byRating.easy.push(Date.parse(easy.dueAt));
    }

    for (const rating of ["hard", "good", "easy"] as const) {
      const [intensive, standard, relaxed] = byRating[rating];
      assert.ok(intensive <= standard && standard <= relaxed);
      assert.ok(intensive < relaxed);
    }

    // Extreme factors clamp cleanly into [0.65, 1.4]
    assert.deepEqual(
      computeAdaptiveReview(prior, true, now, "good", 0.1),
      computeAdaptiveReview(prior, true, now, "good", 0.65),
    );
    assert.deepEqual(
      computeAdaptiveReview(prior, true, now, "good", 99),
      computeAdaptiveReview(prior, true, now, "good", 1.4),
    );
  });

  it("recordAnswer applies the stored retention target factor for local answers", () => {
    installMockWindow();
    const wordId = "dict-allocate";
    const answerIdx = officialAnswerIndex(wordId);
    const past = new Date(Date.now() - 5 * 86_400_000).toISOString();
    const seeded = createProgress();
    seeded.words[wordId] = {
      attempts: 2,
      correct: 2,
      stage: 2,
      stability: 5,
      difficulty: 5,
      dueAt: past,
      lastAnsweredAt: past,
      mistaken: false,
    };

    saveProgress(seeded);
    saveRetentionTarget("intensive");
    const intensiveRecord = recordAnswer(wordId, answerIdx, "good");

    saveProgress(seeded);
    saveRetentionTarget("relaxed");
    const relaxedRecord = recordAnswer(wordId, answerIdx, "good");

    assert.ok(intensiveRecord && relaxedRecord);
    assert.ok(intensiveRecord.stability! < relaxedRecord.stability!);
    assert.equal(readProgress().words[wordId].stability, relaxedRecord.stability);

    const current = new Date();
    const directIntensive = applyAnswer(seeded, wordId, true, current, undefined, "good", 0.78);
    const directRelaxed = applyAnswer(seeded, wordId, true, current, undefined, "good", 1.25);
    assert.ok(directIntensive.words[wordId].stability! < directRelaxed.words[wordId].stability!);
  });
});
