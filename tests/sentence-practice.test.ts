import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import test from "node:test";
import {correctPrefix, sentenceCards, sentenceFromWord, shuffledTiles, TILE_KEYS, withNextHint, sentenceReview, MAX_SENTENCES} from "../lib/sentence-practice.ts";
import type {DictEntry} from "../lib/question-builder.ts";
import type {WordItem} from "../lib/study-data.ts";

const prompt = (en: string) => ({ target: "budget", meaning: "预算", en });
test("只练真实可拆的英文句子，保留引号、缩写、连字符、来源与不同位置的重复词", () => {
  const en = "The team's long-term plan isn't the issue.";
  const cards = sentenceCards([
    prompt("Word: budget"), prompt("Definition of budget: a set amount of money"),
    prompt('In context, "budget" means 预算.'), prompt("One two three."),
    prompt("! ! ! !"), prompt("One two three " + "a".repeat(40)),
    { ...prompt(en), zh: "这个团队的长期计划没问题。", id: 5150 },
    prompt(en.toLowerCase()),prompt("This is a very long sentence and it should not be used as a short and simple starter question."),
  ]);
  assert.equal(cards.length,1);
  assert.equal(cards[0].tokens.join(" "),en);
  assert.equal(cards[0].id,5150);
  assert.equal(cards[0].zh, "这个团队的长期计划没问题。");
  assert.equal(correctPrefix(cards[0].tokens,[5,1,2,3,4,0,6]), 7);
  assert.equal(correctPrefix(cards[0].tokens,[0,1,2,3,4,0,6]), 5);
  assert.equal(correctPrefix(cards[0].tokens,[-1]), 0);
  assert.deepEqual(withNextHint(cards[0].tokens,[5,1,4,2]),[5,1,2]);
  assert.deepEqual(withNextHint(cards[0].tokens,[5,1,2,3,4]),[5,1,2,3,4,0]);
});

test("释义卡不出拼句题，去重后保留原顺序，每轮上限十句", () => {
  const card = sentenceFromWord({ word: "thing", hasExample:false, context:"This is not a sentence to use." } as WordItem);
  assert.equal(sentenceCards([card]).length,0);
  const examples = Array.from({length: 15}, (_,index)=>prompt("We need a budget for project " + index + "."));
  const deck = sentenceCards([examples[2], ...examples]);
  assert.equal(deck.length, MAX_SENTENCES);
  assert.deepEqual(deck.slice(0,2).map(c => c.en),[examples[2].en, examples[0].en]);
  const review = sentenceReview([
    {card:deck[0],outcome:"independent"},{card:deck[1],outcome:"assisted"},{card:deck[2],outcome:"revealed"},
  ]);
  assert.deepEqual(review, {independent:1, assisted:1, revealed:1, missed:[deck[1],deck[2]]});
  assert.notDeepEqual(shuffledTiles(deck[0],0),shuffledTiles(deck[0],1));
});

test("整库验证每个可练句子都不会直接给出原序，词块不丢失并能靠提示还原", () => {
  let words = 0, total = 0;
  for (const shard of readdirSync("public/dict/entries")) {
    const entries = JSON.parse(readFileSync("public/dict/entries/" + shard, "utf8")) as Record<string, DictEntry>;
    for (const item of Object.values(entries)) {
      const cards = sentenceCards(item.examples.map(ex=>({...ex, target:item.word, meaning:item.shortZh})));
      if (cards.length) words++;
      for (const card of cards) {
        total++;
        const order = shuffledTiles(card, 0);
        assert.ok(order.length === card.tokens.length && order.length <= TILE_KEYS.length);
        assert.equal(new Set(order).size, order.length);
        assert.ok(correctPrefix(card.tokens,order) < order.length);
        let ids: number[] = [];
        for (let i = 0; i < order.length; i++) ids = withNextHint(card.tokens,ids);
        assert.equal(correctPrefix(card.tokens,ids),order.length);
      }
    }
  }
  assert.ok(words > 29000 && total > 90000, "unexpected loss of sentence practice coverage");
});
