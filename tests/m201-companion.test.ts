import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { answerCompanionQuestion as ask } from "../lib/companion-ask.ts";

// Resolve only the real, bundled dictionary shards. No model or user service.
const originalFetch = globalThis.fetch;
const requests: string[] = [];
const shard = /^\/dict\/(?:entries\/[a-f0-9]{2}|en\/[a-z]|zh\/\d{2})\.json$/;
before(() => {
  globalThis.fetch = async input => {
    const path = String(input);
    requests.push(path);
    if (!shard.test(path)) throw new Error("Unexpected request");
    return new Response(readFileSync(new URL("../public" + path, import.meta.url), "utf8"));
  };
});
after(() => {
  globalThis.fetch = originalFetch;
  assert.ok(requests.length > 0);
  assert.ok(requests.every(path => shard.test(path)), "Only local dictionary shards may be loaded");
});

const polish = {
  wordId: "dict-polish", word: "Polish",
  context: "I speak a little Polish, just enough to make myself understood.",
};
const raid = {
  wordId: "dict-raid", word: "raid",
  context: "Tom's number plates were stolen and used in a ram raid.",
};

test("past tense tore selects the verb throughout and overrides the current word", async () => {
  const answer = await ask("tore", raid, [{ role: "user", text: "上次的私人问题" }]);
  assert.equal(answer.mode, "local");
  assert.equal(answer.links?.[0].href, "/words/dict-tear");
  assert.match(answer.reply, /tore → tear（过去式）/);
  assert.match(answer.reply, /撕裂/);
  assert.match(answer.reply, /pull something apart/);
  assert.doesNotMatch(answer.reply, /眼泪|lacrimal|tear gas|raid|私人问题/i);
  const phrases = await ask("tore 的常用搭配", raid);
  assert.match(phrases.reply, /tear up/);
  assert.doesNotMatch(phrases.reply, /tear gas|raid/);
  const examples = await ask("tore 的例句", raid);
  assert.match(examples.reply, /tear down|doesn't tear/);
  assert.doesNotMatch(examples.reply, /tears|tear gas|raid/);
});

test("ambiguous tears keeps both grammatical possibilities", async () => {
  const { reply } = await ask("tears", {});
  assert.match(reply, /复数.*第三人称单数/);
  assert.match(reply, /眼泪/);
  assert.match(reply, /撕裂/);
});

test("past verbs favor verb examples but unchanged headwords retain noun senses", async () => {
  const { reply } = await ask("fought", {});
  assert.match(reply, /fought → fight/);
  assert.match(reply, /they fight you/);
  assert.doesNotMatch(reply, /a fight/);
  const base = await ask("run", {});
  assert.match(base.reply, /n\. 跑/);
  assert.match(base.reply, /vi\. 跑/);
});

test("raid examples exclude storage acronyms even if an old card supplies one", async () => {
  const current = await ask("看更多例句", raid);
  assert.match(current.reply, /ram raid/);
  assert.doesNotMatch(current.reply, /RAID|磁盘|storage|during the raid/);
  for (const answer of [
    await ask("raid 例句", polish),
    await ask("看更多例句", { ...raid, context: "RAID-1 achieves redundancy by mirroring data on several disks." }),
  ]) {
    assert.match(answer.reply, /ram raid/);
    assert.match(answer.reply, /during the raid/);
    assert.doesNotMatch(answer.reply, /RAID|磁盘|storage|Polish/);
    assert.equal(answer.links?.[0].href, "/words/dict-raid");
  }
});

test("explicit RAID-1 still finds storage terminology on a raid card", async () => {
  const { reply } = await ask("RAID-1", raid);
  assert.match(reply, /磁盘阵列/);
  assert.match(reply, /RAID-1 focuses/);
  assert.doesNotMatch(reply, /突袭|ram raid/);
});

test("Polish uses the reviewed language sense while explicit polish keeps the verb", async () => {
  const { reply } = await ask("这里是什么意思", polish);
  assert.match(reply, /释义：波兰语\n英解：the language spoken in Poland/);
  assert.match(reply, /speak a little Polish/);
  assert.doesNotMatch(reply, /擦亮|nail polish|Polish food/);
  assert.match((await ask("常用搭配", polish)).reply, /speak Polish/);
  assert.doesNotMatch((await ask("看更多例句", polish)).reply, /ambassador|Jews/);
  assert.match((await ask("这个词还有更多例句吗？", polish)).reply, /Polish 例句精选/);
  const explicit = await ask("polish", polish);
  assert.match(explicit.reply, /ˈpɒlɪʃ/);
  assert.match(explicit.reply, /擦亮/);
  assert.match(explicit.reply, /nail polish/);
  assert.doesNotMatch(explicit.reply, /波兰|Polish/);
});

test("brief explanations quote a reviewed cue and avoid guessing a sentence sense", async () => {
  const question = "请用一句话解释这里的词义";
  const language = await ask(question, polish);
  assert.equal(language.reply, "在「speak a little Polish」中，Polish 指「波兰语」。");
  assert.equal(language.links?.[0].href, "/words/dict-polish");
  const adjective = await ask(question, { ...polish, context: "She spoke to the Polish ambassador." });
  assert.equal(adjective.reply, "在「Polish ambassador」中，Polish 指「波兰的」。");
  const unseen = await ask(question, { ...polish, context: "This is Polish." });
  assert.match(unseen.reply, /常见意思/);
  assert.doesNotMatch(unseen.reply, /ambassador|speak a little|例句：|构词：/);
});

test("the active sentence selects the reviewed adjective, even before a meaning is available", async () => {
  const context = {
    wordId: "dict-adult", word: "adult",
    context: "Two adult tickets and three children's tickets to London, please.",
  };
  const { reply } = await ask("这个词什么意思", context);
  assert.match(reply, /成人的/);
  assert.match(reply, /grown-ups/);
  assert.match(reply, /Two adult tickets/);
  assert.doesNotMatch(reply, /like an adult|become an adult/);
  assert.match((await ask("常用搭配", context)).reply, /adult tickets/);
});

test("normal lookups, Chinese reverse lookup and the current phrase still work locally", async () => {
  assert.match((await ask("adventure", {})).reply, /冒险/);
  assert.match((await ask("用户", {})).reply, /\buser\b/);
  const context = {
    word: "movement", wordId: "dict-movement",
    context: "Your son took part in the student movement, I hear.",
  };
  assert.match((await ask("常用搭配", context)).reply, /高频搭配：student movement/);
});
