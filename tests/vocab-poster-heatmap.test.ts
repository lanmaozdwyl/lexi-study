import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { assertPureEs5 } from "../lib/browser-compat.ts";
import { buildActivityHeatmap } from "../lib/study-heatmap.ts";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "../lib/theme.ts";
import {
  downloadCanvasPng,
  renderCheckinPosterCanvas,
  renderVocabPosterCanvas,
} from "../lib/vocab-poster.ts";
import {
  VOCAB_HISTORY_KEY,
  extractBlindSpots,
  readVocabHistory,
  saveVocabHistory,
  type VocabAnswer,
  type VocabTestPool,
} from "../lib/vocab-test.ts";

test("extractBlindSpots filters missed/unknown, resolves missing metadata from pool, deduplicates, and sorts by band", () => {
  const pool: VocabTestPool = {
    bands: [
      {
        band: 1,
        minRank: 501,
        maxRank: 1200,
        words: [
          {
            id: "dict-eat",
            word: "eat",
            phonetic: "/i:t/",
            pos: "verb",
            meaning: "v. 吃, 腐蚀",
            distractors: ["a", "b", "c"],
          },
        ],
      },
      {
        band: 5,
        minRank: 5201,
        maxRank: 7500,
        words: [
          {
            id: "dict-chorus",
            word: "chorus",
            phonetic: "/'kɒ:rәs/",
            pos: "noun",
            meaning: "n. 合唱队, 齐声",
            distractors: ["a", "b", "c"],
          },
        ],
      },
      {
        band: 8,
        minRank: 14501,
        maxRank: 20000,
        words: [
          {
            id: "dict-ephemeral",
            word: "ephemeral",
            phonetic: "/ɪˈfemərəl/",
            pos: "adj",
            meaning: "a. 短暂的, 朝生暮死的",
            distractors: ["a", "b", "c"],
          },
        ],
      },
    ],
  };

  const answers: VocabAnswer[] = [
    {
      band: 5,
      wordId: "dict-chorus",
      word: "chorus",
      correct: false,
      unknown: false,
    },
    {
      band: 8,
      wordId: "dict-ephemeral",
      word: "ephemeral",
      meaning: "a. 短暂的, 朝生暮死的",
      phonetic: "/ɪˈfemərəl/",
      pos: "adj",
      correct: false,
      unknown: true,
    },
    {
      band: 3,
      wordId: "dict-known",
      word: "habit",
      meaning: "n. 习惯",
      phonetic: "/'hæbit/",
      pos: "noun",
      correct: true,
      unknown: false,
    },
    {
      band: 1,
      wordId: "dict-eat",
      word: "eat",
      correct: true,
      unknown: true,
    },
    {
      band: 5,
      wordId: "dict-chorus",
      word: "chorus",
      correct: false,
      unknown: true,
    },
  ];

  const spots = extractBlindSpots(answers, pool);
  assert.equal(spots.length, 3);
  assert.deepEqual(
    spots.map((s) => s.wordId),
    ["dict-eat", "dict-chorus", "dict-ephemeral"],
  );
  assert.deepEqual(spots[0], {
    wordId: "dict-eat",
    word: "eat",
    meaning: "v. 吃, 腐蚀",
    phonetic: "/i:t/",
    pos: "verb",
    band: 1,
    unknown: true,
  });
  assert.deepEqual(spots[1], {
    wordId: "dict-chorus",
    word: "chorus",
    meaning: "n. 合唱队, 齐声",
    phonetic: "/'kɒ:rәs/",
    pos: "noun",
    band: 5,
    unknown: false,
  });
  assert.equal(spots[2].unknown, true);
});

test("vocab history helpers safely handle missing window and persist max 10 entries in localStorage", () => {
  assert.deepEqual(readVocabHistory(), []);
  assert.equal(VOCAB_HISTORY_KEY, "lexi-vocab-test-history-v1");

  const store = new Map<string, string>();
  const events: string[] = [];
  const originalWindow = globalThis.window;
  const originalEvent = globalThis.Event;

  class MockEvent {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  }

  Object.defineProperty(globalThis, "Event", { value: MockEvent, configurable: true });
  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
      },
      dispatchEvent: (ev: { type: string }) => {
        events.push(ev.type);
        return true;
      },
    },
    configurable: true,
  });

  try {
    store.set(VOCAB_HISTORY_KEY, "{broken json");
    assert.deepEqual(readVocabHistory(), []);

    for (let i = 1; i <= 12; i++) {
      saveVocabHistory({
        at: `2026-12-${String(i).padStart(2, "0")}T10:00:00.000Z`,
        estimatedVocab: 3000 + i * 100,
        levelLabel: "大学四级水平",
        recommendedBookId: "official-cet4",
        recommendedBookName: "大学英语四级",
        blindSpotCount: i,
      });
    }

    const saved = readVocabHistory();
    assert.equal(saved.length, 10);
    assert.equal(saved[0].estimatedVocab, 4200);
    assert.equal(saved[9].estimatedVocab, 3300);
    assert.equal(events.length, 12);
    assert.equal(events[0], "lexi-vocab-history-change");
  } finally {
    Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    Object.defineProperty(globalThis, "Event", { value: originalEvent, configurable: true });
  }
});

test("vocab-poster exports are safely importable in Node without browser globals", () => {
  assert.equal(typeof renderVocabPosterCanvas, "function");
  assert.equal(typeof renderCheckinPosterCanvas, "function");
  assert.equal(typeof downloadCanvasPng, "function");
  assert.doesNotThrow(() => downloadCanvasPng({} as HTMLCanvasElement, "test.png"));
});

test("THEME_INIT_SCRIPT passes assertPureEs5 and applies data-theme inside vm.Script", () => {
  assertPureEs5(THEME_INIT_SCRIPT);
  assert.doesNotThrow(() => new vm.Script(THEME_INIT_SCRIPT));

  function runThemeInit(storedValue: string | null, throwOnGet = false) {
    const attrs: Record<string, string> = {};
    const sandbox = {
      document: {
        documentElement: {
          setAttribute(name: string, val: string) {
            attrs[name] = val;
          },
          getAttribute(name: string) {
            return attrs[name] ?? null;
          },
        },
      },
      localStorage: {
        getItem(key: string) {
          assert.equal(key, THEME_STORAGE_KEY);
          if (throwOnGet) throw new Error("SecurityError");
          return storedValue;
        },
      },
    };
    const script = new vm.Script(THEME_INIT_SCRIPT);
    script.runInNewContext(sandbox);
    return attrs;
  }

  assert.equal(runThemeInit("dark")["data-theme"], "dark");
  assert.equal(runThemeInit("light")["data-theme"], "light");
  assert.equal(runThemeInit("system")["data-theme"], undefined);
  assert.equal(runThemeInit(null)["data-theme"], undefined);
  assert.doesNotThrow(() => assert.equal(runThemeInit(null, true)["data-theme"], undefined));
});

test("buildActivityHeatmap handles empty activity, 52 weeks, leap day 2024-02-29, levels 0-4, and streaks", () => {
  const now = new Date(2024, 2, 1, 12, 0, 0, 0); // 2024-03-01 (Friday)

  const empty = buildActivityHeatmap({}, now, 52);
  assert.equal(empty.weeks.length, 52);
  assert.equal(empty.totalActiveDays, 0);
  assert.equal(empty.totalEntries, 0);
  assert.equal(empty.longestStreak, 0);
  assert.equal(empty.currentStreak, 0);
  for (const week of empty.weeks) {
    assert.equal(week.cells.length, 7);
    for (const cell of week.cells) {
      assert.equal(cell.count, 0);
      assert.equal(cell.level, 0);
    }
  }

  const makeWords = (n: number) => Array.from({ length: n }, (_, i) => `dict-w${i}`);

  const activity: Record<string, string[]> = {
    // Past 5-day streak in Jan 2024 (longer than currentStreak)
    "2024-01-10": makeWords(1),  // level 1
    "2024-01-11": makeWords(4),  // level 1
    "2024-01-12": makeWords(5),  // level 2
    "2024-01-13": makeWords(14), // level 2
    "2024-01-14": makeWords(15), // level 3
    // Recent 3-day streak ending on 2024-02-29 (today 2024-03-01 has 0 -> streak still 3 from yesterday)
    "2024-02-27": makeWords(29), // level 3
    "2024-02-28": makeWords(30), // level 4
    "2024-02-29": makeWords(42), // level 4 (leap day)
    // Future date should be ignored
    "2024-03-02": makeWords(10),
  };

  const data = buildActivityHeatmap(activity, now, 52);
  assert.equal(data.weeks.length, 52);
  assert.equal(data.totalActiveDays, 8);
  assert.equal(data.totalEntries, 1 + 4 + 5 + 14 + 15 + 29 + 30 + 42);
  assert.equal(data.longestStreak, 5);
  assert.equal(data.currentStreak, 3);

  const flat = data.weeks.flatMap((w) => w.cells);
  const byDate = new Map(flat.map((c) => [c.date, c]));

  assert.equal(byDate.get("2024-01-10")?.level, 1);
  assert.equal(byDate.get("2024-01-11")?.level, 1);
  assert.equal(byDate.get("2024-01-12")?.level, 2);
  assert.equal(byDate.get("2024-01-13")?.level, 2);
  assert.equal(byDate.get("2024-01-14")?.level, 3);
  assert.equal(byDate.get("2024-02-27")?.level, 3);
  assert.equal(byDate.get("2024-02-28")?.level, 4);
  assert.equal(byDate.get("2024-02-29")?.level, 4);
  assert.equal(byDate.get("2024-02-29")?.inFuture, false);
  assert.equal(byDate.get("2024-03-01")?.level, 0);
  assert.equal(byDate.get("2024-03-01")?.inFuture, false);
  assert.equal(byDate.get("2024-03-02")?.inFuture, true);
  assert.equal(byDate.get("2024-03-02")?.count, 0);

  // Month labels present
  const monthLabels = data.weeks.map((w) => w.monthLabel).filter(Boolean);
  assert.ok(monthLabels.includes("1月"));
  assert.ok(monthLabels.includes("2月"));

  // When today also has activity, currentStreak increments to 4
  const withToday = buildActivityHeatmap({ ...activity, "2024-03-01": makeWords(2) }, now, 52);
  assert.equal(withToday.currentStreak, 4);
  assert.equal(withToday.longestStreak, 5);
});
