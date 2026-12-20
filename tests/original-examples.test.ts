import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import originals from "../content/original-examples.json" with { type: "json" };
import { companionEntry } from "../lib/companion-dictionary.ts";
import { contextSense, isOriginalExample, studyExample, studyExamples } from "../lib/context-senses.ts";
import { displayHeadword, posLabel } from "../lib/learner-gloss.ts";
import { dictEntryToWordItem, learnerEntry, type DictEntry } from "../lib/question-builder.ts";
import { dictationDeck } from "../lib/sentence-dictation.ts";
import { sentenceCards, sentenceFromWord } from "../lib/sentence-practice.ts";
import { studyCue } from "../lib/study-modes.ts";

test("每条新编双语例句都有可独立挖空的词头，可直接拼句和听写", () => {
  const english = new Set<string>();
  const chinese = new Set<string>();
  for (const { id, word, pos, meaning, en, zh } of originals) {
    assert.match(en, /^[A-Z].*[.?!]$/, id);
    assert.match(zh, /\p{Script=Han}.*[。？！]$/u, id);
    assert.match(meaning, /\p{Script=Han}/u, id);
    assert.notEqual(posLabel(pos), pos, id);
    assert.ok(!english.has(en.toLowerCase()) && !chinese.has(zh), id);
    english.add(en.toLowerCase());
    chinese.add(zh);
    const cue = studyCue({ word, context: en, hasExample: true });
    assert.equal(cue.cloze.split("______").length, 2, id);
    assert.equal(cue.cloze.replace("______", word).toLowerCase(), en.toLowerCase(), id);
    const prompt = { en, zh, target: word, meaning };
    assert.equal(sentenceCards([prompt])[0]?.tokens.join(" "), en, id);
    assert.deepEqual(dictationDeck([prompt]), [prompt], id);
  }
});

test("新编例句在原始查词、学习词条和小舟的本句义相同，不借用其他义项的英文解释", () => {
  const byId = new Map(originals.map(row => [row.id, row]));
  const dir = new URL("../public/dict/entries/", import.meta.url);
  let checked = 0;
  for (const name of readdirSync(dir)) {
    const entries: Record<string, DictEntry> = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
    for (const raw of Object.values(entries)) {
      const row = byId.get(raw.id);
      if (!row) continue;
      const { id, word, en, zh, meaning, pos } = row;
      const entry = learnerEntry(raw);
      assert.equal(displayHeadword(id, raw.word), word, id);
      assert.deepEqual(raw.examples, [], id);
      assert.deepEqual(entry.examples, [{ en, zh }], id);
      assert.deepEqual(learnerEntry(entry), entry, id);
      const card = dictEntryToWordItem(entry);
      assert.deepEqual(card, dictEntryToWordItem(raw), id);
      assert.equal(card.word, word, id);
      assert.equal(card.partOfSpeech, pos, id);
      assert.equal(card.enDef, "definition" in row ? row.definition : undefined, id);
      assert.deepEqual(sentenceFromWord(card), { id: undefined, en, zh, target: word, meaning }, id);
      const view = companionEntry(entry, word, { wordId: id, context: en });
      assert.ok(view.inContext, id);
      assert.equal(view.meaning, meaning, id);
      assert.equal(view.definition, "definition" in row ? row.definition : undefined, id);
      assert.equal(view.fragment, "cue" in row ? row.cue : undefined, id);
      assert.deepEqual(view.examples, [{ en, zh }], id);
      checked++;
    }
  }
  assert.equal(checked, originals.length);
});

test("本句义只匹配原文，已有或新收录的上游例句和自建词书保持原样", () => {
  const { id, en, meaning } = originals[0];
  const updated = [{ id: 1234, en: "A different sentence from the dictionary." }];
  assert.equal(studyExamples(id, updated), updated);
  assert.equal(studyExample(id, updated[0]), updated[0]);
  assert.deepEqual(studyExamples("custom-" + id, []), []);
  assert.ok(isOriginalExample(id, en));
  assert.equal(contextSense(id, en)?.meaning, meaning);
  assert.equal(contextSense(id, en, updated[0].id), undefined);
  assert.equal(contextSense(id, en + " More text."), undefined);
  assert.equal(contextSense("custom-" + id, en), undefined);
});
