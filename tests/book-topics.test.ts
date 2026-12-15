import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bookTopics, filterBookWords, type BookFilters } from "../lib/book-topics.ts";
import { catalogBookWords } from "../lib/study-catalog.ts";
import { previewWordbook, makeImportedBook } from "../lib/wordbook-import.ts";
import { createProgress, applyAnswer } from "../lib/study-engine.ts";

const at = new Date("2026-12-01T00:00:00Z");
const all: BookFilters = { query: "", state: "全部", topic: null };
const words = catalogBookWords("daily");
const saved = applyAnswer(applyAnswer(createProgress(), "allocate", false, at), "retain", true, at);

test("each collection uses its own order and counts, even for shared IDs", () => {
  assert.equal(bookTopics(words).get("学习与工作"), 3);
  const graduate = catalogBookWords("graduate");
  assert.equal(bookTopics(graduate).get("学习与工作"), 2);
  assert.deepEqual(filterBookWords(graduate, saved.words, +at, { ...all, topic: "学习与工作" })
    .map(word => word.id), ["allocate", "assess"]);
});

test("topic, text and current record intersect without modifying words or scheduling", () => {
  const snapshot = structuredClone({ saved, words });
  const find = (state: BookFilters["state"], query = "", now = +at) =>
    filterBookWords(words, saved.words, now, { state, query, topic: "学习与工作" }).map(word => word.id);
  assert.deepEqual(find("未学"), ["assess"]);
  assert.deepEqual(find("已学", "工作"), ["allocate", "retain"]);
  assert.deepEqual(find("待巩固", "  ALLOC  "), ["allocate"]);
  assert.deepEqual(find("待巩固", "分配"), ["allocate"]);
  assert.deepEqual(find("已学", "resilient"), []);
  const due = Date.parse(saved.words.allocate.dueAt);
  assert.deepEqual(find("到期复习", "", due - 1), []);
  assert.deepEqual(find("到期复习", "", due), ["allocate"]);
  assert.deepEqual({ saved, words }, snapshot);
});

test("literal labels, blank unit, long Chinese unit and duplicate spellings keep separate identities", () => {
  const group = ["", "全部主题", "未填写主题", "主题".repeat(20), "__proto__"];
  const items = group.map((unit, i) => ({ ...words[0], id: "item" + i, unit }));
  assert.deepEqual([...bookTopics(items).keys()], group);
  assert.deepEqual(filterBookWords(items, saved.words, +at, all), items);
  for (const [i, topic] of group.entries()) {
    assert.deepEqual(filterBookWords(items, saved.words, +at, { query: "", state: "未学", topic }), [items[i]]);
  }
});

test("TSV without unit preserves import defaults and does not reuse a demo word's history", () => {
  const preview = previewWordbook("word\tmeaning\tcontext\tdistractor1\tdistractor2\tdistractor3\nallocate\t分配\tWe allocate time.\t甲\t乙\t丙", "tsv");
  assert.deepEqual(preview.issues, []);
  const book = makeImportedBook("测试", "原创", preview.words, at.toISOString());
  assert.deepEqual(filterBookWords(book.words, saved.words, +at, { ...all, topic: "我的词汇", state: "未学" }), book.words);
});

for (const file of ["daily-life", "study-campus", "workplace"]) {
  test(file + " uses every original CSV topic and keeps every entry in book order", () => {
    const preview = previewWordbook(readFileSync(new URL("../public/wordbooks/" + file + "-50.csv", import.meta.url), "utf8"));
    assert.deepEqual(preview.issues, []);
    const book = makeImportedBook(file, "原创", preview.words, at.toISOString());
    const topics = bookTopics(book.words);
    assert.equal([...topics.values()].reduce((a,b) => a+b), 50);
    for (const [topic, count] of topics) {
      const result = filterBookWords(book.words, {}, +at, { ...all, topic });
      assert.equal(result.length, count);
      assert.deepEqual(result, book.words.filter(word => word.unit === topic));
    }
  });
}
