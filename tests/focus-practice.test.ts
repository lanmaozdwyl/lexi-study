import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import {
  advanceQuestion, answerQuestion, practiceCatalog, prepareCards, retryRound, roundSize, startRound, switchToText,
} from "../lib/focus-practice.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-02T00:00:00.000Z";
const fixed = () => 0;

function setupCatalog() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 6);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  const cet4Set = new Set(cet4.map((w) => w.id));
  const cet4Only = cet4.find((w) => !cet6.some((x) => x.id === w.id)) ?? cet4[0];
  const common = cet4.find((w) => cet6.some((x) => x.id === w.id)) ?? cet4[1];
  const extraCet4 = cet4.find((w) => w.id !== cet4Only.id && w.id !== common.id) ?? cet4[2];
  const imported = makeImportedBook("自编", "自编", previewWordbook(
    `word,meaning,context,distractor1,distractor2,distractor3\n${cet4Only.word},自编义,They test ${cet4Only.word} each spring.,争论,依赖,反对`,
  ).words, at);
  const id = imported.wordIds[0];
  const progress: StudyProgress = {
    ...applyAnswer(createProgress(), extraCet4.id, false, new Date(at)),
    customBooks: [imported],
    wordCollection: {
      [id]: { favorite: { value: true, at }, familiarity: { value: "unknown", at } },
      [cet4Only.id]: { favorite: { value: true, at }, familiarity: { value: "unsure", at } },
      [common.id]: { favorite: { value: false, at }, familiarity: { value: "known", at } },
    },
  };
  return { cet4, cet6, cet4Set, cet4Only, common, extraCet4, imported, id, progress };
}

test("scope intersects the selected book, retaining distinct IDs but counting shared IDs once", (t) => {
  clearLoadedOfficialCache();
  const { cet4Only, extraCet4, imported, id, progress } = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const catalog = practiceCatalog(progress, "");
  assert.ok(catalog.scopes.all.length >= 9);
  assert.deepEqual(new Set(catalog.scopes.favorite.map(w => w.id)), new Set([cet4Only.id, id]));
  assert.deepEqual(catalog.scopes.unsure.map(w => w.id), [cet4Only.id]);
  assert.deepEqual(catalog.scopes.unknown.map(w => w.id), [id]);
  assert.deepEqual(catalog.scopes.mistaken.map(w => w.id), [extraCet4.id]);
  assert.equal(practiceCatalog(progress, "official-cet4").scopes.all.length, 8);
  assert.equal(practiceCatalog(progress, "official-cet6").scopes.favorite.length, 0);
  assert.equal(practiceCatalog(progress, "missing").scopes.all.length, 0);
  const one = practiceCatalog(progress, imported.id);
  assert.deepEqual(prepareCards(one.visible, one.scopes.favorite).map(card => card.word.id), [id]);
});

test("archiving excludes both targets and distractors, restoring keeps ratings, another owner sees neither", (t) => {
  clearLoadedOfficialCache();
  const { imported, id, progress } = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const catalog = practiceCatalog(progress, "");
  const archived = applyBookUpdate(progress, { bookId: imported.id, archived: true }, at);
  for (const account of [archived, createProgress()]) {
    const current = practiceCatalog(account, "");
    assert.equal(current.scopes.unknown.length, 0);
    assert.equal(practiceCatalog(account, imported.id).scopes.all.length, 0);
    const questions = prepareCards(current.visible, catalog.visible, fixed);
    assert.ok(questions.length >= 8);
    assert.ok(questions.every(q => !q.options.some(option => option.id === id)));
  }
  const restored = applyBookUpdate(archived, { bookId: imported.id, archived: false }, at);
  assert.deepEqual(practiceCatalog(restored, "").scopes.favorite, catalog.scopes.favorite);
});

test("known aliases, alternate senses, homophones and leaked spellings cannot compete", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const target = {
    ...cet4[0],
    id: "target-alloc",
    word: "allocate",
    meaning: "分配，拨给（经费）；划拨；分派",
    phonetic: "/ˈæləkeɪt/",
    choices: ["分配", "甲", "乙", "丙"],
    answerIndex: 0,
  };
  const word = (w: string, meaning: string, phonetic = "") => ({
    ...target, id: w, word: w, meaning, phonetic, choices: [meaning], answerIndex: 0,
  });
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

test("two to four options, stable answer mapping in both directions for fixed data", (t) => {
  clearLoadedOfficialCache();
  const { cet4Only, progress } = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const catalog = practiceCatalog(progress, "");
  const cards = prepareCards(catalog.visible, catalog.scopes.all, fixed);
  assert.ok(cards.length >= 9);
  assert.equal(cards.filter(card => card.word.word === cet4Only.word).length, 2);
  for (const mode of ["listen", "text"] as const) {
    for (const value of [0, .25, .55, .99]) {
      const round = startRound(cards, mode, 8, () => value);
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

test("size preview, duplicate clicks, text fallback, and retry flows", (t) => {
  clearLoadedOfficialCache();
  const { progress } = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const catalog = practiceCatalog(progress, "");
  const cards = prepareCards(catalog.visible, catalog.scopes.all, fixed);
  for (const value of [0, -1, 1.5, 101, NaN]) assert.equal(roundSize(8, value), 0);
  assert.equal(roundSize(0, 10), 0);
  assert.equal(roundSize(8, 1), 1);
  assert.equal(roundSize(8, 100), 8);

  const round = startRound(cards, "mixed", 5, fixed);
  assert.deepEqual(round.questions.map(q => q.mode), ["text", "listen", "text", "listen", "text"]);
  assert.equal(round.questions.length, roundSize(cards.length, 5));

  assert.equal(advanceQuestion(round, 0), round);
  for (const choice of [-1, 4, 1.5, NaN]) assert.equal(answerQuestion(round, 0, choice), round);
  const answered = answerQuestion(round, 0, 0);
  assert.equal(answerQuestion(answered, 0, 1), answered);
  assert.equal(answerQuestion(answered, 0, null), answered);
  const next = advanceQuestion(answered, 0);
  assert.equal(advanceQuestion(next, 0), next);

  const listenRound = startRound(cards, "listen", 3, fixed);
  const switched = switchToText(advanceQuestion(answerQuestion(listenRound, 0, 1), 0), fixed);
  assert.deepEqual(switched.questions.map(q => q.mode), ["listen", "text", "text"]);

  let mixed = startRound(cards, "mixed", 3, fixed);
  for (let i = 0; i < 3; i++) {
    const q = mixed.questions[i];
    const right = q.options.findIndex(item => item.id === q.word.id);
    mixed = advanceQuestion(answerQuestion(mixed, i, [right, (right + 1) % 4, null][i]), i);
  }
  for (const [i, filter] of (["wrong", "revealed"] as const).entries()) {
    const retry = retryRound(mixed, filter, fixed);
    assert.equal(retry.questions.length, 1);
    assert.equal(retry.questions[0].word.id, mixed.questions[i + 1].word.id);
  }
  assert.equal(retryRound(mixed, "all", fixed).questions.length, 3);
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
