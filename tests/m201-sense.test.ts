import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { auditContextSenses } from "../scripts/audit-context-senses.mts";
import { contextSense, fitsStudyExample, studyExamples } from "../lib/context-senses.ts";
import { lookupExactToken, searchDictionary, type DictionaryShardLoader } from "../lib/dictionary-search.ts";
import { entryShardOf, officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, dictEntryToWordItem, learnerEntry, type DictEntry } from "../lib/question-builder.ts";
import { maskWordInSentence } from "../lib/study-modes.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL("../public/" + path, import.meta.url), "utf8"));
const entry = (id: string): DictEntry => read("dict/entries/" + entryShardOf(id) + ".json")[id];
const loader: DictionaryShardLoader = {
  loadEnShard: async letter => read("dict/en/" + letter + ".json"),
  loadZhBucket: async bucket => read("dict/zh/" + bucket + ".json"),
};

test("八册题面、首轮语境、语料出处和词典练习逐项对照，精简后 Polish 仍在高考和四级", () => {
  const report = auditContextSenses();
  assert.equal(report.slots, 38_846);
  assert.equal(report.uniqueWords, 14_936);
  assert.equal(report.originalExamples, 1_451);
  assert.equal(report.wordsWithoutExamples, 0);
  assert.equal(report.firstHundredWords, 760);
  assert.equal(report.firstTwoHundredWords, 1428);
  assert.equal(report.openingWords, 238);
  assert.equal(report.advancedCards, 20);
  assert.equal(report.companionClues, report.openingWords + report.advancedCards);
  assert.ok(report.companionExamples >= report.companionClues);
  assert.ok(report.annotatedBookWords >= report.firstTwoHundredWords);
  assert.ok(report.translatedWords >= 8577);
  assert.equal(report.books.filter(book => book.polishRaw).length, 7);
  assert.deepEqual(report.books.filter(b => b.polishRetained).map(b => [b.id, b.polishRetained]),
    [["official-gk", 1097], ["official-cet4", 7]]);
});

test("看句选义、挖空与单词练习都保留 Polish 的语言义、重音和计分位置", () => {
  const id = "dict-polish";
  const direct = dictEntryToWordItem(learnerEntry(entry(id)));
  const official = buildOfficialBookWords(read("catalog/books/official-cet4.json")).find(card => card.id === id)!;
  for (const word of [direct, official]) {
    assert.equal(word.word, "Polish");
    assert.equal(word.phonetic, "/ˈpəʊlɪʃ/");
    assert.equal(word.partOfSpeech, "noun");
    assert.equal(word.meaning, "波兰语");
    assert.equal(word.choices[officialAnswerIndex(id)], "波兰语");
    assert.equal(word.choices.filter(choice => choice === "波兰语").length, 1);
    assert.doesNotMatch(word.choices.join(" ") + word.explanation, /擦亮|上光剂|波兰人/);
    assert.match(word.enDef!, /language spoken in Poland/);
    assert.match(word.context, /speak a little Polish/);
    assert.match(word.contextZh!, /波兰语/);
    assert.match(maskWordInSentence(word.context, word.word).masked, /speak a little ______/);
  }
  assert.deepEqual(direct.choices, official.choices);
});

test("同一词条的大小写、不同例句和自建词不会继承无关义项", () => {
  const id = "dict-polish";
  const [language, adjective] = entry(id).examples;
  assert.equal(contextSense(id, adjective.en, adjective.id)?.pos, "adjective");
  assert.equal(contextSense(id, adjective.en, language.id), undefined);
  assert.equal(contextSense(id, language.en.replace("Polish", "polish")), undefined);
  assert.equal(contextSense(id, "I speak a little Polishness."), undefined);
  assert.equal(contextSense("custom-polish", language.en, language.id), undefined);
  assert.equal(fitsStudyExample("Polish", "Polish the shoes."), false);
  assert.equal(fitsStudyExample("Polish", "nail polish"), false);
  assert.equal(fitsStudyExample("polish", "Polish the shoes."), true);
  assert.equal(fitsStudyExample("polish", language.en), false);
  assert.equal(fitsStudyExample("raid", "RAID-1 uses mirrors."), false);
  assert.equal(fitsStudyExample("raid", "They faced a raid."), true);
});

test("查词、词形还原及简繁中文反查区分大小写读音，命中同一个学习 ID", async () => {
  for (const query of ["Polish", "Polish.", "波兰语", "波蘭語", "polish", "polishes", "polishing", "擦亮", "润色"]) {
    const hit = (await searchDictionary(query, loader)).find(item => item.id === "dict-polish");
    assert.ok(hit, query);
    const upper = /^(Polish|波)/.test(query);
    assert.equal(hit.word, upper ? "Polish" : "polish", query);
    assert.equal(hit.phonetic, upper ? "/ˈpəʊlɪʃ/" : "/ˈpɒlɪʃ/", query);
    assert.match(hit.shortZh, upper ? /波兰语/ : /擦亮/, query);
    assert.doesNotMatch(hit.shortZh, upper ? /擦亮/ : /波兰语/, query);
  }
  for (const token of ["Polish", "polish", "polishes"]) {
    const hit = await lookupExactToken(token, loader);
    assert.equal(hit?.word, token === "Polish" ? "Polish" : "polish");
    assert.match(hit!.shortZh, token === "Polish" ? /波兰语/ : /擦亮/);
  }
});

test("多音词、词性和词书首轮常见搭配按当前例句判义", () => {
  for (const [id, pos, zh, ipa] of [
    ["movement", "noun", "社会运动", "/ˈmuːvmənt/"],
    ["adult", "adjective", "成人的", "/ˈædʌlt/"],
    ["calm", "adjective", "镇静的，冷静的", "/kɑːm/"],
    ["raid", "noun", "突袭，抢劫", "/reɪd/"],
    ["may", "auxiliary verb", "可能，也许", "/meɪ/"],
    ["read", "verb", "读过（过去分词）", "/red/"],
    ["lead", "noun", "铅笔芯", "/led/"],
  ]) {
    const card = dictEntryToWordItem(entry("dict-" + id));
    assert.deepEqual([card.partOfSpeech, card.meaning, card.phonetic], [pos, zh, ipa], id);
  }
  assert.equal(contextSense("dict-lead", "This could lead to an accident.")?.phonetic, "/liːd/");
});

test("替换错配专名例句时保留来源，不改原词库或覆盖上游新例句", () => {
  const raw = entry("dict-messenger");
  const before = structuredClone(raw);
  assert.match(raw.examples[0].en, /MESSENGER/);
  const resolved = learnerEntry(raw);
  assert.deepEqual(resolved.examples[0], before.examples.find(ex => ex.id === 807580));
  assert.equal(resolved.examples.filter(ex => ex.id === 807580).length, 1);
  assert.deepEqual(dictEntryToWordItem(resolved), dictEntryToWordItem(raw));
  assert.deepEqual(raw, before);
  assert.deepEqual(learnerEntry(resolved), resolved);
  const changed = [{ en: "The messenger was here earlier.", id: 9999 }];
  assert.deepEqual(studyExamples(raw.id, changed), changed);
});
