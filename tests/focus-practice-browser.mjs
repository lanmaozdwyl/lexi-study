// Run with the temporary production preview in docs/parallel/focus-practice.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932", "41941", "41945"].includes(origin.port));
assert.match(process.env.LEXI_DATA_DIR, /^\/tmp\/lexi-/);
const launch = { executablePath: process.env.LEXI_PWA_CHROME, headless: true };
const errors = [];
const shots = process.env.LEXI_PWA_SHOTS;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const options = page => page.getByRole("group", { name: "答案选项" }).getByRole("button");
const scope = (page, label) => page.getByRole("button", { name: new RegExp("^" + label + "\\s*\\d+$") });
const preview = page => page.getByRole("complementary", { name: "本轮预览" }).locator("strong");
const count = page => page.getByRole("spinbutton", { name: "自定义" });
const hear = page => button(page, "朗读单词");
const listen = page => button(page, "听发音选释义");
const start = page => button(page, "开始练习");
const fallback = page => button(page, "改用文字练习（本题及后续）");

async function device(browser, touch, fake = false) {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: touch, viewport: { width: touch ? 390 : 1280, height: 850 },
  });
  context.setDefaultTimeout(10000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    if (new URL(request.url()).origin !== origin.origin) errors.push("unexpected external request");
  });
  if (fake) await context.addInitScript(mockSpeech);
  return context.newPage();
}

async function fit(page, name, widths = [320, 390, 1280]) {
  const original = page.viewportSize();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " overflow " + width);
    const tooSmall = await page.locator("main button:visible").evaluateAll(items =>
      items.filter(item => item.getBoundingClientRect().height < 44).map(item => item.textContent));
    assert.deepEqual(tooSmall, [], name + " buttons at " + width);
    if (shots) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled", fullPage: true });
    }
  }
  await page.setViewportSize(original);
}

async function labels(page) {
  const list = await options(page).locator("b").allTextContents();
  assert.ok(list.length >= 2 && list.length <= 4);
  assert.equal(new Set(list).size, list.length);
  assert.equal(page.url(), origin.origin + "/practice");
  return list;
}

async function privateQuestion(page, word, sentence) {
  await hear(page).waitFor();
  const area = page.getByRole("region", { name: "练习题" });
  const markup = await area.innerHTML();
  assert.ok(!markup.toLowerCase().includes(word.toLowerCase()));
  assert.ok(!markup.includes(sentence));
  assert.equal(await area.locator("a, [data-result], [lang=en]").count(), 0);
  assert.equal(await button(page, "朗读例句").count(), 0);
  assert.ok((await labels(page)).every(label => /\p{Script=Han}/u.test(label)));
}

async function guest(browser) {
  const page = await device(browser, true);
  await page.goto("/collection");
  await link(page, "专项练习").tap();
  await page.waitForURL("**/practice");
  await page.getByText("当前范围还没有可练习的词。").waitFor();
  assert.ok(await start(page).isDisabled());
  await fit(page, "empty");
  await button(page, "改练全部词条").tap();
  assert.equal(await preview(page).innerText(), "8");
  await count(page).fill("0");
  assert.ok(await start(page).isDisabled());
  await count(page).fill("2");
  await button(page, "混合练习").tap();
  await fit(page, "setup");
  await start(page).tap();
  await heading(page, "看中文选英文").waitFor();
  await fit(page, "text");
  await button(page, "揭晓答案").tap();
  await heading(page, "已揭晓").waitFor();
  await button(page, "下一题").tap();
  await heading(page, "听发音选释义").waitFor();
  await fallback(page).tap();
  await options(page).first().tap();
  await button(page, "查看结果").tap();
  await heading(page, "已揭晓的词 · 1").waitFor();
  await button(page, "重练揭晓词").tap();
  await page.getByText("第 1 / 1 题").waitFor();
  await button(page, "退出本轮").tap();
  await button(page, "继续练习").tap();
  await button(page, "退出本轮").tap();
  await button(page, "确认退出").tap();
  await start(page).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2")), null);
  await page.context().close();
  console.log("Guest touch, empty, 8 unique IDs, mixed, reveal, retry and exit passed.");
}

async function nativeSpeech(browser) {
  const page = await device(browser, true);
  await page.goto("/collection");
  await button(page, "浏览全部词条").tap();
  await button(page, "收藏 allocate").tap();
  await link(page, "专项练习").tap();
  await listen(page).tap();
  assert.equal(await preview(page).innerText(), "1");
  await start(page).tap();
  await privateQuestion(page, "allocate", "The committee decided");
  const local = await page.evaluate(async () => {
    for (let i = 0; i < 15 && window.speechSynthesis; i++) {
      const voices = speechSynthesis.getVoices().filter(voice => voice.localService && /^en(-|_|$)/i.test(voice.lang));
      if (voices.length) return voices.map(voice => voice.lang);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    return [];
  });
  if (local.length) {
    await page.getByText(/本机 · /).waitFor();
    assert.ok(await button(page, "重播").isDisabled());
    for (const [label, pattern] of [["美式", /^en[-_]US/i], ["英式", /^en[-_]GB/i]]) {
      if (!local.some(lang => pattern.test(lang))) continue;
      await button(page, label).tap();
      await hear(page).press("Enter");
      await page.getByText("单词朗读完成").waitFor();
      console.log("Native completion", label, await page.getByText(/本机 · /).innerText());
    }
    await page.getByRole("combobox", { name: "语速" }).selectOption("0.6");
    if (await button(page, "重播").isDisabled()) await hear(page).tap();
    await button(page, "重播").tap();
    await button(page, "停止").tap();
    await page.getByText("已停止朗读").waitFor();
  } else {
    assert.ok(await hear(page).isDisabled());
    console.log("No native English voice available. No native playback verified.");
  }
  await fit(page, "listening");
  await options(page).filter({ hasText: "分配；分派" }).tap();
  await heading(page, "答对了").waitFor();
  await button(page, "查看结果").tap();
  await link(page, "单词详情").tap();
  await page.waitForURL("**/words/allocate");
  await heading(page, "allocate").waitFor();
  await page.context().close();
  console.log("One favorite, hidden spelling and context, listening answer and detail passed.");
}

async function noSpeech() {
  const browser = await chromium.launch({ ...launch, args: ["--disable-speech-api"] });
  try {
    const page = await device(browser, true);
    await page.goto("/practice");
    assert.equal(await page.evaluate(() => typeof speechSynthesis), "undefined");
    await scope(page, "全部词条").tap();
    await count(page).fill("2");
    await listen(page).tap();
    await start(page).tap();
    await page.getByText(/浏览器不支持语音朗读/).waitFor();
    assert.ok(await hear(page).isDisabled());
    await fit(page, "no-voice", [320]);
    await fallback(page).tap();
    for (const action of ["下一题", "查看结果"]) {
      await heading(page, "看中文选英文").waitFor();
      await options(page).first().tap();
      await button(page, action).tap();
    }
    await heading(page, "本轮结果").waitFor();
    console.log("Chrome with speech API disabled: two text questions completed.");
  } finally { await browser.close(); }
}
// In this context only, hold speech open until the control stops it. The
// account, sync API, book import, storage events and navigation stay real.
function mockSpeech() {
  const engine = new EventTarget();
  const voices = [
    { lang: "en-US", name: "Online", voiceURI: "online", localService: false, default: true },
    { lang: "en-GB", name: "Local", voiceURI: "local", localService: true },
  ];
  engine.getVoices = () => voices;
  engine.spoken = [];
  engine.current = null;
  engine.speak = utterance => {
    engine.current = utterance.text;
    engine.spoken.push([utterance.text, utterance.voice.voiceURI]);
    utterance.onstart();
  };
  engine.cancel = () => { engine.current = null; };
  Object.defineProperty(window, "speechSynthesis", { value: engine });
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
    constructor(text) { this.text = text; }
  } });
}

const playing = page => page.evaluate(() => speechSynthesis.current);
const history = page => page.evaluate(() => speechSynthesis.spoken);
const book = page => page.getByRole("combobox", { name: "词书", exact: true });
const pending = page => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("lexi-pending-v1:")).length);
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const credentials = () => ({ username: "fp_" + randomUUID().slice(0, 8), password: randomUUID() });
const headers = { Origin: origin.origin };
const longWord = "abcdefghij".repeat(8);
const longMeaning = "长词测试";
const customName = "专项独立词书";
const sentence = "Try saying " + longWord + " aloud.";
const duplicate = "划拨经费";

async function read(page) {
  const response = await page.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function auth(page, user, signup = true) {
  await page.goto("/account");
  await button(page, signup ? "创建账号" : "已有账号").click();
  if (signup) {
    await page.getByLabel("学习昵称").fill("专项练习测试");
    await page.getByRole("checkbox").uncheck();
  }
  await page.getByLabel("用户名", { exact: true }).fill(user.username);
  await page.getByLabel("密码", { exact: true }).fill(user.password);
  await button(page, signup ? "创建账号并开始同步" : "登录并同步").click();
  await button(page, "退出登录").waitFor();
  await synced(page);
}

async function setupAccount(page) {
  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    [longWord, longMeaning, sentence, "甲", "乙", "丙"].join(","),
    ["allocate", duplicate, "We allocate funds in June.", "甲", "乙", "丙"].join(","),
  ].join("\n");
  await page.goto("/wordbooks/import");
  await synced(page);
  await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "focus-practice.csv", mimeType: "text/csv", buffer: Buffer.from(csv),
  });
  await page.getByText(/2 个词全部通过格式校验/).waitFor();
  await page.getByLabel("词书名称").fill(customName);
  await page.getByLabel("内容来源").fill("原创测试");
  await page.getByRole("checkbox").check();
  await button(page, "生成词书并设为当前").click();
  await link(page, "查看词书").waitFor();
  await synced(page);
  const { account, progress } = await read(page);
  const [custom] = progress.customBooks;
  assert.equal(custom.words[0].word, longWord);
  // Prepare non-empty formal history BEFORE practice to catch changes to
  // review scheduling, the daily plan, spelling or the mistake book.
  const operations = [
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "study-plan", plan: { newLimit: 2, reviewLimit: 3, order: "review-first", strategy: "due" }, dailyGoal: 4 },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false },
    ...["allocate", ...custom.wordIds].map(wordId => ({ type: "word-collection", wordId, field: "favorite", value: true })),
    { type: "word-collection", wordId: "allocate", field: "familiarity", value: "unsure" },
    { type: "word-collection", wordId: custom.wordIds[0], field: "familiarity", value: "unknown" },
  ].map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
  const response = await page.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(response.status(), 200);
  const before = await read(page);
  assert.equal(before.progress.words.allocate.mistaken, true);
  assert.equal(before.progress.spelling.words.allocate.first.correct, 1);
  assert.equal(before.progress.dailyGoal, 4);
  assert.equal(await pending(page), 0);
  return before;
}

async function accountPractice(page, before) {
  const [custom] = before.progress.customBooks;
  const byMeaning = new Map([["分配；分派", "allocate"], [duplicate, "allocate"], [longMeaning, longWord]]);
  await page.goto("/practice");
  await synced(page);
  assert.equal(await preview(page).innerText(), "3");
  await book(page).selectOption("cet6");
  assert.ok(await start(page).isDisabled());
  await book(page).selectOption("cet4");
  assert.equal(await preview(page).innerText(), "1");
  await book(page).selectOption(custom.id);
  assert.equal(await preview(page).innerText(), "2");
  await scope(page, "模糊").click();
  assert.equal(await preview(page).innerText(), "0");
  await scope(page, "不认识").click();
  assert.equal(await preview(page).innerText(), "1");
  await start(page).press("Enter");
  await page.getByText(longMeaning, { exact: true }).waitFor();
  await fit(page, "long-word");
  const correct = (await labels(page)).indexOf(longWord);
  assert.ok(correct >= 0);
  const search = page.getByRole("searchbox", { name: "搜索我的词汇" });
  await search.fill("1");
  await search.press(String(correct + 1));
  assert.ok(await options(page).first().isEnabled());
  await search.press("Escape");
  await search.blur();
  await page.keyboard.press(String(correct + 1));
  await heading(page, "答对了").waitFor();
  await page.keyboard.press("1");
  assert.ok(await options(page).first().isDisabled());
  await fit(page, "long-answer");
  await page.keyboard.press("Enter");
  await heading(page, "本轮结果").waitFor();
  await heading(page, longWord).waitFor();
  assert.equal(await link(page, "单词详情").getAttribute("href"), "/words/" + custom.wordIds[0] + "?from=" + custom.id);
  await fit(page, "long-results");
  await button(page, "重新选词").click();
  await book(page).selectOption("");
  await scope(page, "待巩固").click();
  assert.equal(await preview(page).innerText(), "1");
  await start(page).click();
  await page.getByText("分配；分派", { exact: true }).waitFor();
  await options(page).filter({ hasText: "allocate" }).click();
  await button(page, "查看结果").click();
  await button(page, "重新选词").click();
  assert.deepEqual(await read(page), before);
  console.log("Keyboard, search focus, 80-letter word, filters and unchanged formal mistake passed.");

  await scope(page, "已收藏").click();
  await button(page, "混合练习").click();
  await start(page).click();
  const seen = [];
  const prompt = page.getByRole("region", { name: "练习题" }).locator("p").first();
  const first = await prompt.innerText();
  const firstWord = byMeaning.get(first);
  assert.ok(firstWord);
  seen.push(first);
  const wrong = (await labels(page)).findIndex(label => label !== firstWord);
  await options(page).nth(wrong).dblclick();
  await heading(page, "答错了").waitFor();
  await button(page, "下一题").click();
  await hear(page).waitFor();
  assert.deepEqual(await history(page), []);
  await hear(page).click();
  const [[spoken, voice]] = await history(page);
  assert.equal(voice, "local");
  const choices = await labels(page);
  const matches = choices.filter(label => byMeaning.get(label) === spoken);
  assert.equal(matches.length, 1);
  seen.push(matches[0]);
  await page.keyboard.press(String(choices.indexOf(matches[0]) + 1));
  await heading(page, "答对了").waitFor();
  assert.equal(await playing(page), null);
  await page.keyboard.press("Enter");
  await heading(page, "看中文选英文").waitFor();
  seen.push(await prompt.innerText());
  assert.deepEqual(seen.sort(), [...byMeaning.keys()].sort());
  await button(page, "揭晓答案").click();
  await button(page, "查看结果").click();
  for (const title of ["本轮错词", "已揭晓的词", "已答对的词"]) await heading(page, title + " · 1").waitFor();
  await fit(page, "summary");
  await button(page, "重练错词").click();
  await page.getByText("第 1 / 1 题").waitFor();
  assert.equal(await prompt.innerText(), first);
  await options(page).filter({ hasText: firstWord }).click();
  await heading(page, "答对了").waitFor();
  await button(page, "查看结果").click();
  await heading(page, "第 1 次重练结果").waitFor();
  assert.equal(await button(page, "重练错词").count(), 0);
  assert.equal(await pending(page), 0);
  assert.deepEqual(await read(page), before);
  console.log("Cross-book mixed answers, both senses, duplicate click and only-wrong retry: identical /api/progress, revision", before.revision);

  const target = first === longMeaning ? custom.wordIds[0] : first === duplicate ? custom.wordIds[1] : "allocate";
  await button(page, "取消收藏 " + firstWord).click();
  await button(page, "认识").click();
  await synced(page);
  const marked = await read(page);
  assert.equal(marked.progress.wordCollection[target].favorite.value, false);
  assert.equal(marked.progress.wordCollection[target].familiarity.value, "known");
  assert.deepEqual(marked.progress, { ...before.progress, wordCollection: marked.progress.wordCollection });
  assert.equal(marked.revision, before.revision + 2);
  assert.equal(await pending(page), 0);
  await link(page, "单词详情").click();
  await page.waitForURL("**/words/" + target);
  await link(page, "听音默写").waitFor();
  await heading(page, firstWord).waitFor();
  assert.equal(new URL(page.url()).pathname, "/words/" + target);
  console.log("Only explicit favorite and familiarity changed revision +2. Detail points to the right word ID.");
}
async function exerciseAudio(page, custom) {
  await book(page).selectOption(custom.id);
  await scope(page, "全部词条").click();
  await listen(page).click();
  await start(page).click();
  await hear(page).click();
  const word = await playing(page);
  assert.ok([longWord, "allocate"].includes(word));
  await privateQuestion(page, word, word === longWord ? sentence : "We allocate funds");
  assert.deepEqual((await history(page)).at(-1), [word, "local"]);
}

async function cleared(page) {
  assert.equal(await playing(page), null);
  assert.equal(await options(page).count(), 0);
  assert.doesNotMatch(await page.getByRole("main").innerText(), /专项独立词书|划拨经费|长词测试|abcdefghij|本轮结果/);
  assert.equal(await pending(page), 0);
}

async function isolation(page, primary, custom) {
  await page.goto("/practice");
  await synced(page);
  const before = await read(page);
  await exerciseAudio(page, custom);
  await button(page, "退出本轮").click();
  assert.equal(await playing(page), null);
  await button(page, "继续练习").click();
  await hear(page).click();
  await page.getByRole("navigation", { name: "主导航" }).getByRole("link", { name: /生词本/ }).click();
  await page.waitForURL("**/collection");
  assert.equal(await playing(page), null);
  await page.goBack();
  await start(page).waitFor();
  assert.equal(await options(page).count(), 0);
  assert.deepEqual(await read(page), before);
  console.log("Simulated playback stopped on exit and navigation. Back did not restore the old question.");

  const other = await page.context().newPage();
  await other.goto("/wordbooks/" + custom.id);
  await synced(other);
  await exerciseAudio(page, custom);
  await button(other, "归档词书").click();
  await button(other, "恢复词书").waitFor();
  await page.getByText(/本轮已结束。请重新选词/).waitFor();
  await page.getByText(/自定义词书已全部归档/).waitFor();
  await synced(other);
  await cleared(page);
  assert.equal(await preview(page).innerText(), "8");
  assert.equal(await book(page).locator("option", { hasText: customName }).count(), 0);
  await button(other, "恢复词书").click();
  await synced(other);
  await book(page).locator("option", { hasText: customName }).waitFor({ state: "attached" });
  assert.equal(await options(page).count(), 0);
  await book(page).selectOption(custom.id);
  await button(page, "看中文选英文").click();
  await count(page).fill("1");
  await start(page).click();
  await button(page, "揭晓答案").click();
  await button(page, "查看结果").click();
  await heading(page, "本轮结果").waitFor();
  await button(other, "归档词书").click();
  await start(page).waitFor();
  await synced(other);
  await cleared(page);
  await button(other, "恢复词书").click();
  await synced(other);
  await book(page).locator("option", { hasText: customName }).waitFor({ state: "attached" });
  const restored = await read(page);
  assert.deepEqual(restored.progress.words, before.progress.words);
  assert.deepEqual(restored.progress.wordCollection, before.progress.wordCollection);
  assert.equal(restored.revision, before.revision + 4);
  console.log("Two cross-tab archive/restore cycles cleared both listening and results. Only 4 book operations.");

  await other.close();
  await exerciseAudio(page, custom);
  // Revoke this test session at the server without a client logout, then
  // cause the real account refresh to detect expiry.
  const revoke = await page.request.delete("/api/account", { headers, data: {} });
  assert.equal(revoke.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await heading(page, "请重新确认账号").waitFor();
  await cleared(page);
  assert.equal((await page.request.get("/api/progress")).status(), 401);
  await auth(page, primary, false);
  assert.deepEqual(await read(page), restored);
  await page.goto("/practice");
  await synced(page);
  await start(page).waitFor();
  assert.equal(await options(page).count(), 0);
  console.log("Server-revoked session detected, exercise cleared, original account reauthenticated unchanged.");

  const control = await page.context().newPage();
  await control.goto("/account");
  await synced(control);
  await exerciseAudio(page, custom);
  await button(control, "退出登录").click();
  await button(control, "创建账号").waitFor();
  await page.getByText("本机体验", { exact: true }).waitFor();
  await cleared(page);
  await auth(control, credentials());
  await synced(page);
  await page.getByText("当前范围还没有可练习的词。").waitFor();
  await cleared(page);
  const second = await read(page);
  assert.notEqual(second.account.id, before.account.id);
  assert.equal(second.progress.customBooks?.length ?? 0, 0);
  assert.deepEqual(second.progress.words, {});
  await scope(page, "全部词条").click();
  assert.equal(await preview(page).innerText(), "8");
  await start(page).click();
  await button(page, "揭晓答案").click();
  assert.doesNotMatch(await page.getByRole("main").innerText(), /专项独立词书|划拨经费|长词测试|abcdefghij/);
  assert.deepEqual(await read(page), second);
  await page.reload();
  await synced(page);
  await cleared(page);
  console.log("Cross-tab logout, guest boundary, new account, refresh, no old private content or pending operations.");
}

const browser = await chromium.launch(launch);
try {
  console.log("Chrome", browser.version());
  await guest(browser);
  await nativeSpeech(browser);
  await noSpeech();
  const page = await device(browser, false, true);
  const primary = credentials();
  await auth(page, primary);
  const before = await setupAccount(page);
  await accountPractice(page, before);
  await isolation(page, primary, before.progress.customBooks[0]);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
