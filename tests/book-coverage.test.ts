import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compareBooks, forecastDays, learnedPercent, parseBookMembership } from "../lib/book-coverage.ts";
import { bookMastery } from "../lib/book-mastery.ts";
import { OFFICIAL_BOOKS } from "../lib/official-catalog.ts";
import { createProgress, getBookStats } from "../lib/study-engine.ts";
import type { OfficialBookPayload } from "../lib/question-builder.ts";

const raw = JSON.parse(readFileSync("public/catalog/membership.json", "utf8"));
const index = parseBookMembership(raw);
const four = "official-cet4", six = "official-cet6";
const answer = {
  attempts: 1, correct: 0, stage: 0, mistaken: true,
  lastAnsweredAt: "2026-10-01T10:00:00Z", dueAt: "2026-10-01T10:10:00Z",
};

test("八本书的数量、词条顺序、例句覆盖和显示拼写与索引一致", () => {
  for (const book of OFFICIAL_BOOKS) {
    const { words }: OfficialBookPayload = JSON.parse(readFileSync("public/catalog/books/" + book.id + ".json", "utf8"));
    assert.deepEqual(index.byBook.get(book.id), words.map(row => row[0]));
    assert.equal(words.length, book.wordCount);
    assert.equal(Math.ceil(words.length / 50), book.unitCount);
    assert.equal(words.filter(row => row[5]).length, book.exampleCount);
    for (const row of words) assert.equal(index.words.get(row[0])?.word, row[1]);
  }
});

test("拒绝旧版、顺序不匹配、残缺、重复、非法位和路径", () => {
  const rest = raw.words.slice(1);
  for (const data of [
    null, {}, { ...raw, version: 2 }, { ...raw, books: raw.books.slice().reverse() },
    { ...raw, words: rest }, { ...raw, words: [raw.words[1], ...rest] },
    { ...raw, words: [["x", 256], ...rest] }, { ...raw, words: [["../", raw.words[0][1]], ...rest] },
  ]) assert.throws(() => parseBookMembership(data));
});

test("词表差异与个人学习记录独立。换书和清空访客记录后重新计算", () => {
  const progress = createProgress();
  const fresh = compareBooks(index, four, six, {})!;
  assert.deepEqual([fresh.shared, fresh.added, fresh.unseen, fresh.learned], [3450, 1956, 5406, 0]);
  const shared = fresh.sharedUnseen[0], added = fresh.addedUnseen[0];
  const reverse = compareBooks(index, six, four, {})!;
  assert.deepEqual([reverse.shared, reverse.added], [3450, 396]);
  assert.equal(compareBooks(index, six, six, {}), null);
  assert.equal(compareBooks(index, "custom", six, {}), null);
  assert.equal(compareBooks(index, four, "missing", {}), null);
  progress.words = { [shared]: answer, [added]: answer, [reverse.addedUnseen[0]]: answer, "custom-a": answer };
  const result = compareBooks(index, four, six, progress.words)!;
  assert.deepEqual([result.shared, result.added, result.unseen, result.learned], [3450, 1956, 5404, 2]);
  assert.equal(result.addedUnseen.length, 1955);
  assert.equal(result.sharedUnseen.length, 3449);
  assert.ok(!result.addedUnseen.includes(added) && !result.sharedUnseen.includes(shared));
  assert.equal(getBookStats(progress, six).pending, true);
  assert.equal(getBookStats(progress, six, index).learned, 2);
  assert.equal(getBookStats(createProgress(), six, index).learned, 0);
  const stats = bookMastery(progress, new Date("2026-10-02"), index).find(b => b.id === six)!;
  assert.equal(stats.total, 5406);
  assert.equal(stats.unseenIds.length, 5404);
  assert.deepEqual(stats.mistakenIds, stats.learnedIds);
  assert.equal(stats.dueIds.length, 2);
  assert.equal(stats.sharedIds.includes(shared), true);
  assert.equal(getBookStats(progress, four, index).learned, 2);
});

test("所有方向的共有数对称，独有和共有未学恰好分割目标书，学完后无剩余", () => {
  for (const { id: from } of OFFICIAL_BOOKS) for (const { id: to, wordCount } of OFFICIAL_BOOKS) {
    if (from === to) continue;
    const empty = compareBooks(index, from, to, {})!;
    const source = new Set(index.byBook.get(from)!);
    const target = index.byBook.get(to)!;
    assert.deepEqual(empty.sharedUnseen, target.filter(id => source.has(id)));
    assert.deepEqual(empty.addedUnseen, target.filter(id => !source.has(id)));
    assert.equal(empty.shared + empty.added, wordCount);
    const done = compareBooks(index, from, to, Object.fromEntries(target.map(id => [id, answer])))!;
    assert.equal(done.unseen, 0);
    assert.equal(done.learned, wordCount);
  }
});

test("学习天数只按新词向上取整，未学完不显示百分之百", () => {
  assert.equal(forecastDays(5404, 20), 271);
  assert.equal(forecastDays(0, 1), 0);
  for (const pace of [-1,0,101,2.5,NaN,Infinity]) assert.equal(forecastDays(20, pace), null);
  assert.equal(learnedPercent(0, 0), 0);
  assert.equal(learnedPercent(5405, 5406), 99);
  assert.equal(learnedPercent(5406, 5406), 100);
});
