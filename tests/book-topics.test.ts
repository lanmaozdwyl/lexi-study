import test from "node:test";
import assert from "node:assert/strict";
import { bookTopics, filterBookWords, type BookFilters } from "../lib/book-topics.ts";
import { previewWordbook, makeImportedBook } from "../lib/wordbook-import.ts";
import { createProgress, applyAnswer } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";

const at = new Date("2026-12-01T00:00:00Z");
const all: BookFilters = { query: "", state: "全部", topic: null };

const csvA = [
  "word,meaning,context,unit,distractor1,distractor2,distractor3",
  "allocate,分配预算,We allocate work time carefully.,学习与工作,减少,保留,拒绝",
  "retain,保留记忆,Review helps you retain key facts.,学习与工作,遗忘,忽略,放弃",
  "assess,评估进展,Teachers assess our weekly project.,学习与工作,隐藏,复制,跳过",
  "resilient,有韧性的,The team stayed resilient under stress.,个人成长,脆弱,慌张,迟疑",
].join("\n");

const csvB = [
  "word,meaning,context,unit,distractor1,distractor2,distractor3",
  "glimpse,短暂一瞥,We caught a glimpse of the peak.,旅行见闻,长谈,停留,告别",
  "vivid,生动的,She gave a vivid talk about work.,学习与工作,枯燥,含糊,短暂",
  "emerge,出现,New ideas emerge in team discussion.,学习与工作,消失,停滞,退缩",
].join("\n");

const bookA = makeImportedBook("词书甲", "自编", previewWordbook(csvA).words, at.toISOString());
const bookB = makeImportedBook("词书乙", "自编", previewWordbook(csvB).words, at.toISOString());
const words = bookA.words;
const [allocateId, retainId, assessId] = bookA.wordIds;

let saved = addImportedBook(addImportedBook(createProgress(), bookA), bookB);
saved = applyAnswer(saved, allocateId, false, at);
saved = applyAnswer(saved, retainId, true, at);

test("each collection uses its own order and counts across units", () => {
  assert.equal(bookTopics(words).get("学习与工作"), 3);
  assert.equal(bookTopics(bookB.words).get("学习与工作"), 2);
  assert.deepEqual(
    filterBookWords(bookB.words, saved.words, +at, { ...all, topic: "学习与工作" }).map((w) => w.word),
    ["vivid", "emerge"],
  );
});

test("topic, text and current record intersect without modifying words or scheduling", () => {
  const snapshot = structuredClone({ saved, words });
  const find = (state: BookFilters["state"], query = "", now = +at) =>
    filterBookWords(words, saved.words, now, { state, query, topic: "学习与工作" }).map((word) => word.id);
  assert.deepEqual(find("未学"), [assessId]);
  assert.deepEqual(find("已学", "工作"), [allocateId, retainId]);
  assert.deepEqual(find("待巩固", "  ALLOC  "), [allocateId]);
  assert.deepEqual(find("待巩固", "分配"), [allocateId]);
  assert.deepEqual(find("已学", "resilient"), []);
  const due = Date.parse(saved.words[allocateId].dueAt);
  assert.deepEqual(find("到期复习", "", due - 1), []);
  assert.deepEqual(find("到期复习", "", due), [allocateId]);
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

test("TSV without unit preserves import defaults and does not reuse another word history", () => {
  const preview = previewWordbook("word\tmeaning\tcontext\tdistractor1\tdistractor2\tdistractor3\nallocate\t分配\tWe allocate time.\t甲\t乙\t丙", "tsv");
  assert.deepEqual(preview.issues, []);
  const book = makeImportedBook("测试", "原创", preview.words, at.toISOString());
  assert.deepEqual(filterBookWords(book.words, saved.words, +at, { ...all, topic: "我的词汇", state: "未学" }), book.words);
});
