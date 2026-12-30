import assert from "node:assert/strict";
import test from "node:test";
import {
  buildListenPlaylist,
  DEFAULT_LISTEN_SETTINGS,
  formatSleepCountdown,
  formatZhForSpeech,
  hasSpokenExample,
  isDue,
  LISTEN_SETTINGS_KEY,
  readListenSettings,
  saveListenSettings,
  selectChineseVoice,
  shufflePlaylistWithSeed,
  stepSequenceForSettings,
  type ListenSettings,
} from "../lib/listen-player.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import type { WordItem } from "../lib/study-data.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";
import type { ImportedBook } from "../lib/wordbook-import.ts";

function makeWord(
  id: string,
  word: string,
  unit = "List 1",
  overrides: Partial<WordItem> = {},
): WordItem {
  return {
    id,
    word,
    phonetic: `/${word}/`,
    partOfSpeech: "v.",
    meaning: `${word} 的中文释义`,
    context: `Please ${word} carefully during practice.`,
    prompt: `语境猜测 ${word}`,
    choices: ["A", "B", "C", "D"],
    answerIndex: 0,
    explanation: "解析说明",
    unit,
    hasExample: true,
    ...overrides,
  };
}

function makeCustomBook(id: string, name: string, words: WordItem[]): ImportedBook {
  return {
    id,
    name,
    subtitle: "测试自建词书",
    wordIds: words.map((w) => w.id),
    category: "自定义",
    tint: "mint",
    mark: "测",
    words,
    source: "test.csv",
    importedAt: "2026-12-01T00:00:00.000Z",
  };
}

function makeVoice(
  name: string,
  lang: string,
  localService = true,
  isDefault = false,
): SpeechSynthesisVoice {
  return {
    name,
    lang,
    voiceURI: name,
    localService,
    default: isDefault,
  } as SpeechSynthesisVoice;
}

test("stepSequenceForSettings produces exact sequence for repeatCount, playZh, playExample, and blindMode", () => {
  assert.deepEqual(
    stepSequenceForSettings(
      { repeatCount: 2, playZh: true, playExample: true, blindMode: false },
      true,
    ),
    ["word", "word", "pause", "zh", "example"],
  );

  assert.deepEqual(
    stepSequenceForSettings(
      { repeatCount: 1, playZh: true, playExample: true, blindMode: true },
      true,
    ),
    ["word", "pause", "zh", "example"],
  );

  assert.deepEqual(
    stepSequenceForSettings(
      { repeatCount: 2, playZh: false, playExample: true, blindMode: false },
      false,
    ),
    ["word", "word", "pause"],
  );

  assert.deepEqual(
    stepSequenceForSettings(
      { repeatCount: 1, playZh: false, playExample: false, blindMode: true },
      true,
    ),
    ["word", "pause"],
  );
});

test("hasSpokenExample distinguishes real corpus sentences from placeholder definitions", () => {
  assert.equal(hasSpokenExample(makeWord("w1", "allocate", "List 1", { hasExample: true })), true);
  assert.equal(hasSpokenExample(makeWord("w2", "allocate", "List 1", { hasExample: undefined })), true);
  assert.equal(hasSpokenExample(makeWord("w3", "allocate", "List 1", { hasExample: false })), false);
  assert.equal(hasSpokenExample(makeWord("w4", "allocate", "List 1", { context: "   " })), false);
  assert.equal(hasSpokenExample(undefined), false);
});

test("buildListenPlaylist filters cleanly across book, due, collection, mistakes, unit, and empty fallback", (t) => {
  clearLoadedOfficialCache();
  t.after(() => clearLoadedOfficialCache());

  const officialWords = [
    makeWord("dict-alpha", "alpha", "List 1"),
    makeWord("dict-beta", "beta", "List 1"),
    makeWord("dict-gamma", "gamma", "List 2"),
  ];
  registerLoadedOfficialBook("official-cet4", officialWords);

  const customWords = [
    makeWord("custom-delta", "delta", "Unit A"),
    makeWord("custom-epsilon", "epsilon", "Unit B"),
  ];
  const archivedWords = [makeWord("custom-zeta", "zeta", "Unit Z")];

  const customBook = makeCustomBook("custom-1", "通勤高频", customWords);
  const archivedBook = makeCustomBook("custom-archived", "已归档词书", archivedWords);

  const now = new Date("2026-12-18T09:00:00.000Z");
  const progress: StudyProgress = {
    ...createProgress(),
    activeWordbook: "official-cet4",
    customBooks: [customBook, archivedBook],
    bookMetadata: {
      "custom-archived": { archived: true, archivedAt: "2026-12-10T00:00:00.000Z" },
    },
    words: {
      "dict-alpha": {
        attempts: 2,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-18T08:00:00.000Z", // due earlier
        lastAnsweredAt: "2026-12-17T08:00:00.000Z",
        mistaken: true,
      },
      "dict-beta": {
        attempts: 1,
        correct: 1,
        stage: 2,
        dueAt: "2026-12-19T08:00:00.000Z", // not due yet
        lastAnsweredAt: "2026-12-17T08:00:00.000Z",
        mistaken: false,
      },
      "dict-gamma": {
        attempts: 2,
        correct: 0,
        stage: 0,
        dueAt: "2026-12-18T07:00:00.000Z", // earliest due
        lastAnsweredAt: "2026-12-17T07:00:00.000Z",
        mistaken: true,
      },
      "custom-delta": {
        attempts: 1,
        correct: 0,
        stage: 0,
        dueAt: "2026-12-18T08:30:00.000Z", // due later
        lastAnsweredAt: "2026-12-17T08:30:00.000Z",
        mistaken: true,
      },
      "custom-zeta": {
        attempts: 1,
        correct: 0,
        stage: 0,
        dueAt: "2026-12-18T06:00:00.000Z",
        lastAnsweredAt: "2026-12-17T06:00:00.000Z",
        mistaken: true,
      },
    },
    wordCollection: {
      "dict-beta": {
        favorite: { value: true, at: "2026-12-18T01:00:00.000Z" },
      },
      "dict-gamma": {
        favorite: { value: false, at: "2026-12-18T02:00:00.000Z" },
      },
      "custom-epsilon": {
        favorite: { value: true, at: "2026-12-18T05:00:00.000Z" },
      },
    },
  };

  const beforeProgressJson = JSON.stringify(progress);

  // 1. book scope + unit filter
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "book", bookId: "official-cet4" }).map((w) => w.id),
    ["dict-alpha", "dict-beta", "dict-gamma"],
  );
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "book", bookId: "official-cet4", unit: "List 1" }).map(
      (w) => w.id,
    ),
    ["dict-alpha", "dict-beta"],
  );
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "book" }).map((w) => w.id),
    ["dict-alpha", "dict-beta", "dict-gamma"],
  );

  // 2. due scope (sorted by dueAt ascending; excludes archived books and future dueAt)
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "due" }).map((w) => w.id),
    ["dict-gamma", "dict-alpha", "custom-delta"],
  );
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "due", bookId: "official-cet4", unit: "List 2" }).map(
      (w) => w.id,
    ),
    ["dict-gamma"],
  );

  // 3. collection scope (only favorite === true, sorted most recent first)
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "collection" }).map((w) => w.id),
    ["custom-epsilon", "dict-beta"],
  );
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "collection", bookId: "official-cet4" }).map((w) => w.id),
    ["dict-beta"],
  );

  // 4. mistakes scope (mistaken === true, excludes archived)
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "mistakes" }).map((w) => w.id),
    ["dict-alpha", "dict-gamma", "custom-delta"],
  );
  assert.deepEqual(
    buildListenPlaylist(progress, now, { scope: "mistakes", bookId: "custom-1" }).map((w) => w.id),
    ["custom-delta"],
  );

  // 5. empty / missing / archived book fallbacks
  assert.deepEqual(buildListenPlaylist(progress, now, { scope: "book", bookId: "custom-archived" }), []);
  assert.deepEqual(buildListenPlaylist(progress, now, { scope: "due", bookId: "missing-book" }), []);
  assert.deepEqual(buildListenPlaylist(progress, now, { scope: "book", bookId: "official-cet4", unit: "List 99" }), []);
  assert.deepEqual(buildListenPlaylist(createProgress(), now, { scope: "due" }), []);

  // Ensure no side effects on progress
  assert.equal(JSON.stringify(progress), beforeProgressJson);
});

test("isDue handles Date objects, timestamps, and missing/invalid records safely", () => {
  const now = new Date("2026-12-18T09:00:00.000Z");
  assert.equal(isDue(undefined, now), false);
  assert.equal(
    isDue(
      {
        attempts: 1,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-18T09:00:00.000Z",
        lastAnsweredAt: "2026-12-17T09:00:00.000Z",
        mistaken: false,
      },
      now,
    ),
    true,
  );
  assert.equal(
    isDue(
      {
        attempts: 1,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-18T09:00:01.000Z",
        lastAnsweredAt: "2026-12-17T09:00:00.000Z",
        mistaken: false,
      },
      now.getTime(),
    ),
    false,
  );
  assert.equal(
    isDue(
      {
        attempts: 1,
        correct: 1,
        stage: 1,
        dueAt: "invalid-date",
        lastAnsweredAt: "2026-12-17T09:00:00.000Z",
        mistaken: false,
      },
      now,
    ),
    false,
  );
});

test("selectChineseVoice prefers local Mandarin/zh-CN voices and skips remote voices", () => {
  const remoteZh = makeVoice("Google 普通话", "zh-CN", false, true);
  const enVoice = makeVoice("Samantha", "en-US", true, true);
  const twVoice = makeVoice("Meijia", "zh-TW", true, false);
  const cnUnderscore = makeVoice("Tingting", "zh_CN", true, false);
  const cnDefault = makeVoice("System CN", "zh-CN", true, true);
  const bareZh = makeVoice("Plain ZH", "zh", true, false);

  assert.equal(selectChineseVoice([remoteZh, enVoice]), undefined);
  assert.equal(selectChineseVoice([]), undefined);
  assert.equal(selectChineseVoice([remoteZh, enVoice, twVoice, cnUnderscore]), cnUnderscore);
  assert.equal(selectChineseVoice([cnUnderscore, cnDefault]), cnDefault);
  assert.equal(selectChineseVoice([twVoice, bareZh]), bareZh);
  assert.equal(selectChineseVoice([enVoice, twVoice]), twVoice);
});

test("readListenSettings and saveListenSettings are SSR-safe and validate persisted values", (t) => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalEvent = (globalThis as { Event?: unknown }).Event;
  t.after(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    if (originalEvent === undefined) {
      delete (globalThis as { Event?: unknown }).Event;
    } else {
      (globalThis as { Event?: unknown }).Event = originalEvent;
    }
  });

  // SSR / Node environment without window
  delete (globalThis as { window?: unknown }).window;
  assert.deepEqual(readListenSettings(), DEFAULT_LISTEN_SETTINGS);
  const savedInNode = saveListenSettings({ ...DEFAULT_LISTEN_SETTINGS, rate: 0.9, blindMode: true });
  assert.equal(savedInNode.rate, 0.9);
  assert.equal(savedInNode.blindMode, true);

  // Mock browser localStorage
  const store = new Map<string, string>();
  const dispatched: string[] = [];
  class FakeEvent {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  }
  Object.assign(globalThis, {
    Event: FakeEvent,
    window: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
      },
      dispatchEvent: (evt: { type: string }) => {
        dispatched.push(evt.type);
        return true;
      },
    },
  });

  assert.deepEqual(readListenSettings(), DEFAULT_LISTEN_SETTINGS);

  const custom: ListenSettings = {
    repeatCount: 1,
    pauseMs: 2400,
    rate: 1.15,
    accent: "en-GB",
    playZh: false,
    playExample: true,
    blindMode: true,
    loop: false,
    shuffle: true,
  };
  saveListenSettings(custom);
  assert.deepEqual(JSON.parse(store.get(LISTEN_SETTINGS_KEY) ?? "{}"), custom);
  assert.deepEqual(readListenSettings(), custom);
  assert.equal(dispatched.includes("lexi-listen-settings-change"), true);

  // Corrupted or out-of-range JSON fields fall back safely per field
  store.set(
    LISTEN_SETTINGS_KEY,
    JSON.stringify({ repeatCount: 99, pauseMs: 800, rate: 42, accent: "fr-FR", blindMode: true }),
  );
  assert.deepEqual(readListenSettings(), {
    ...DEFAULT_LISTEN_SETTINGS,
    pauseMs: 800,
    blindMode: true,
  });

  store.set(LISTEN_SETTINGS_KEY, "{broken-json");
  assert.deepEqual(readListenSettings(), DEFAULT_LISTEN_SETTINGS);
});

test("formatSleepCountdown formats mm:ss and handles null or non-positive values", () => {
  assert.equal(formatSleepCountdown(null), "");
  assert.equal(formatSleepCountdown(Number.NaN), "");
  assert.equal(formatSleepCountdown(0), "00:00");
  assert.equal(formatSleepCountdown(-5000), "00:00");
  assert.equal(formatSleepCountdown(500), "00:01");
  assert.equal(formatSleepCountdown(65_000), "01:05");
  assert.equal(formatSleepCountdown(10 * 60_000), "10:00");
  assert.equal(formatSleepCountdown(30 * 60_000), "30:00");
});

test("shufflePlaylistWithSeed and formatZhForSpeech stay pure and deterministic", () => {
  const items = ["a", "b", "c", "d", "e", "f"];
  const s1 = shufflePlaylistWithSeed(items, 7);
  const s2 = shufflePlaylistWithSeed(items, 7);
  assert.deepEqual(s1, s2);
  assert.deepEqual([...s1].sort(), items);
  assert.deepEqual(items, ["a", "b", "c", "d", "e", "f"]);

  assert.equal(formatZhForSpeech("  分配； 拨给;  安排  "), "分配， 拨给， 安排");
});
