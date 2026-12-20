import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  contrastBatch, contrastGroups, contrastLabel, contrastMistakes, contrastPrompt, contrasts,
  filterContrasts, findContrast, personalContrast, switchContexts,
} from "../lib/confusables.ts";
import { sentenceCards } from "../lib/sentence-practice.ts";

test("辨析两套语境全部落在真实词书内，每句有且仅有一个空位，能用于原句重组", () => {
  const index = JSON.parse(readFileSync("public/catalog/membership.json", "utf8"));
  const words = new Set(index.words.map(([word]: string[]) => word));
  const used = new Set<string>();
  const sentences = new Set<string>();
  assert.equal(contrasts.length, 40);
  assert.equal(contrastGroups.length, 4);
  for (const group of contrastGroups) assert.equal(contrasts.filter(pair => pair.group === group).length, 10);
  for (const pair of contrasts) {
    assert.equal(pair.words.length, 2);
    for (const answer of pair.words) {
      assert.ok(words.has(answer.word), answer.word);
      assert.equal(findContrast(answer.word), pair);
      assert.ok(!used.has(answer.word));
      used.add(answer.word);
      assert.equal(answer.examples.length, 2);
      assert.match(answer.cue, /[一-龥]/);
      for (const [variant, sample] of answer.examples.entries()) {
        assert.equal(sample.gap.split("___").length, 2);
        assert.match(sample.zh, /[一-龥]/);
        for (const {word} of pair.words) {
          assert.ok(!sample.gap.toLowerCase().split(/[^a-z]+/).includes(word), sample.gap);
        }
        const prompt = contrastPrompt({ answer, variant, pair, options: pair.words });
        assert.ok(!sentences.has(prompt.en));
        sentences.add(prompt.en);
        assert.equal(sentenceCards([prompt]).length, 1, prompt.en);
      }
    }
  }
  assert.equal(sentences.size, 160);
});

test("筛选支持英文及中文释义，直达入口只接受完整词形", () => {
  const pair = findContrast("  AFFECT ")!;
  assert.equal(contrastLabel(pair), "affect / effect");
  assert.equal(contrastLabel(findContrast("breathe")!), "breath / breathe");
  assert.equal(contrastLabel(findContrast("site")!), "site / sight");
  assert.deepEqual(filterContrasts(contrasts, "AfFEC"), [pair]);
  assert.deepEqual(filterContrasts(contrasts, "噪声"), [pair]);
  assert.equal(filterContrasts(contrasts, "xyzzy").length, 0);
  assert.equal(findContrast("aff"), undefined);
  assert.equal(findContrast("constructor"), undefined);
  assert.equal(findContrast("dict-affect"), undefined);
});

test("按词对抽样，组内两个词分开出题，换批不重不漏", () => {
  for (const chance of [0, .41, .999]) {
    const random = () => chance;
    const seen = new Set<string>();
    let remaining = [...contrasts];
    while (remaining.length) {
      const batch = contrastBatch(remaining, random);
      assert.equal(batch.cards.length, 8);
      for (const [i, card] of batch.cards.entries()) {
        assert.ok(!seen.has(card.answer.word));
        assert.ok(card.options.includes(card.answer));
        assert.notEqual(card.pair, batch.cards[i-1]?.pair);
        seen.add(card.answer.word);
      }
      remaining = batch.remaining;
    }
    assert.equal(seen.size, 80);
  }
  assert.equal(contrastBatch([]).cards.length, 0);
  assert.equal(contrastBatch(contrasts.slice(0,2)).cards.length, 4);
});

test("只重练答错的目标词，换新句不修改之前的选项和原句", () => {
  const { cards } = contrastBatch(contrasts, () => 0);
  const target = cards[0];
  const original = contrastPrompt(target);
  const mistakes = contrastMistakes(cards, [target.options.find(w => w !== target.answer)!.word, cards[1].answer.word]);
  assert.deepEqual(mistakes, [target]);
  const replay = switchContexts(mistakes);
  assert.notEqual(contrastPrompt(replay[0]).en, original.en);
  assert.deepEqual(contrastPrompt(target), original);
  assert.equal(replay[0].answer, target.answer);
  assert.deepEqual(contrastMistakes(replay, [target.answer.word]), []);
  assert.deepEqual(contrastPrompt(switchContexts(replay)[0]), original);
});

test("组内任意一词有错题、收藏或薄弱标记时才纳入个人选择", () => {
  const pair = findContrast("raise")!;
  const at = "2026-08-05T00:00:00.000Z";
  const record = { attempts:1, correct:0, stage:0, dueAt:at, lastAnsweredAt:at, mistaken:true };
  assert.equal(personalContrast(pair, { words:{"dict-rise":record} }), true);
  assert.equal(personalContrast(pair, { words:{"custom-rise":record} }), false);
  assert.equal(personalContrast(pair, { words:{}, wordCollection:{"dict-raise":{favorite:{value:true,at}}} }), true);
  for (const value of ["known","unmarked","unknown","unsure"] as const) {
    const match = personalContrast(pair, { words:{}, wordCollection:{"dict-rise":{familiarity:{value,at}}} });
    assert.equal(match, value === "unknown" || value === "unsure");
  }
});
