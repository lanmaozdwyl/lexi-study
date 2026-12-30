import test from "node:test";
import assert from "node:assert/strict";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { createProgress } from "../lib/study-engine.ts";
import { readFileSync } from "node:fs";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { importWordbook, readProgress, recordAnswer, saveProgress, setActiveWordbook, setDailyGoal } from "../lib/study-progress.ts";

test("browser persistence migrates, notifies consumers and survives denied writes", () => {
  const records = new Map<string, string>();
  let writesDenied = false;
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (writesDenied) throw new Error("Quota exceeded");
        records.set(key, value);
      },
    },
  });
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  try {
    let changes = 0;
    browser.addEventListener("lexi-progress-change", () => changes++);
    assert.deepEqual(readProgress(), createProgress());
    const right = officialAnswerIndex("dict-allocate");
    const wrong = (right + 1) % 4;
    recordAnswer("dict-allocate", wrong);
    assert.equal(readProgress().words["dict-allocate"].mistaken, true);
    assert.equal(changes, 1);
    assert.ok(records.has("lexi-study-progress-v2"));
    setDailyGoal(5);
    setActiveWordbook("official-cet6");
    setActiveWordbook("custom");
    assert.equal(readProgress().activeWordbook, "official-cet6");
    assert.equal(readProgress().dailyGoal, 5);

    writesDenied = true;
    recordAnswer("dict-allocate", right);
    assert.equal(readProgress().words["dict-allocate"].mistaken, false);
    assert.equal(readProgress().words["dict-allocate"].attempts, 2);
    assert.equal(JSON.parse(records.get("lexi-study-progress-v2")!).words["dict-allocate"].mistaken, true);
    writesDenied = false;
    recordAnswer("dict-vivid", officialAnswerIndex("dict-vivid"));
    assert.equal(readProgress().words["dict-allocate"].attempts, 2);
    assert.ok(JSON.parse(records.get("lexi-study-progress-v2")!).words["dict-vivid"]);

    records.set("lexi-study-progress-v2", "{broken json");
    assert.deepEqual(readProgress(), createProgress());
    records.delete("lexi-study-progress-v2");
    records.set("lexi-study-progress-v1", JSON.stringify({ learnedIds: ["dict-retain"], mistakeIds: ["dict-retain"], dailyGoal: 9 }));
    assert.equal(readProgress().words["dict-retain"].mistaken, true);
    assert.equal(readProgress().dailyGoal, 9);
    saveProgress(readProgress());
    assert.equal(JSON.parse(records.get("lexi-study-progress-v2")!).version, 2);
    assert.ok(records.has("lexi-study-progress-v1"));
    const book = makeImportedBook("本地词书", "原创", previewWordbook(readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8")).words, new Date().toISOString());
    importWordbook(book);
    assert.equal(readProgress().activeWordbook, book.id);
    recordAnswer(book.wordIds[0], book.words[0].answerIndex);
    assert.equal(readProgress().words[book.wordIds[0]].correct, 1);
    importWordbook(book);
    assert.equal(readProgress().customBooks?.length, 1);
    assert.equal(readProgress().words[book.wordIds[0]].attempts, 1);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});
