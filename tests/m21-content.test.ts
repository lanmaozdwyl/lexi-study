import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import variants from "../content/advanced-examples.json" with { type: "json" };
import corrected from "../content/corrected-examples.json" with { type: "json" };
import translations from "../content/translated-examples.json" with { type: "json" };
import { practiceCard } from "../lib/advanced-senses.ts";
import { parseBookMembership } from "../lib/book-coverage.ts";
import { answerCompanionQuestion } from "../lib/companion-ask.ts";
import { companionEntry } from "../lib/companion-dictionary.ts";
import { companionClue, companionSupplements } from "../lib/companion-supplements.ts";
import type { TutorTurn } from "../lib/companion-tutor.ts";
import { contextSense, isOriginalExample, studyExample, studyExamples } from "../lib/context-senses.ts";
import { entryShardOf, OFFICIAL_BOOKS, officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, learnerEntry, practiceExample, type DictEntry } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { DEFAULT_STUDY_DECK_SETTINGS as settings, filterAndOrderDeckWords } from "../lib/study-deck.ts";
import { applyAnswer, createProgress, getStudyQueue } from "../lib/study-engine.ts";
import { dictationDeck } from "../lib/sentence-dictation.ts";
import { studyCue } from "../lib/study-modes.ts";
import { companionDepth } from "../scripts/audit-context-senses.mts";

const load = (name: string) => JSON.parse(readFileSync(new URL("../public/" + name + ".json", import.meta.url), "utf8"));
const entry = (id: string): DictEntry => load("dict/entries/" + entryShardOf(id))[id];
const book = (id: string) => buildOfficialBookWords(load("catalog/books/" + id));
const deck = { settings, membership: parseBookMembership(load("catalog/membership")) };

test("补译按来源和原文匹配，保留自建词、上游修订和次例句顺序", () => {
  const missing = translations.find(t => !t.replacesZh)!;
  const { id, en } = missing;
  const sample = { id, en };
  const original = { id: 1, en: "An unrelated first example." };
  const examples = [original, sample];
  const translated = studyExamples("dict-sample", examples);
  assert.deepEqual(translated, [original, { ...sample, zh: missing.zh }]);
  assert.deepEqual(examples, [original, { id, en }]);
  assert.equal(studyExamples("dict-sample", translated), translated);
  assert.equal(studyExamples("custom-123", examples), examples);
  for (const newer of [{ id, en: en + " New." }, { id: -1, en }, { ...sample, zh: "已有译文" }]) {
    assert.equal(studyExample("dict-sample", newer), newer);
  }
  const movement = entry("dict-movement").examples[0];
  const revised = studyExample("dict-movement", movement);
  assert.equal(revised.id, movement.id);
  assert.equal(revised.zh, "听说你儿子参加了学生运动。");
  const updated = { ...movement, zh: "后来更新的译文" };
  assert.equal(studyExample("dict-movement", updated), updated);
  const surplus = learnerEntry(entry("dict-surplus")).examples[0];
  assert.match(surplus.zh!, /盈余/);
  assert.doesNotMatch(surplus.zh!, /赤字/);
  assert.equal(contextSense("dict-surplus", surplus.en, surplus.id)?.meaning, "盈余，结余");
});

test("误取专名和病句的词条换用真实备选或独立编写的例句，保留语料来源", () => {
  for (const fix of corrected) {
    const raw = entry(fix.id);
    const previous = structuredClone(raw);
    const edited = learnerEntry(raw);
    const [first] = edited.examples;
    assert.deepEqual(first, { en: fix.en, zh: fix.zh });
    assert.ok(isOriginalExample(fix.id, first.en));
    assert.equal(contextSense(fix.id, first.en)?.meaning, fix.meaning);
    assert.equal(contextSense(fix.id, first.en, fix.replaces), undefined);
    const changed = { ...raw.examples[0], en: "Different English, same source number." };
    assert.equal(studyExample(fix.id, changed), changed);
    assert.deepEqual(learnerEntry(edited), edited);
    assert.deepEqual(raw, previous);
  }
  for (const [id, cue] of [["dict-resident", "Boston resident"], ["dict-sever", "sever ties"], ["dict-sprout", "to sprout"]]) {
    const raw = entry(id);
    const edited = learnerEntry(raw);
    const [first] = edited.examples;
    assert.ok(first.id && first.en.includes(cue) && first.zh);
    assert.equal(raw.examples.find(ex => ex.en === first.en)?.id, first.id);
    assert.equal(edited.examples.filter(ex => ex.id === first.id).length, 1);
  }
});

test("进阶例句只作用于当前练习，查词、答题位置、词书缓存和小舟按语境一致", () => {
  const loaded = new Map(["official-gre", "official-cet4", "official-ielts"].map(id => [id, book(id)]));
  for (const row of variants) {
    const [id, words] = [...loaded].find(([, cards]) => cards.some(c => c.id === row.id))!;
    const base = words.find(c => c.id === row.id)!;
    const before = structuredClone(base);
    const card = practiceCard(base, id);
    assert.equal(practiceCard(base, "official-zk"), base);
    assert.equal(practiceCard(base, "custom-1"), base);
    assert.equal(practiceCard({ ...base, tatoebaId: 0 }, id).context, base.context);
    if (row.baseEn) {
      assert.equal(base.tatoebaId, undefined);
      assert.equal(row.baseEn, base.context);
      const unrelated = { ...base, context: "They painted the board white." };
      assert.equal(practiceCard(unrelated, id), unrelated);
      assert.equal(practiceCard({ ...base, tatoebaId: row.baseId }, id).context, base.context);
    }
    assert.equal(card.context, row.en);
    assert.equal(card.contextZh, row.zh);
    assert.equal(card.choices[officialAnswerIndex(card.id)], row.meaning);
    assert.equal(card.answerIndex, base.answerIndex);
    assert.equal(card.tatoebaId, undefined);
    assert.ok(studyCue(card).cloze.includes("______"));
    assert.notEqual(card.meaning, base.meaning);
    const advClue = companionClue(card.id, card.context);
    assert.ok(advClue);
    assert.equal(companionClue(card.id, "Unrelated context for " + card.word + "."), undefined);
    assert.deepEqual(companionSupplements(card.id, "Unrelated context for " + card.word + "."), []);
    const baseClue = companionClue(base.id, base.context);
    if (baseClue) {
      assert.notEqual(baseClue, advClue);
      const advExamples = new Set(companionSupplements(card.id, card.context).map(e => e.en));
      const baseExamples = companionSupplements(base.id, base.context);
      assert.ok(baseExamples.length >= 2);
      for (const ex of baseExamples) assert.ok(!advExamples.has(ex.en));
    } else {
      assert.deepEqual(companionSupplements(base.id, base.context), []);
    }
    const view = companionEntry(learnerEntry(entry(row.id)), row.word,
      { wordId: row.id, context: card.context, contextZh: card.contextZh });
    assert.equal(view.meaning, card.meaning);
    assert.equal(view.phonetic, card.phonetic);
    assert.deepEqual(view.examples[0], { en: row.en, zh: row.zh });
    assert.deepEqual(base, before);
  }
});

test("present 在雅思换为动词读音和用法，词典和基础书仍保留原题", () => {
  const base = book("official-ielts").find(card => card.word === "present")!;
  const card = practiceCard(base, "official-ielts");
  assert.deepEqual([base.partOfSpeech, base.phonetic, base.meaning], ["adjective", "/ˈpreznt/", "目前的，现任的"]);
  assert.deepEqual([card.partOfSpeech, card.phonetic, card.meaning], ["verb", "/prɪˈzent/", "展示，汇报"]);
  assert.equal(card.answerIndex, base.answerIndex);
  assert.equal(practiceCard(base, "official-gk"), base);
  assert.equal(learnerEntry(entry(base.id)).examples[0].en, base.context);
  assert.match(companionClue(card.id, card.context)!, /will/);
  assert.match(companionSupplements(card.id, card.context)[0].en, /present its design/);
});

test("已学词按到期时间在新书里考进阶义，跨书复习不会改掉书外词的原题", t => {
  t.after(clearLoadedOfficialCache);
  const lower = "official-zk", upper = "official-gre";
  for (const id of [lower, upper]) registerLoadedOfficialBook(id, book(id));
  const now = new Date(2026, 11, 19, 12);
  const learned = applyAnswer(applyAnswer({ ...createProgress(), activeWordbook: lower },
    "dict-address", true, now), "dict-book", true, now);
  const next = { ...learned, activeWordbook: upper };
  const later = new Date(2027, 0, 1);
  const snapshot = structuredClone(next);
  assert.deepEqual(getStudyQueue(next, "review", now, deck), []);
  assert.equal(getStudyQueue(learned, "review", later, deck).find(w => w.id === "dict-address")?.meaning, "地址，住址");
  const mixed = getStudyQueue(next, "review-all", later, deck);
  assert.equal(mixed.length, 2);
  assert.equal(mixed.find(w => w.id === "dict-book")?.meaning, "书，书籍");
  assert.equal(mixed.find(w => w.id === "dict-address")?.meaning, "着手处理");
  assert.equal(getStudyQueue(next, "review", later, deck).length, 1);
  assert.deepEqual(next, snapshot);
});

test("dict-company 在中考基础义和进阶陪伴义下分别匹配独立小舟提示与补例", () => {
  const base = book("official-zk").find(card => card.id === "dict-company")!;
  const advanced = practiceCard(base, "official-gre");
  assert.notEqual(base.context, advanced.context);
  const baseClue = companionClue(base.id, base.context);
  const advClue = companionClue(advanced.id, advanced.context);
  assert.ok(baseClue && advClue && baseClue !== advClue);
  assert.match(baseClue, /employees|engineers/);
  const baseExamples = companionSupplements(base.id, base.context);
  const advExamples = companionSupplements(advanced.id, advanced.context);
  assert.ok(baseExamples.length >= 2 && advExamples.length >= 1);
  const advSet = new Set(advExamples.map(ex => ex.en));
  for (const ex of baseExamples) assert.ok(!advSet.has(ex.en));
});

test("book 的书籍义和预订义分别给提示，未知原句不会借用任何一组补例", () => {
  const noun = book("official-zk").find(card => card.id === "dict-book")!;
  const verb = practiceCard(noun, "official-cet4");
  assert.deepEqual([noun.meaning, verb.meaning], ["书，书籍", "预订，预约"]);
  assert.equal(verb.answerIndex, noun.answerIndex);
  const nounHint = companionClue(noun.id, noun.context);
  const verbHint = companionClue(verb.id, verb.context);
  assert.ok(nounHint && verbHint && nounHint !== verbHint);
  assert.doesNotMatch(nounHint, /预订|座位|\bbook\b/i);
  assert.match(verbHint, /座位/);
  const reading = companionSupplements(noun.id, noun.context);
  const booking = companionSupplements(verb.id, verb.context);
  assert.equal(reading.length, 2);
  assert.ok(booking.some(ex => ex.zh.includes("预订")));
  for (const ex of reading) {
    assert.doesNotMatch(ex.zh, /预订|预约/);
    assert.ok(!booking.some(other => ex.en === other.en));
  }
  const unseen = "I will book a different train.";
  assert.equal(companionClue(noun.id, unseen), undefined);
  assert.deepEqual(companionSupplements(noun.id, unseen), []);
});

test("首句只有一个可还原的目标词，不能借同句变形或复合词泄题", () => {
  for (const [word, exposed] of [
    ["deceive", /deceiv/i], ["kilogram", /kilogram/i], ["ape", /\bapes?\b/i],
    ["allergy", /allerg/i], ["clockwise", /clockwise/i],
    ["skim", /skim/i], ["parallel", /parallel/i], ["joke", /joke/i],
    ["agree", /agree/i], ["male", /male/i], ["reign", /reign/i],
  ] as const) {
    const card = learnerEntry(entry("dict-" + word)).examples[0];
    const { cloze } = studyCue({ word, context: card.en });
    assert.equal(cloze.match(/______/g)?.length, 1, word);
    assert.doesNotMatch(cloze, exposed, word);
    assert.equal(cloze.replace("______", word).toLowerCase(), card.en.toLowerCase(), word);
  }
});

test("切换到其他例句练习时也不能从相邻单词抄到答案", () => {
  for (const word of ["reign", "wind"]) {
    const raw = entry("dict-" + word);
    assert.ok(raw.examples[2].en.toLowerCase().split(word).length > 2);
    const card = practiceExample(learnerEntry(raw), null, "3");
    assert.ok(card && card.contextZh && !card.tatoebaId);
    const { cloze } = studyCue(card);
    assert.ok(!cloze.toLowerCase().includes(word));
    assert.equal(cloze.replace("______", word), card.context);
  }
});

test("共用吉他原句时 during 提示时间，if 提示疑问，两次追问互不串词", () => {
  const sentence = learnerEntry(entry("dict-during")).examples[0].en;
  assert.equal(sentence, learnerEntry(entry("dict-if")).examples[0].en);
  for (const [id, hint, target] of [
    ["dict-during", /the vacation/, /\bduring\b/],
    ["dict-if", /I wonder/, /\bif\b/],
  ] as const) {
    assert.match(companionClue(id, sentence)!, hint);
    const examples = companionSupplements(id, sentence);
    assert.ok(examples.length >= 2);
    for (const example of examples) assert.match(example.en, target);
  }
});

test("脱脂牛奶换句后小舟只对新版题面提示和补例", () => {
  const raw = entry("dict-skim");
  const before = raw.examples[0].en;
  const { en, zh } = learnerEntry(raw).examples[0];
  assert.match(en, /skim milk because/);
  assert.match(zh!, /几乎不含脂肪/);
  assert.equal(companionClue(raw.id, before), undefined);
  assert.deepEqual(companionSupplements(raw.id, before), []);
  const clue = companionClue(raw.id, en)!;
  assert.match(clue, /because/);
  assert.doesNotMatch(clue, /脱脂|skim/i);
  const examples = companionSupplements(raw.id, en);
  assert.match(examples[0].en, /morning coffee with skim milk/);
  assert.match(examples[1].en, /a cup of skim milk/);
});

test("同一句里的食物与含量、丢掉与职位和控制脾气各有自己的提示和补例", () => {
  for (const group of [
    [["food", /包装/], ["low", /high/]],
    [["lose", /管不住脾气/], ["position", /可能会失去什么/], ["keep", /your temper/]],
  ] as const) {
    const sentence = learnerEntry(entry("dict-" + group[0][0])).examples[0].en;
    const used = new Set<string>();
    for (const [word, cue] of group) {
      const id = "dict-" + word;
      assert.equal(learnerEntry(entry(id)).examples[0].en, sentence);
      assert.match(companionClue(id, sentence)!, cue);
      const examples = companionSupplements(id, sentence);
      assert.equal(examples.length, 2);
      for (const { en } of examples) {
        assert.ok(en.toLowerCase().split(/[^a-z]+/).includes(word), en);
        assert.ok(!used.has(en), en);
        used.add(en);
      }
    }
  }
});

test("八册默认顺序下小舟离线完成提示、举例、追问和整句翻译", async t => {
  const network = t.mock.method(globalThis, "fetch", async () => { throw new Error("离线"); });
  for (const { id } of OFFICIAL_BOOKS) {
    const { words } = filterAndOrderDeckWords(book(id), id, settings, deck.membership);
    assert.ok(words.length >= companionDepth, id);
    for (const [i, base] of words.slice(0, companionDepth).entries()) {
      const card = practiceCard(base, id);
      const label = id + " #" + (i + 1) + " " + card.id;
      const context = {
        wordId: card.id, word: card.word, pos: card.partOfSpeech, context: card.context,
        contextZh: card.contextZh, exerciseMode: "context" as const, resolved: false,
      };
      const history: TutorTurn[] = [];
      async function ask(question: string, ...expected: (string | undefined)[]) {
        const { mode, reply } = await answerCompanionQuestion(question, context, history.slice(-6));
        assert.equal(mode, "local", label);
        for (const text of expected) assert.ok(text && reply.includes(text), label + " " + question + " / " + reply);
        history.push({ role: "user", text: question }, { role: "assistant", text: reply });
      }
      await ask("给我一点提示", companionClue(card.id, card.context));
      context.resolved = true;
      const [first, second] = companionSupplements(card.id, card.context);
      await ask("再举个例子", first?.en, first?.zh);
      if (i >= 30) await ask("还有呢？", second?.en, second?.zh);
      await ask("把整句话翻译成中文", card.contextZh);
    }
  }
  assert.equal(network.mock.callCount(), 0);
});

test("apple 和字母 f 的四条例句按当句练习，上游修订不会被旧校订覆盖", () => {
  for (const [id, clues] of [
    ["dict-apple", ["a green apple", "cut the apple", "an apple fell out", "the apple of my grandfather's eye"]],
    ["dict-f", ["a lowercase f", "The function f", "The letter f", "the f key"]],
  ] as const) {
    const raw = entry(id);
    const detail = learnerEntry(raw);
    assert.equal(detail.examples.length, clues.length);
    for (const [i, clue] of clues.entries()) {
      const ex = detail.examples[i];
      const card = practiceExample(detail, null, String(i + 1))!;
      assert.ok(card.context.includes(clue), card.context);
      assert.equal(card.context, ex.en);
      assert.equal(card.contextZh, ex.zh);
      assert.equal(contextSense(id, ex.en, ex.id)?.cue, clue);
      const prompt = { target: raw.word, en: ex.en, zh: ex.zh!, meaning: card.meaning };
      assert.equal(dictationDeck([prompt], 1).length, 1);
      assert.equal(studyCue(card).cloze.replace("______", raw.word), ex.en);
      const source = raw.examples[i];
      const revised = { ...source, en: "The source sentence has been revised." };
      const changed = raw.examples.map((value, index) => index === i ? revised : value);
      assert.deepEqual(studyExamples(id, changed)[i], revised);
      if (ex.id === undefined) assert.equal(contextSense(id, ex.en, source.id), undefined);
      else assert.equal(ex.id, source.id);
    }
  }
});

test("小舟只在修订后的 dodge 原题提示和追问，shift 的补译与夜班义匹配", () => {
  const raw = entry("dict-dodge");
  const current = learnerEntry(raw).examples[0];
  assert.match(current.en, /dodge a question/);
  assert.equal(companionClue(raw.id, raw.examples[0].en), undefined);
  assert.deepEqual(companionSupplements(raw.id, raw.examples[0].en), []);
  const hint = companionClue(raw.id, current.en)!;
  assert.match(hint, /final score/);
  assert.doesNotMatch(hint, /回避|避开|\bdodge\b/i);
  assert.equal(companionSupplements(raw.id, current.en).length, 2);
  const shift = learnerEntry(entry("dict-shift")).examples[0];
  assert.equal(shift.zh, "汤姆在上夜班。");
  assert.equal(companionSupplements("dict-shift", shift.en).length, 2);
});
