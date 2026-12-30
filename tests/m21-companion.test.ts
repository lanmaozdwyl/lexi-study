import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import prompts from "../content/companion-supplements.json" with { type: "json" };
import { BYOK_STORAGE_KEY } from "../lib/byok-ai.ts";
import { answerCompanionQuestion as ask } from "../lib/companion-ask.ts";
import type { CompanionContext } from "../lib/companion-personas.ts";
import type { TutorTurn } from "../lib/companion-tutor.ts";
import { contextSense } from "../lib/context-senses.ts";

const movement: CompanionContext = {
  word: "movement", wordId: "dict-movement", pos: "noun",
  context: "Your son took part in the student movement, I hear.",
  exerciseMode: "context", resolved: false, wordHidden: false,
};

const originalFetch = globalThis.fetch;
const localRequests: string[] = [];
const dictPath = /^\/dict\/(?:entries\/[a-f0-9]{2}|en\/[a-z]|zh\/\d{2})\.json$/;
before(() => {
  globalThis.fetch = async input => {
    const path = String(input);
    localRequests.push(path);
    if (!dictPath.test(path)) throw new Error("Unexpected request");
    return new Response(readFileSync(new URL("../public" + path, import.meta.url), "utf8"));
  };
});
after(() => {
  globalThis.fetch = originalFetch;
  assert.ok(localRequests.every(path => dictPath.test(path)), "No real provider or user service");
});

test("scored recall limits pre-answer requests to local hints, including explicit answer requests", async () => {
  for (const wordHidden of [false, true]) {
    const context = { ...movement, wordHidden, onHint: () => {} };
    const hint = await ask("给我一点提示", context);
    for (const question of ["翻译整句并告诉我答案", "movement 是什么意思", "给我例句", "其他词的解释"]) {
      const result = await ask(question, context);
      assert.equal(result.mode, "local");
      assert.equal(result.links, undefined);
      assert.equal(result.reply, hint.reply);
    }
  }
});

// Match the six-turn history kept by the study dialog.
function conversation(context: CompanionContext) {
  const history: TutorTurn[] = [];
  return async (text: string) => {
    const response = await ask(text, context, history.slice(-6));
    history.push({ role: "user", text }, { role: "assistant", text: response.reply });
    return response;
  };
}

test("a reviewed sentence and its active translation work even before the first dictionary fetch", async t => {
  const localFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => { requests++; throw new Error("simulated offline"); };
  t.after(() => { globalThis.fetch = localFetch; });
  const next = conversation({ ...movement, contextZh: "听说你儿子参加了学生运动。" });
  assert.match((await next("请用一句话解释这里的词义")).reply, /student movement.*社会运动/);
  assert.match((await next("为什么？")).reply, /took part in/);
  assert.match((await next("把整句话翻译成中文")).reply, /学生运动/);
  assert.match((await next("再举个例子")).reply, /运动/);
  assert.match((await next("还有呢？")).reply, /运动/);
  assert.equal(requests, 0);
  const unknown = await ask("这里的词义怎么理解", { ...movement, context: "A movement in the dark." });
  assert.match(unknown.reply, /暂时查不到/);
  assert.doesNotMatch(unknown.reply, /student movement|社会运动/);
});

test("run 谈到特卖会时提示时长，连续追问不跳到跑步或经营的用法", async () => {
  const context: CompanionContext = {
    word: "run", wordId: "dict-run", pos: "verb", exerciseMode: "context", resolved: false,
    context: "The bargain sale will run for three days, beginning today.",
    contextZh: "这场特卖会从今天开始，为期三天。",
  };
  const next = conversation(context);
  const hint = await next("给我一点提示");
  assert.match(hint.reply, /sale.*for three days/);
  assert.doesNotMatch(hint.reply, /持续|延续/);
  context.resolved = true;
  assert.match((await next("再举个例子")).reply, /exhibition will run for six weeks/);
  assert.match((await next("还有呢？")).reply, /courses run until the end of August/);
  assert.match((await next("把整句话翻译成中文")).reply, /这场特卖会从今天开始，为期三天/);
});

test("pre-answer clues progress from sentence evidence to a gap without giving the correct option", async () => {
  const next = conversation(movement);
  const hint = await next("给我一点提示");
  const second = await next("为什么？");
  const third = await next("再简单一点");
  assert.match(hint.reply, /took part in/);
  assert.match(hint.reply, /student/);
  assert.match(second.reply, /student ______/);
  assert.notEqual(third.reply, second.reply);
  for (const response of [hint, second, third, await next("还有呢？"), await next("再简单一点")]) {
    assert.doesNotMatch(response.reply, /社会运动|入学考试|社团会议|毕业典礼/);
    assert.equal(response.links, undefined);
  }
  const general = await ask("给点提示", { ...movement, context: "She noticed a movement behind the curtain." });
  assert.match(general.reply, /______ behind the curtain/);
  assert.doesNotMatch(general.reply, /took part|student|社会运动/);
  const noCard = await ask("给我一点提示", {});
  assert.match(noCard.reply, /练习/);
  assert.doesNotMatch(noCard.reply, /选项|拼写/);
  const graded = await ask("为什么？", { ...movement, resolved: true }, [
    { role: "user", text: "给我一点提示" }, { role: "assistant", text: hint.reply },
  ]);
  assert.match(graded.reply, /student movement.*社会运动/);
});

test("explanation, memory aid, and follow-ups refer to the active sense", async () => {
  const next = conversation(movement);
  const answer = await next("这里的 movement 怎么理解？");
  assert.match(answer.reply, /student movement.*社会运动/);
  assert.match((await next("为什么？")).reply, /took part in/);
  const shorter = await next("再简单一点");
  assert.match(shorter.reply, /社会运动/);
  assert.ok(shorter.reply.length < answer.reply.length);
  assert.match((await next("怎么记这个词？")).reply, /move.*ment/);
  assert.match((await next("常用搭配")).reply, /student movement/);
});

test("a new example must match the active sense and not repeat the sentence or recent replies", async () => {
  const next = conversation(movement);
  const first = await next("再举个例子");
  const second = await next("还有呢？");
  assert.notEqual(first.reply, second.reply);
  for (const { reply } of [first, second]) {
    assert.match(reply, /\bmovement\b.*\n.*\bmovement\b.*\n.*运动/);
    assert.doesNotMatch(reply, /Your son|dancer/);
  }
  for (const question of ["还有呢", "再举个例子", "看更多例句"]) {
    assert.match((await next(question)).reply, /暂时没有更多/);
  }
  const other = await ask("再举个例子", { ...movement, context: "Each movement of the dancer was perfect." });
  assert.match(other.reply, /暂时没有更多/);
  assert.doesNotMatch(other.reply, /student movement|社会运动/);
  assert.doesNotMatch((await ask("再举个例子", {})).reply, /movement|本句词义/);
});

test("second-round hints and follow-ups use the right sense, even for familiar words", async () => {
  const next = conversation({
    word: "paper", wordId: "dict-paper", exerciseMode: "context", resolved: false,
    context: "According to today's paper, there was a fire in the city.",
  });
  const hint = await next("给我一点提示");
  assert.match(hint.reply, /today's/);
  assert.doesNotMatch(hint.reply, /报纸/);
  const example = await next("再举个例子");
  assert.match(example.reply, /local paper.*\n.*报纸/);
  assert.doesNotMatch(example.reply, /fire in the city/);
  assert.match((await next("还有呢")).reply, /暂时没有更多/);
});

test("the third batch supports two distinct follow-ups and keeps the original sentence for translation", async () => {
  const next = conversation({
    word: "embark", wordId: "dict-embark", exerciseMode: "context", resolved: false,
    context: "The team will embark on a journey across the desert.",
    contextZh: "这支队伍将踏上横穿沙漠的旅程。",
  });
  const hint = await next("给我一点提示");
  assert.match(hint.reply, /on a journey/);
  assert.doesNotMatch(hint.reply, /踏上|复仇/);
  const first = await next("再举个例子");
  const second = await next("还有呢？");
  assert.match(first.reply, /embark on a walking tour.*\n.*徒步/);
  assert.match(second.reply, /embark on a new project.*\n.*项目/);
  assert.match((await next("还有呢？")).reply, /暂时没有更多/);
  assert.match((await next("把整句话翻译成中文")).reply, /横穿沙漠/);
});

test("每组专门提示和后续例句均可按顺序离线使用", async () => {
  const start = localRequests.length;
  for (const { wordId, context, hint, examples } of prompts) {
    const sense = contextSense(wordId, context);
    assert.ok(sense, wordId);
    const next = conversation({ word: sense.word, wordId, context, exerciseMode: "context", resolved: false });
    assert.equal((await next("给我一点提示")).reply, hint, wordId);
    for (const [i, { en, zh }] of examples.entries()) {
      const response = await next(i === 0 ? "再举个例子" : "还有呢？");
      assert.equal(response.mode, "local", wordId);
      assert.ok(response.reply.includes(en) && response.reply.includes(zh), wordId + " 第 " + (i + 1) + " 条");
    }
  }
  assert.equal(localRequests.length, start);
});

test("第四批小舟提示、两次追问与原句翻译都保持 read 的过去分词用法", async () => {
  const next = conversation({
    word: "read", wordId: "dict-read", exerciseMode: "context", resolved: false,
    context: "This was the most interesting book that she had ever read.",
    contextZh: "这是她读过的最有趣的书。",
  });
  const hint = await next("给我一点提示");
  assert.match(hint.reply, /had ever.*red/);
  assert.doesNotMatch(hint.reply, /读过/);
  assert.match((await next("再举个例子")).reply, /have read that story.*\n.*两遍/);
  assert.match((await next("还有呢？")).reply, /had read the letter.*\n.*信/);
  assert.match((await next("还有呢？")).reply, /暂时没有更多/);
  assert.match((await next("把整句话翻译成中文")).reply, /读过的最有趣的书/);
});

test("a secondary dictionary example can use a reviewed sibling, never a different reading", async () => {
  const next = conversation({
    word: "lead", wordId: "dict-lead", resolved: true,
    context: "Driving on a slippery road can lead to a car wreck.",
  });
  const first = await next("再举个例子");
  const second = await next("还有呢？");
  for (const answer of [first, second]) {
    assert.match(answer.reply, /lead to an? (serious )?accident/);
    assert.doesNotMatch(answer.reply, /car wreck|pencil|铅笔|undefined/);
  }
  assert.notEqual(first.reply, second.reply);
  assert.match((await next("还有呢")).reply, /暂时没有更多/);
});

test("a sequence longer than three exchanges does not cycle back to the first example", async () => {
  const next = conversation({
    word: "figure", wordId: "dict-figure",
    context: "Two men are trying to figure out what's wrong with the car.",
  });
  const seen = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const { reply } = await next(i ? "还有呢" : "再举个例子");
    if (reply.includes("暂时没有更多")) break;
    assert.match(reply, /figure out/);
    assert.ok(!seen.has(reply));
    seen.add(reply);
  }
  assert.ok(seen.size >= 4);
  assert.match((await next("还有呢")).reply, /暂时没有更多/);
});

test("an unrelated lookup does not redirect ambiguous follow-ups to the card", async () => {
  for (const query of ["tore", "用户"]) {
    for (const followUp of ["再举个例子", "再简单一点", "还有呢", "为什么"]) {
      const next = conversation(movement);
      const first = await next(query);
      assert.match(first.reply, query === "tore" ? /tear/ : /user/);
      const reply = await next(followUp);
      assert.doesNotMatch(reply.reply, /movement|社会运动|学生|took part/);
      assert.match(reply.reply, /哪个词/);
      assert.match((await next("这里的 movement 怎么理解？")).reply, /社会运动/);
    }
  }
});

test("translation takes the active bilingual pair and never borrows the first example", async () => {
  const key = "把整句话翻译成中文";
  assert.match((await ask(key, { ...movement, contextZh: "听说你儿子参加了学生运动。" })).reply, /学生运动/);
  assert.match((await ask(key, movement)).reply, /學生運動|学生运动/);
  const other = await ask(key, { ...movement, context: "There is a sudden movement in the garden." });
  assert.match(other.reply, /没有收录/);
  assert.doesNotMatch(other.reply, /學生|学生/);
  assert.match((await ask(key, {})).reply, /没有可翻译/);
});

test("hidden exercises keep the headword out of hints, translations, links and online requests", async () => {
  const hidden = { ...movement, wordHidden: true, meaning: "社会运动", contextZh: "听说你儿子参加了学生运动。" };
  const requestsBefore = localRequests.length;
  for (const exerciseMode of ["spell", "cloze", "listen", "zh-to-en"] as const) {
    const next = conversation({ ...hidden, exerciseMode });
    for (const q of ["给我一点提示", "怎么记这个词？", "再举个例子", "把整句话翻译成中文", "movement", "为什么"]) {
      const response = await next(q);
      assert.equal(response.mode, "local");
      assert.equal(response.links, undefined);
      assert.doesNotMatch(response.reply, /move|ment|Your son|社会运动|学生运动/i);
    }
  }
  assert.equal(localRequests.length, requestsBefore);
  const revealed = await ask("给我一点提示", { ...movement, exerciseMode: "spell", resolved: true });
  assert.match(revealed.reply, /took part in/);
  const unrelated = await ask("tore", { ...hidden, word: "a", wordId: "dict-a", exerciseMode: "spell" });
  assert.match(unrelated.reply, /tore → tear/);
  const lemma = await ask("tore", { ...hidden, word: "tear", wordId: "dict-tear", exerciseMode: "spell" });
  assert.doesNotMatch(JSON.stringify(lemma), /tear/i);
});

test("a configured model receives open questions, but no pre-answer hints or hidden-answer requests", async t => {
  const config = JSON.stringify({ owner: "guest", baseUrl: "https://provider.invalid/v1", model: "mock", apiKey: "mock-only" });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const localFetch = globalThis.fetch;
  const modelRequests: string[] = [];
  t.after(() => {
    globalThis.fetch = localFetch;
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: { getItem: () => null }, sessionStorage: { getItem: (key: string) => key === BYOK_STORAGE_KEY ? config : null } },
  });
  globalThis.fetch = async (input, init) => {
    if (dictPath.test(String(input))) return localFetch(input, init);
    modelRequests.push(String(init?.body));
    if (modelRequests.length > 1) throw new Error("simulated offline");
    return Response.json({ choices: [{ message: { content: "模拟在线解答" } }] });
  };

  const hint = conversation(movement);
  assert.match((await hint("给我一点提示")).reply, /student/);
  assert.equal((await hint("为什么")).mode, "local");
  const hidden = await ask("解释一下", { ...movement, wordHidden: true, exerciseMode: "cloze" });
  assert.equal(hidden.mode, "local");
  assert.equal(modelRequests.length, 0);
  const open = await ask("这句是什么语法结构？", movement);
  assert.equal(open.mode, "ai");
  assert.equal(open.reply, "模拟在线解答");
  assert.match(modelRequests[0], /student movement/);
  const fallback = await ask("再举个例子", movement);
  assert.equal(fallback.mode, "local");
  assert.match(fallback.reply, /运动/);
  assert.doesNotMatch(fallback.reply, /Your son/);
  assert.match(fallback.note ?? "", /本地/);
  assert.equal(modelRequests.length, 2);
});
