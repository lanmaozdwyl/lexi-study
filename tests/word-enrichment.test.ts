import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { entryShardOf, OFFICIAL_BOOKS } from "../lib/official-catalog.ts";
import {
  buildOfficialBookWords,
  dictEntryToWordItem,
  type DictEntry,
  type OfficialBookPayload,
} from "../lib/question-builder.ts";
import {
  AUDIO_SOURCE_KEY,
  buildOnlineAudioUrl,
  playWordWithFallback,
  readAudioSource,
  saveAudioSource,
  type PlaybackState,
} from "../lib/word-audio.ts";
import { analyzeWordMorphology } from "../lib/word-morphology.ts";
import { MAX_NOTE_LENGTH, readWordNote, saveWordNote } from "../lib/word-notes.ts";

test("analyzeWordMorphology decomposes affixed words and returns null for simple/short words", () => {
  for (const word of [
    "international",
    "transportation",
    "unbelievable",
    "construction",
    "predictable",
    "microphone",
  ]) {
    const morph = analyzeWordMorphology(word);
    assert.ok(morph, `${word} should decompose`);
    assert.ok(morph.segments.length >= 2, `${word} should have >= 2 segments`);
    assert.ok(morph.summary.length > 0);
  }

  for (const plain of ["cat", "dog", "apple", "table", "two words"]) {
    assert.equal(analyzeWordMorphology(plain), null, `${plain} should return null`);
  }
});

test("buildOnlineAudioUrl selects accent type and encodes spaces", () => {
  assert.equal(
    buildOnlineAudioUrl("allocate", "en-US"),
    "https://dict.youdao.com/dictvoice?audio=allocate&type=2",
  );
  assert.equal(
    buildOnlineAudioUrl("allocate", "en-GB"),
    "https://dict.youdao.com/dictvoice?audio=allocate&type=1",
  );
  assert.equal(
    buildOnlineAudioUrl("ice cream ", "en-US"),
    "https://dict.youdao.com/dictvoice?audio=ice%20cream&type=2",
  );
});

test("audio source defaults to local and playWordWithFallback falls back when online audio errors", (t) => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevAudio = (globalThis as { Audio?: unknown }).Audio;
  const prevUtterance = (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;

  const events: string[] = [];
  const spoken: string[] = [];
  class FakeAudio {
    src: string;
    preload = "";
    playbackRate = 1;
    onplaying: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(src: string) {
      this.src = src;
    }
    pause() {}
    removeAttribute() {}
    load() {}
    play() {
      queueMicrotask(() => this.onerror?.());
      return Promise.resolve();
    }
  }
  class FakeUtterance {
    text: string;
    lang = "";
    rate = 1;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  const fakeWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
    dispatchEvent: (e: { type: string }) => {
      events.push(e.type);
      return true;
    },
    speechSynthesis: {
      getVoices: () => [],
      cancel: () => {},
      speak: (u: FakeUtterance) => {
        spoken.push(u.text);
        u.onstart?.();
        u.onend?.();
      },
    },
  };

  Object.assign(globalThis, {
    window: fakeWindow,
    Audio: FakeAudio,
    SpeechSynthesisUtterance: FakeUtterance,
  });

  t.after(() => {
    Object.assign(globalThis, {
      window: prevWindow,
      Audio: prevAudio,
      SpeechSynthesisUtterance: prevUtterance,
    });
  });

  assert.equal(readAudioSource(), "local");
  saveAudioSource("online");
  assert.equal(store.get(AUDIO_SOURCE_KEY), "online");
  assert.equal(readAudioSource(), "online");

  // Notes storage roundtrip & truncation
  saveWordNote("guest", "dict-test", "  " + "a".repeat(MAX_NOTE_LENGTH + 20));
  assert.equal(readWordNote("guest", "dict-test").length, MAX_NOTE_LENGTH);
  assert.ok(events.includes("lexi-word-notes-change"));

  return new Promise<void>((resolve) => {
    const states: PlaybackState[] = [];
    playWordWithFallback("allocate", "en-US", 1, undefined, "online", (s) => {
      states.push(s);
      if (s === "ended") {
        assert.deepEqual(spoken, ["allocate"]);
        assert.ok(states.includes("starting"));
        assert.ok(states.includes("speaking"));
        resolve();
      }
    });
  });
});

test("buildOfficialBookWords preserves 9-element legacy tuple and extracts contextZh from 10-element tuple", () => {
  const payload: OfficialBookPayload = {
    id: "official-zk",
    name: "中考核心词",
    words: [
      ["dict-alpha", "alpha", "/ˈælfə/", "noun", "希腊字母第一", "Alpha is first.", 100, 0, "First letter"],
      ["dict-beta", "beta", "/ˈbeɪtə/", "noun", "第二位", "Beta is second.", 101, 0, "Second letter", "  贝塔是第二个。  "],
      ["dict-gamma", "gamma", "/ˈɡæmə/", "noun", "第三位", "Gamma is third.", 102, 0, "Third letter", "   "],
    ],
  };

  const built = buildOfficialBookWords(payload);
  assert.equal(built.length, 3);
  assert.equal(built[0].context, "Alpha is first.");
  assert.equal(built[0].contextZh, undefined);
  assert.equal(built[1].context, "Beta is second.");
  assert.equal(built[1].contextZh, "贝塔是第二个。");
  assert.equal(built[2].contextZh, undefined);

  const entry: DictEntry = {
    id: "dict-beta",
    word: "beta",
    phonetic: "/ˈbeɪtə/",
    pos: "noun",
    zh: "n. 贝塔",
    shortZh: "贝塔",
    en: "Second letter",
    tags: ["cet4"],
    collins: 2,
    oxford: false,
    rank: 5000,
    forms: [],
    examples: [{ en: "Beta is second.", zh: " 贝塔是第二个。 ", id: 101 }],
  };
  const item = dictEntryToWordItem(entry);
  assert.equal(item.contextZh, "贝塔是第二个。");
});

test("generated dictionary meta.json and official books meet bilingual coverage and size limits", async () => {
  const metaRaw = await readFile(join(process.cwd(), "public/dict/meta.json"), "utf8");
  const meta = JSON.parse(metaRaw) as {
    entries: number;
    forms: number;
    zhGlossPairs: number;
    examples: number;
    multiExampleWords: number;
    translatedExamples: number;
    familyWords: number;
    collocationWords: number;
    books: number;
    sources: Record<string, string>;
  };
  assert.ok(meta.translatedExamples > 5000, `Expected translatedExamples > 5000, got ${meta.translatedExamples}`);
  assert.ok(meta.multiExampleWords > 5000, `Expected multiExampleWords > 5000, got ${meta.multiExampleWords}`);
  assert.ok(meta.familyWords > 8000, `Expected familyWords > 8000, got ${meta.familyWords}`);
  assert.ok(meta.collocationWords > 4000, `Expected collocationWords > 4000, got ${meta.collocationWords}`);
  assert.ok(meta.sources.exampleTranslations.includes("Tatoeba Mandarin"));

  const entriesDir = join(process.cwd(), "public/dict/entries");
  const shardFiles = (await readdir(entriesDir)).filter((name) => name.endsWith(".json"));
  assert.equal(shardFiles.length, 256);
  for (const name of shardFiles) {
    const info = await stat(join(entriesDir, name));
    assert.ok(info.size < 512 * 1024, `${name} exceeds 512 KiB: ${info.size}`);
  }

  const intlShardPath = join(entriesDir, `${entryShardOf("dict-international")}.json`);
  const intlShard = JSON.parse(await readFile(intlShardPath, "utf8")) as Record<string, DictEntry>;
  const intl = intlShard["dict-international"];
  assert.ok(intl, "dict-international should exist in entry shard");
  assert.ok(intl.examples.length >= 2 && intl.examples.length <= 4, `unexpected examples length: ${intl.examples.length}`);
  assert.ok(intl.examples.some((ex) => typeof ex.zh === "string" && ex.zh.length > 0));
  assert.ok(Array.isArray(intl.family) && intl.family.length >= 2 && intl.family.length <= 6);
  for (const member of intl.family) {
    assert.equal(member.length, 4);
    assert.notEqual(member[0], intl.id);
    assert.ok(member[0].startsWith("dict-") && member[1].length > 0 && member[3].length > 0);
  }
  assert.ok(Array.isArray(intl.collocations) && intl.collocations.length >= 2 && intl.collocations.length <= 6);
  for (const phrase of intl.collocations) {
    assert.ok(phrase.includes(" ") && phrase.toLowerCase().includes("international"), `unexpected collocation: ${phrase}`);
  }

  for (const book of OFFICIAL_BOOKS) {
    const filePath = join(process.cwd(), "public/catalog/books", `${book.id}.json`);
    const info = await stat(filePath);
    assert.ok(info.size < 5 * 1024 * 1024, `${book.id}.json exceeds 5 MiB: ${info.size}`);
    const payload = JSON.parse(await readFile(filePath, "utf8")) as OfficialBookPayload;
    assert.equal(payload.words.length, book.wordCount);
  }
});
