import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { answerCompanionQuestion as ask } from "../lib/companion-ask.ts";
import verbs from "../content/companion-verb-senses.json" with { type: "json" };
import verbForms from "../content/verb-form-supplements.json" with { type: "json" };
import { companionEntry } from "../lib/companion-dictionary.ts";
import { contextSense } from "../lib/context-senses.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import { learnerEntry } from "../lib/question-builder.ts";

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

test("补录词形只解释对应的动词义，专属例句不覆盖原形和当前题", async () => {
  assert.equal(new Set(verbForms.map(row => row.form)).size, verbForms.length);
  for (const { form, word, labels, meaning, examples, phrases, definition } of verbForms) {
    const id = "dict-" + word;
    const path = "../public/dict/entries/" + entryShardOf(id) + ".json";
    const raw = JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))[id];
    const initial = structuredClone(raw.forms);
    const entry = learnerEntry(raw);
    assert.deepEqual(raw.forms, initial);
    assert.deepEqual(learnerEntry(entry).forms, entry.forms);
    assert.deepEqual(entry.forms.filter(([, value]) => value === form).map(([kind]) => kind).sort(), labels.slice().sort());
    const result = await ask(form, {});
    assert.equal(result.mode, "local");
    assert.equal(result.links?.[0].href, "/words/" + id);
    for (const text of [form + " → " + word, meaning, definition, ...phrases]) assert.ok(result.reply.includes(text), result.reply);
    const reply = (await ask(form + " 的例句", {})).reply;
    assert.equal(examples.length, 2);
    for (const { en, zh } of examples) {
      assert.ok(en.split(/[^a-z]+/i).includes(form), en);
      assert.ok(en && zh && reply.includes(en) && reply.includes(zh), reply);
    }
    const first = entry.examples[0];
    assert.equal(companionEntry(entry, word).examples[0].en, first.en);
    assert.equal(companionEntry(entry, form, { wordId: id, context: first.en }).examples[0].en, first.en);
  }
  assert.match((await ask("righted 的例句", {})).reply, /right the boat/);
  assert.doesNotMatch((await ask("drank 的例句", {})).reply, /a cold drink/);
  assert.doesNotMatch((await ask("lain", {})).reply, /谎言|撒谎|说谎/);
  assert.match((await ask("bared", {})).reply, /袒露[\s\S]*bared my soul/);
  assert.doesNotMatch((await ask("shone 的例句", {})).reply, /rain or shine/);
  assert.match((await ask("rewound", {})).reply, /rewound → rewind[\s\S]*倒带/);
  assert.match((await ask("rewound 的例句", {})).reply, /rewound the tape[\s\S]*rewound the video/);
  const sown = await ask("sown", {});
  assert.match(sown.reply, /sown → sow[\s\S]*播种/);
  assert.doesNotMatch(sown.reply, /母猪|\/saʊ\//);
});

test("独立查词和切换例句时，分词、形容词和连词各自取义", async () => {
  for (const word of ["drunk", "born", "provided", "learned"]) {
    const id = "dict-" + word;
    const path = "../public/dict/entries/" + entryShardOf(id) + ".json";
    const entry = learnerEntry(JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))[id]);
    if (word === "drunk" || word === "born") {
      assert.deepEqual(entry.forms.filter(([, value]) => value === word || value === "borning"), [["过去分词", word]]);
    }
    for (const { en, zh } of entry.examples) {
      const context = { word, wordId: id, context: en, contextZh: zh, resolved: true };
      const sense = contextSense(id, en);
      assert.ok(sense);
      const result = await ask("这个词什么意思", context);
      assert.ok(result.reply.includes(sense.meaning) && result.reply.includes(en), result.reply);
      assert.ok(sense.phonetic && result.reply.includes(sense.phonetic), result.reply);
      assert.doesNotMatch(result.reply, / 或 \//);
    }
  }
  assert.match((await ask("provided 的常用搭配", {})).reply, /provided that/);
  assert.doesNotMatch((await ask("drunk", {})).reply, /过去式|drunk last/);
});

test("独立词形保留两种读音，大小写或当前例句明确时只答对应义项", async () => {
  const led = await ask("led", {});
  assert.match(led.reply, /led \/led\/[\s\S]*带领/);
  assert.match(led.reply, /lead 的过去式和过去分词/);
  assert.doesNotMatch(led.reply, /二极管|bulb/);
  assert.equal(led.links?.[0].href, "/words/dict-led");
  const diode = await ask("LED", {});
  assert.equal(diode.links?.[0].href, "/words/dict-led?form=LED");
  assert.match(diode.reply, /LED \/ˌeliːˈdiː\/[\s\S]*发光二极管[\s\S]*LED bulb/);
  assert.doesNotMatch(diode.reply, /引路|the guide/i);
  const town = await ask("Reading", {});
  assert.equal(town.links?.[0].href, "/words/dict-reading?form=Reading");
  assert.match(town.reply, /ˈredɪŋ[\s\S]*雷丁/);
  assert.doesNotMatch(town.reply, /阅读/);
  assert.match((await ask("bowed", {})).reply, /baʊd.*bəʊd[\s\S]*鞠躬[\s\S]*弓/);
  const id = "dict-wound";
  const source = new URL("../public/dict/entries/" + entryShardOf(id) + ".json", import.meta.url);
  const example = learnerEntry(JSON.parse(readFileSync(source, "utf8"))[id]).examples[2];
  const turned = await ask("wound", { word: "wound", wordId: id, context: example.en, resolved: true });
  assert.match(turned.reply, /waʊnd/);
  assert.doesNotMatch(turned.reply, /wuːnd|伤口/);
});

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

test("查明确的动词变形时只保留对应读音、搭配与动词例句", async () => {
  const { reply } = await ask("conducted", {});
  assert.match(reply, /conducted → conduct.*kənˈdʌkt/);
  assert.match(reply, /进行，指挥/);
  assert.doesNotMatch(reply, /ˈkɒndʌkt|行为|n\. /);
  assert.match((await ask("conducted 的搭配", {})).reply, /conduct a survey/);
  const refused = await ask("refused 的例句", {});
  assert.match(refused.reply, /refuse to answer/);
  assert.doesNotMatch(refused.reply, /household refuse|垃圾/);
  assert.match((await ask("closes", {})).reply, /kləʊz/);
  assert.match((await ask("housed", {})).reply, /haʊz/);
  assert.match((await ask("invalided", {})).reply, /退役/);
});

test("动词变形只用动词读音和例句，同形复数保留两种可能", async () => {
  const recording = (await ask("documenting", {})).reply;
  assert.match(recording, /documenting → document.*ˈdɒkjəment[\s\S]*记录，记载/);
  assert.doesNotMatch(recording, /ˈdɒkjəmənt|文件，文档/);
  const examples = (await ask("fermenting 的例句", {})).reply;
  assert.match(examples, /dough to ferment[\s\S]*food particles ferment/);
  assert.doesNotMatch(examples, /political ferment|a great ferment/);
  assert.match((await ask("impacting 的搭配", {})).reply, /impact the local economy/);
  assert.match((await ask("impacts", {})).reply, /复数.*第三人称单数.*ˈɪmpækt.*ɪmˈpækt/);
});

test("小舟优先解释独立词形，回到原形时只选动词读音和例句", async () => {
  for (const [form, ipa, meaning] of [
    ["documented", "/ˈdɒkjəmentɪd/", "有据可查的"],
    ["impacted", "/ɪmˈpæktɪd/", "阻生的"],
    ["articulated", "/ɑːˈtɪkjəleɪtɪd/", "铰接式的"],
    ["estimated", "/ˈestɪmeɪtɪd/", "估计的，预计的"],
    ["pitched", "/pɪtʃt/", "向前栽倒"],
  ]) {
    const result = await ask(form, {});
    assert.equal(result.mode, "local");
    assert.equal(result.links?.[0].href, "/words/dict-" + form);
    assert.ok(result.reply.startsWith(form + " " + ipa), result.reply);
    assert.ok(result.reply.includes(meaning), result.reply);
  }
  const verb = await ask("articulating", {});
  assert.match(verb.reply, /articulating → articulate.*ɑːˈtɪkjəleɪt/);
  assert.doesNotMatch(verb.reply, /ɑːˈtɪkjələt|善于表达的/);
  const examples = await ask("articulating 的例句", {});
  assert.match(examples.reply, /articulate my concerns[\s\S]*articulate each syllable/);
  assert.doesNotMatch(examples.reply, /being articulate|highly articulate/);
});

test("小舟区分 compliment 和 complement 的动词变形及形容词", async () => {
  const praise = await ask("complimented", {});
  assert.match(praise.reply, /complimented → compliment.*ˈkɒmplɪment[\s\S]*称赞/);
  assert.doesNotMatch(praise.reply, /ˈkɒmplɪmənt|相辅相成/);
  const examples = await ask("complimenting 的例句", {});
  assert.match(examples.reply, /compliment her on her clear presentation[\s\S]*compliment the chef/);
  assert.doesNotMatch(examples.reply, /a compliment|complement/);
  assert.match((await ask("complemented", {})).reply, /complemented → complement[\s\S]*相辅相成/);
  assert.match((await ask("complimentary", {})).reply, /免费提供[\s\S]*complimentary breakfast/);
  assert.match((await ask("complementary", {})).reply, /互补[\s\S]*complementary skills/);
});

test("上游变更原词音标后，小舟不再强制套用旧的动词读音", () => {
  const id = "dict-sow";
  const path = "../public/dict/entries/" + entryShardOf(id) + ".json";
  const raw = JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))[id];
  assert.equal(companionEntry(learnerEntry(raw), "sown").phonetic, "/səʊ/");
  const changed = learnerEntry({ ...raw, phonetic: "/new/" });
  assert.equal(companionEntry(changed, "sown").phonetic, "/new/");
});

test("保留词形歧义和动词本身有两种读音的情况", async () => {
  const houses = await ask("houses", {});
  assert.match(houses.reply, /复数.*第三人称单数/);
  assert.match(houses.reply, /房屋.*容纳/);
  const rowed = await ask("rowed", {});
  assert.match(rowed.reply, /划船.*rəʊ.*争吵.*raʊ/);
  const examples = await ask("rowed 的例句", {});
  assert.match(examples.reply, /row across the lake/);
  assert.match(examples.reply, /row about parking/);
  assert.doesNotMatch(examples.reply, /in a row|a row about/);
});

test("动词原形的读音来自查词词条，动词变形不会取用其他词性的例句", () => {
  assert.equal(new Set(verbs.map(row => row.id)).size, verbs.length);
  for (const row of verbs) {
    const path = "../public/dict/entries/" + entryShardOf(row.id) + ".json";
    const entry = learnerEntry(JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))[row.id]);
    const readings = row.phonetic.split(" 或 ");
    assert.ok(readings.every(ipa => entry.phonetic.split(" 或 ").includes(ipa)), row.id);
    assert.ok(row.meaning && row.definition && row.phrases.length, row.id);
    const examples = entry.examples.filter(ex => {
      const sense = contextSense(row.id, ex.en, ex.id);
      if (sense?.pos !== "verb") return false;
      assert.ok(sense.phonetic && readings.includes(sense.phonetic), ex.en);
      return true;
    });
    assert.equal(!examples.length, Boolean(row.extraExamples?.length), row.id);
    const forms = new Set(entry.forms.map(([, form]) => form));
    let checked = 0;
    for (const form of forms) {
      if (form === entry.word || entry.forms.some(([label, value]) =>
        value === form && !["过去式", "过去分词", "第三人称单数", "现在分词"].includes(label))) continue;
      const view = companionEntry(entry, form);
      assert.equal(view.phonetic, row.phonetic, form);
      assert.equal(view.meaning, row.meaning, form);
      assert.deepEqual(view.examples, row.extraExamples ?? examples, form);
      assert.ok(view.examples.every(ex => ex.en.trim() && ex.zh?.trim()), form);
      checked++;
    }
    assert.ok(checked, row.id);
  }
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

test("第十二轮小舟前一百八十词支持连续两例追问与原句翻译，补齐第二例句与独立词形", async () => {
  const ctx = {
    word: "hover", wordId: "dict-hover",
    context: "Hummingbirds can hover above flowers.",
    contextZh: "蜂鸟能悬停在花朵上方。",
    exerciseMode: "context" as const, pos: "verb", resolved: false,
  };
  const hint = await ask("给我一点提示", ctx, []);
  assert.equal(hint.mode, "local");
  assert.match(hint.reply, /蜂鸟/);
  assert.doesNotMatch(hint.reply, /悬停|盘旋|\bhover\b/i);
  const resolved = { ...ctx, resolved: true };
  const ex1 = await ask("再举个例子", resolved, [{ role: "user", text: "给我一点提示" }, { role: "assistant", text: hint.reply }]);
  assert.match(ex1.reply, /dragonfly paused to hover/);
  const ex2 = await ask("还有呢？", resolved, [
    { role: "user", text: "再举个例子" }, { role: "assistant", text: ex1.reply },
  ]);
  assert.match(ex2.reply, /rescue helicopter began to hover/);
  const tr = await ask("把整句话翻译成中文", resolved, [
    { role: "user", text: "还有呢？" }, { role: "assistant", text: ex2.reply },
  ]);
  assert.match(tr.reply, /蜂鸟能悬停在花朵上方/);
  for (const [word, needle] of [
    ["including", /ɪnˈkluːdɪŋ/],
    ["supposed", /səˈpəʊzd/],
    ["torn", /tɔːn/],
    ["lying", /ˈlaɪɪŋ/],
  ] as const) {
    const res = await ask(word, {});
    assert.equal(res.mode, "local");
    assert.match(res.reply, needle);
  }
});
