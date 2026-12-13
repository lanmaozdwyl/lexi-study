import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import {
  advanceQuestion, answerQuestion, practiceCatalog, prepareCards, retryRound, roundSize, startRound, switchToText,
} from "../lib/focus-practice.ts";
import { demoWords } from "../lib/study-data.ts";
import { applyAnswer, createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-02T00:00:00.000Z";
const imported = makeImportedBook("自编", "自编", previewWordbook(
  "word,meaning,context,distractor1,distractor2,distractor3\nallocate,划拨,They allocate funds each spring.,争论,依赖,反对",
).words, at);
const id = imported.wordIds[0];
const progress: StudyProgress = {
  ...applyAnswer(createProgress(), "assess", false, new Date(at)),
  customBooks: [imported],
  wordCollection: {
    [id]: { favorite: { value: true, at }, familiarity: { value: "unknown", at } },
    allocate: { favorite: { value: true, at }, familiarity: { value: "unsure", at } },
    emerge: { favorite: { value: false, at }, familiarity: { value: "known", at } },
  },
};
const fixed = () => 0;
const catalog = practiceCatalog(progress, "");
const cards = prepareCards(catalog.visible, catalog.scopes.all, fixed);

test("scope intersects the selected book, retaining distinct IDs but counting shared IDs once", () => {
  assert.equal(catalog.scopes.all.length, 9);
  assert.deepEqual(catalog.scopes.favorite.map(word => word.id), ["allocate", id]);
  assert.deepEqual(catalog.scopes.unsure.map(word => word.id), ["allocate"]);
  assert.deepEqual(catalog.scopes.unknown.map(word => word.id), [id]);
  assert.deepEqual(catalog.scopes.mistaken.map(word => word.id), ["assess"]);
  assert.equal(practiceCatalog(progress, "cet4").scopes.all.length, 4);
  assert.equal(practiceCatalog(progress, "cet6").scopes.favorite.length, 0);
  assert.equal(practiceCatalog(progress, "missing").scopes.all.length, 0);
  const one = practiceCatalog(progress, imported.id);
  assert.deepEqual(prepareCards(one.visible, one.scopes.favorite).map(card => card.word.id), [id]);
});

test("archiving excludes both targets and distractors, restoring keeps ratings, another owner sees neither", () => {
  const archived = applyBookUpdate(progress, { bookId: imported.id, archived: true }, at);
  for (const account of [archived, createProgress()]) {
    const current = practiceCatalog(account, "");
    assert.equal(current.scopes.unknown.length, 0);
    assert.equal(practiceCatalog(account, imported.id).scopes.all.length, 0);
    const questions = prepareCards(current.visible, catalog.visible, fixed);
    assert.equal(questions.length, 8);
    assert.ok(questions.every(q => !q.options.some(option => option.id === id)));
  }
  const restored = applyBookUpdate(archived, { bookId: imported.id, archived: false }, at);
  assert.deepEqual(practiceCatalog(restored, "").scopes.favorite, catalog.scopes.favorite);
});

test("known aliases, alternate senses, homophones and leaked spellings cannot compete", () => {
  const word = (word: string, meaning: string, phonetic = "") => ({
    ...demoWords[0], id: word, word, meaning, phonetic, choices: [meaning], answerIndex: 0,
  });
  const target = demoWords[0];
  const others = [
    word("allocate", "分配", target.phonetic),
    word("ALLO-CATE", "划拨"),
    word("offer", "拨给（经费）"),
    word("divide", "其他、 分派"),
    word("grant", "划拨"),
    word("sound", "同音", target.phonetic),
    word("leak", "这是 ALLOCATE"),
    word("keep", "保持"),
    word("retain", "保留 / 保持"),
  ];
  const pool = [...others, target];
  const [card] = prepareCards(pool, [target, target]);
  assert.deepEqual(card.options.map(item => item.word), ["allocate", "keep"]);
  assert.equal(prepareCards([target], [target]).length, 0);
  assert.equal(prepareCards(pool, [word("ghost", "无权访问")]).length, 0);
  const unsafe = [word("bank", "银行 BANK"), word("spoil", "spoil"), word("title", "标题")];
  assert.deepEqual(prepareCards(unsafe, unsafe), []);
});

test("two to four options, stable answer mapping in both directions for fixed data", () => {
  assert.equal(cards.length, 9);
  assert.equal(cards.filter(card => card.word.word === "allocate").length, 2);
  for (const mode of ["listen", "text"] as const) {
    for (const value of [0, .25, .55, .99]) {
      const round = startRound(cards, mode, 9, () => value);
      const question = round.questions[0];
      const labels = question.options.map(item => mode === "listen" ? item.meaning : item.word);
      assert.equal(new Set(labels).size, 4);
      const index = labels.indexOf(mode === "listen" ? question.word.meaning : question.word.word);
      assert.ok(index >= 0);
      assert.equal(answerQuestion(round, 0, index).answers[0].outcome, "right");
      assert.equal(answerQuestion(round, 0, (index + 1) % 4).answers[0].outcome, "wrong");
    }
  }
});

test("size preview rejects invalid inputs, caps at available and matches mixed round", () => {
  for (const value of [0, -1, 1.5, 101, NaN]) assert.equal(roundSize(8, value), 0);
  assert.equal(roundSize(0, 10), 0);
  assert.equal(roundSize(8, 1), 1);
  assert.equal(roundSize(8, 100), 8);
  const round = startRound(cards, "mixed", 5, fixed);
  assert.deepEqual(round.questions.map(q => q.mode), ["text", "listen", "text", "listen", "text"]);
  assert.equal(round.questions.length, roundSize(cards.length, 5));
  assert.equal(prepareCards(catalog.visible, catalog.visible).length, cards.length);
});

test("duplicate clicks, stale indexes, invalid choices and early next are ignored", () => {
  const round = startRound(cards, "text", 3, fixed);
  assert.equal(advanceQuestion(round, 0), round);
  for (const choice of [-1, 4, 1.5, NaN]) assert.equal(answerQuestion(round, 0, choice), round);
  const answered = answerQuestion(round, 0, 0);
  assert.equal(answerQuestion(answered, 0, 1), answered);
  assert.equal(answerQuestion(answered, 0, null), answered);
  const next = advanceQuestion(answered, 0);
  assert.equal(advanceQuestion(next, 0), next);
  assert.equal(answerQuestion(next, 0, 0), next);
  assert.equal(answerQuestion(next, 2, 0), next);
});

test("text fallback preserves answered questions, rerolls upcoming options and never changes progress", () => {
  const before = structuredClone(progress);
  const round = startRound(cards, "listen", 3, fixed);
  const next = advanceQuestion(answerQuestion(round, 0, 1), 0);
  const changed = switchToText(next, fixed);
  assert.deepEqual(changed.answers, next.answers);
  assert.deepEqual(changed.questions.map(q => q.mode), ["listen", "text", "text"]);
  assert.notDeepEqual(changed.questions[1].options, next.questions[1].options);
  assert.deepEqual(progress, before);
});

test("wrong and revealed each have a separate retry, with first pass unchanged", () => {
  let round = startRound(cards, "mixed", 3, fixed);
  for (let i = 0; i < 3; i++) {
    const q = round.questions[i];
    const correct = q.options.findIndex(item => item.id === q.word.id);
    round = advanceQuestion(answerQuestion(round, i, [correct, (correct + 1) % 4, null][i]), i);
  }
  for (const [i, filter] of (["wrong", "revealed"] as const).entries()) {
    const retry = retryRound(round, filter, fixed);
    assert.equal(retry.questions.length, 1);
    assert.equal(retry.questions[0].word.id, round.questions[i + 1].word.id);
    assert.deepEqual([retry.index, retry.answers.length, retry.retry], [0, 0, 1]);
  }
  assert.equal(retryRound(round, "all", fixed).questions.length, 3);
  assert.deepEqual(round.answers.map(entry => entry.outcome), ["right", "wrong", "revealed"]);
});

test("parenthesized or punctuation-only sense keys cannot create duplicate options", () => {
  const preview = previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    "begin,（开始）,Please begin.,甲,乙,丙",
    "start,（开始）,Please start.,甲,乙,丙",
    "commence,开始,Please commence.,甲,乙,丙",
    "either,或,Use either.,甲,乙,丙",
    "or,或,Stay or go.,甲,乙,丙",
  ].join("\n"));
  assert.deepEqual(preview.issues, []);
  const { words } = makeImportedBook("标点测试", "自编", preview.words, at);
  for (const card of prepareCards(words, words)) {
    assert.equal(card.options.length, 2);
    assert.equal(new Set(card.options.map(option => option.meaning.replace(/[（）]/g, ""))).size, 2);
  }
  assert.equal(prepareCards(words.slice(0, 3), words).length, 0);
  assert.equal(prepareCards(words, words).length, 5);
});
