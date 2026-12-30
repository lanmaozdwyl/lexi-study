import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import originals from "../content/original-examples.json" with { type: "json" };
import corrected from "../content/corrected-examples.json" with { type: "json" };
import {
  alignTranscript, dictationDeck, dictationSummary, listeningExamples, MAX_TRANSCRIPT, transcriptWords,
} from "../lib/sentence-dictation.ts";
import guides from "../content/learner-guides.json" with { type: "json" };
import { entryShardOf } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, dictEntryToWordItem, learnerEntry } from "../lib/question-builder.ts";

const prompt = (en: string) => ({ en, target:"study", meaning:"学习" });

test("听写统一大小写、全角字母、弯引号和标点，保留缩写与实词", () => {
  assert.deepEqual(transcriptWords(" ‘We’re’ HERE — right? "), ["we're","here","right"]);
  assert.equal(alignTranscript("He’s not ready.", "ＨＥ'S  not \nREADY!").correct, true);
  assert.equal(alignTranscript("We're here.", "were here").correct, false);
  assert.equal(alignTranscript("A well-known fact.", "a well known fact").correct, true);
  assert.equal(alignTranscript("I can swim.", "I can swim 中文").correct, false);
  assert.equal(alignTranscript("I can swim.", "I can swim 2").correct, false);
  assert.equal(alignTranscript("", "").correct, false);
  assert.throws(() => alignTranscript("hello","a".repeat(MAX_TRANSCRIPT+1)),RangeError);
});

test("逐词对照将遗漏、多写和写错分别标出，连续重复词不影响后文", () => {
  const {edits,errors} = alignTranscript("She has a little blue bag.", "She has little green bag too!");
  assert.equal(errors,3);
  assert.deepEqual(edits, [
    {kind:"match",expected:"she"}, {kind:"match",expected:"has"},
    {kind:"missing",expected:"a"}, {kind:"match",expected:"little"},
    {kind:"replace",expected:"blue",typed:"green"}, {kind:"match",expected:"bag"},
    {kind:"extra",typed:"too"},
  ]);
  const repeated = alignTranscript("I had had enough.", "I had enough");
  assert.equal(repeated.errors,1);
  assert.deepEqual(repeated.edits.filter(e=>e.kind==="missing"),[{kind:"missing",expected:"had"}]);
  assert.equal(alignTranscript("We were here.", "").errors,3);
});

test("过滤释义占位、过长、过短、纯数字与重复例句，保留真实语料编号", () => {
  const base = { ...prompt("We love to study."), id:42, zh:"我们爱学习。" };
  assert.deepEqual(dictationDeck([
    prompt(""),prompt("In context, “study” means to learn."),prompt("Definition of study at school"),
    prompt("Word: study hard every day."),prompt("Study at home."),prompt("I studied in 2018."),
    prompt("the ".repeat(18)),prompt("A book from 北京."),base,prompt("we LOVE to study!"),
  ]),[base]);
  assert.equal(dictationDeck([]).length,0);
});

test("八册首选例句可从播放光标开始，每批最多五句，绕回开头后结束", () => {
  const all = new Set<string>();
  const authored = new Map([...originals, ...corrected].map(row => [row.en, row]));
  const selected = new Set<string>();
  const files = readdirSync("public/catalog/books").filter(name=>name.endsWith(".json"));
  assert.equal(files.length,8);
  for (const file of files) {
    const words = buildOfficialBookWords(JSON.parse(readFileSync("public/catalog/books/" + file,"utf8")));
    const rotated = [...listeningExamples(words, words.length-1)];
    assert.equal(rotated[0].target,words.at(-1)!.word);
    assert.equal(rotated[1].target,words[0].word);
    assert.equal(rotated.length,words.length);
    assert.equal(dictationDeck(rotated).length,5);
    const deck = dictationDeck(rotated, Infinity);
    assert.ok(deck.length >= 1000);
    for (const entry of deck) {
      const original = authored.get(entry.en);
      if (original) {
        assert.equal(entry.id, undefined);
        assert.equal(entry.target, original.word);
        assert.equal(entry.zh, original.zh);
        selected.add(original.id);
      } else {
        assert.ok(entry.id && entry.id > 0);
      }
      all.add(transcriptWords(entry.en).join(" "));
    }
  }
  assert.ok(all.size >= 10000);
  // Some inflected headwords are accessible only by direct lookup.
  for (const [id, guide] of Object.entries(guides)) {
    if (!("dictionaryOnly" in guide && guide.dictionaryOnly)) continue;
    const raw = JSON.parse(readFileSync("public/dict/entries/" + entryShardOf(id) + ".json", "utf8"))[id];
    const card = dictEntryToWordItem(learnerEntry(raw));
    if (!authored.has(card.context)) continue;
    assert.ok(!selected.has(id));
    const [item] = dictationDeck([...listeningExamples([card], 0)]);
    assert.equal(item.en, card.context, id);
    assert.equal(item.id, undefined);
    assert.equal(item.zh, authored.get(card.context)?.zh);
    selected.add(id);
  }
  for (const row of authored.values()) assert.ok(selected.has(row.id), row.id + " 未进入听写队列");
  assert.equal(selected.size, originals.length + corrected.length);
});

test("提示后答对、错误和看原句收进重听，独立听对不重复", () => {
  const cards = ["A", "B", "C", "D"].map(prompt);
  const summary = dictationSummary([
    {card:cards[0],result:"assisted"},{card:cards[1],result:"independent"},
    {card:cards[2],result:"missed"},{card:cards[3],result:"revealed"},
  ]);
  assert.deepEqual(summary, {independent:1,assisted:1,retry:[cards[0],cards[2],cards[3]]});
});
