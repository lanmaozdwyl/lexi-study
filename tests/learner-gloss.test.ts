import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import guides from "../content/learner-guides.json" with { type: "json" };
import { officialPos, quizGloss, wordClassLabel } from "../lib/learner-gloss.ts";
import { buildOfficialBookWords, dictEntryToWordItem, learnerEntry, type DictEntry } from "../lib/question-builder.ts";
import { OFFICIAL_BOOKS, officialAnswerIndex } from "../lib/official-catalog.ts";
import { lookupExactToken, searchDictionary, type DictionaryShardLoader } from "../lib/dictionary-search.ts";

const read = (p: string) => JSON.parse(readFileSync(p,"utf8"));
const entries: Record<string,DictEntry> = Object.assign({}, ...readdirSync("public/dict/entries").map(name=>read("public/dict/entries/"+name)));
const loader: DictionaryShardLoader = {
  loadEnShard:async key=>read("public/dict/en/"+key+".json"),
  loadZhBucket:async key=>read("public/dict/zh/"+key+".json"),
};

test("旧版词表能恢复明确的词性标签，未知词不猜测，自建词不覆盖", () => {
  assert.equal(officialPos("vocabulary","a. 美丽的"),"adjective");
  assert.equal(officialPos("","adv. 小心地"),"adverb");
  assert.equal(officialPos("","interj. 哎呀"),"interjection");
  assert.equal(officialPos("","[计] abc"),"");
  assert.equal(officialPos("noun","a. 可用的"),"noun");
  assert.equal(wordClassLabel({id:"custom-natural",partOfSpeech:"adjective"}),"adjective");
  assert.equal(quizGloss("a. 自然的；[医] 自然的"),"自然的");
  assert.equal(quizGloss("[计] 处理；[经] 处理"),"[计] 处理");
  assert.equal(entries["dict-natural"].word,"natural");
  const before = structuredClone(entries["dict-natural"]);
  const updated = learnerEntry(entries["dict-natural"]);
  assert.deepEqual(entries["dict-natural"],before);
  assert.deepEqual(learnerEntry(updated),updated);
  assert.equal(updated.pos,"adjective");
  assert.match(updated.shortZh,/自然的/);
  assert.doesNotMatch(updated.zh,/白痴/);
});

test("词书和详情共用释义。全部词条有词性，选择题选项唯一，服务端答案索引不变", () => {
  const ids = new Set<string>();
  for (const { id } of OFFICIAL_BOOKS) {
    const cards = buildOfficialBookWords(read("public/catalog/books/"+id+".json"));
    for (const card of cards) {
      const entry = learnerEntry(entries[card.id]);
      const detail = dictEntryToWordItem(entry);
      assert.equal(card.partOfSpeech,detail.partOfSpeech,card.id);
      assert.equal(card.meaning,detail.meaning,card.id);
      assert.ok(card.meaning && wordClassLabel(card) && card.partOfSpeech !== "vocabulary",card.id);
      for (const item of [card,detail]) {
        assert.equal(item.choices.length,4,item.id);
        assert.equal(new Set(item.choices).size,4,item.id);
        assert.equal(item.answerIndex,officialAnswerIndex(item.id));
        assert.equal(item.choices[item.answerIndex],item.meaning);
      }
      ids.add(card.id);
    }
  }
  assert.equal(ids.size,14936);
  for (const [id, guide] of Object.entries(guides)) {
    assert.ok(entries[id], id);
    assert.equal(ids.has(id), !("dictionaryOnly" in guide && guide.dictionaryOnly), id);
  }
});

test("双语搭配与底层检索元数据一致，中文搜新义不会继续召回已纠正的旧义",async () => {
  const rows = new Map<string, [string,string,string,string,number,number]>();
  for (const name of readdirSync("public/dict/en")) for (const row of read("public/dict/en/"+name).w) rows.set(row[1],row);
  for (const [id,guide] of Object.entries(guides)) {
    const row = rows.get(id)!;
    assert.deepEqual([guide.word,guide.phonetic,guide.mask,guide.rank],[row[0],row[2],row[4],row[5]],id);
    assert.ok(guide.collocation.toLowerCase().includes(guide.word.toLowerCase()),id);
    assert.ok(guide.definition && guide.translation && guide.meaning,id);
  }
  const hit = await lookupExactToken("natural",loader);
  assert.equal(hit?.shortZh,guides["dict-natural"].meaning);
  for (const [zh,id] of [["项目","dict-project"],["可乐","dict-cola"],["负担得起的","dict-affordable"],["自然的","dict-natural"]]) {
    const hits = await searchDictionary(zh,loader);
    assert.ok(hits.some(hit=>hit.id===id),id);
  }
  assert.ok(!(await searchDictionary("白痴",loader)).some(hit=>hit.id==="dict-natural"));
});

test("中文反查按词义排序，保留读音注释并显示查词页的读音", async () => {
  for (const [zh, word] of [
    ["争吵", "row"], ["琴弓", "bow"], ["铅", "lead"], ["垃圾", "refuse"],
    ["呼吸", "breath"], ["呼吸", "breathe"], ["良心", "conscience"],
  ]) {
    const reverse = (await searchDictionary(zh, loader)).find(hit => hit.id === "dict-" + word);
    assert.ok(reverse, zh + " / " + word);
    assert.equal(reverse.phonetic, (await lookupExactToken(word, loader))?.phonetic, word);
    if (word === "row") {
      assert.ok(reverse.score >= 1000);
      assert.ok(reverse.shortZh.includes("争吵（读 /raʊ/）"));
    }
  }
});
