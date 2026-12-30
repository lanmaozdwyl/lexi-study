// Observe text sent by the UI, separately from listening to a real local voice.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
try {
  const page = await browser.newPage({ baseURL: origin.origin, serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin
    ? route.continue() : route.abort());
  page.setDefaultTimeout(9000);
  await page.addInitScript(() => {
    const voice = { name: "Daniel", lang: "en-GB", default: true, localService: true, voiceURI: "local-uk" };
    window.readings = [];
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [voice],
      speak(item) {
        window.readings.push(item.text);
        item.onstart?.();
        queueMicrotask(() => item.onend?.());
      },
      cancel() {}, addEventListener() {}, removeEventListener() {},
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
      constructor(text) { this.text = text; }
    } });
    localStorage.setItem("lexi-auto-speak-v1", "1");
  });

  const button = name => page.getByRole("button", { name, exact: true });
  const heading = name => page.getByRole("heading", { name, exact: true }).first().waitFor();
  async function listen(action, expected) {
    await page.evaluate(() => { window.readings = []; });
    await action();
    await page.waitForFunction(() => window.readings.length);
    assert.equal(await page.evaluate(() => window.readings.at(-1)), expected, page.url());
  }

  for (const [word, first, index, ipa, second] of [
    ["bowed", "boughed", 2, "/bəʊd/", "bode"],
    ["sow", "sew", 2, "/saʊ/", "sow"],
    ["read", "red", 2, "/riːd/", "reed"],
    ["wound", "wound", 3, "/waʊnd/", "wownd"],
    ["used", "used", 2, "/juːst/", "yewst"],
    ["does", "does", 4, "/dəʊz/", "doze"],
    ["reading", "reeding", 4, "/ˈredɪŋ/", "Redding"],
    ["led", "led", 3, "/ˌeliːˈdiː/", "L E D"],
    ["record", "reckord", 2, "/rɪˈkɔːd/", "record"],
    ["construct", "construct", 2, "/ˈkɒnstrʌkt/", "konstruct"],
    ["compact", "compackt", 3, "/ˈkɒmpækt/", "kompact"],
    ["delegate", "delegate", 2, "/ˈdelɪɡeɪt/", "delegait"],
    ["convict", "convict", 4, "/ˈkɒnvɪkt/", "konvict"],
    ["resume", "resumé", 3, "/rɪˈzjuːm/", "resume"],
    ["buffet", "buffet", 3, "/ˈbʌfɪt/", "Buffett"],
    ["impact", "impact", 4, "/ɪmˈpækt/", "impacked"],
    ["allied", "allied", 2, "/əˈlaɪd/", "uh-lied"],
    ["legitimate", "legitimate", 3, "/lɪˈdʒɪtɪmeɪt/", "legitimait"],
    ["excess", "exsess", 4, "/ˈekses/", "excess"],
    ["ferment", "fur-ment", 2, "/fəˈment/", "ferment"],
    ["converse", "converse", 3, "/ˈkɒnvɜːs/", "konverse"],
    ["learned", "learned", 2, "/ˈlɜːnɪd/", "learnèd"],
    ["articulate", "articulut", 3, "/ɑːˈtɪkjəleɪt/", "articulate"],
  ]) {
    await page.goto("/words/dict-" + word);
    await heading(word);
    const play = () => button("朗读单词").click();
    await listen(play, first);
    if (word === "articulate") {
      await listen(() => button("朗读例句").click(), "Sometimes he has difficulty being articulate about his views.");
    }
    await button("第 " + index + " 条例句").click();
    await page.getByText(ipa, { exact: true }).first().waitFor();
    await listen(play, second);
    if (word === "learned") {
      await listen(() => button("朗读例句").click(), "She was a learned historian who could read several ancient languages.");
      await button("第 4 条例句").click();
      await page.getByText("/lɜːnd/", { exact: true }).first().waitFor();
      await listen(play, "learned");
    }
    if (word === "led") await listen(() => button("朗读例句").click(), "We replaced the old bulb with an LED bulb.");
    if (word === "delegate") await listen(() => button("朗读例句").click(), "Micromanagers often find it very hard to delegate work to others.");
    if (word === "allied") await listen(() => button("朗读例句").click(), "The two small states allied themselves with a larger neighbour.");
    await button("第 1 条例句").click();
    await listen(play, first);
  }

  // A lookup reads the displayed headword. The inflected spelling is a
  // separate label and must not override a direct or ambiguous headword.
  const search = page.getByRole("searchbox", { name: "搜索词汇" });
  const desktop = page.viewportSize();
  for (const course of [true, false]) {
    await page.setViewportSize(course ? { width: 320, height: 640 } : desktop);
    await page.goto(course ? "/study/dict-patch?track=ai" : "/words/dict-rewind");
    if (!course) {
      await heading("rewind");
      for (const form of ["过去式：rewound", "过去分词：rewound"]) {
        await page.getByText(form, { exact: true }).waitFor();
      }
      await listen(() => button("朗读单词").click(), "rewind");
    }
    const input = course ? page.getByRole("textbox", { name: "查词或翻译" }) : search;
    const row = course
      ? page.getByRole("region", { name: "快捷查词结果" }).getByRole("button").first()
      : page.getByRole("option").first();
    for (const [query, word, ipa, meaning, spoken, label] of [
      ["rewound", "rewind", "/ˌriːˈwaɪnd/", "倒带，倒回", "rewind", "过去式 / 过去分词"],
      ["rewind", "rewind", "/ˌriːˈwaɪnd/", "快退", "rewind"],
      ["tore", "tear", "/teə(r)/", "撕裂", "tare", "过去式"],
      ["tears", "tear", "/teə(r)/ 或 /tɪə(r)/", "眼泪", "tear", "复数 / 第三人称单数"],
      ["sown", "sow", "/səʊ/", "播种", "sew", "过去分词"],
      ["sows", "sow", "/səʊ/ 或 /saʊ/", "母猪", "sow", "复数 / 第三人称单数"],
      ["wound", "wound", "/wuːnd/ 或 /waʊnd/", "伤口", "wound"],
      ["learnt", "learn", "/lɜːn/", "学习", "learn", "过去式 / 过去分词"],
      ["learned", "learned", "/lɜːnd/ 或 /ˈlɜːnɪd/", "博学", "learned"],
      ["rowed", "row", "/rəʊ/ 或 /raʊ/", "争吵", "row", "过去式 / 过去分词"],
      ["LED", "LED", "/ˌeliːˈdiː/", "发光二极管", "L E D"],
      ["Reading", "Reading", "/ˈredɪŋ/", "雷丁", "Redding"],
    ]) {
      await input.fill(query);
      await row.waitFor();
      const text = await row.innerText();
      assert.ok(text.includes(ipa) && text.includes(meaning), query + " · " + text);
      if (label) assert.ok(text.includes(`${query} → ${word}（${label}）`), text);
      else assert.doesNotMatch(text, /→/);
      if (query === "tore") assert.doesNotMatch(text, /眼泪|tɪə/);
      const play = course ? row : row.getByRole("button", { name: "朗读 " + word, exact: true });
      assert.equal(await play.getAttribute("title"), "朗读 " + word);
      await listen(() => play.click(), spoken);
    }
    console.log("PASS", course ? "320px course" : "global search", "headwords, form labels, IPA and playback text");
    // The course persists the selected track across navigations.
    if (course) {
      await input.press("Escape");
      await button("普通模式").click();
      await page.locator(".question-card:visible").waitFor();
    }
  }
  await search.fill("LED");
  const led = page.getByRole("option").filter({ hasText: "发光二极管" }).first();
  await led.waitFor();
  assert.equal(await led.getByRole("link", { name: "练习 LED" }).getAttribute("href"), "/study/dict-led?form=LED");
  await listen(() => led.getByRole("button", { name: "朗读 LED" }).click(), "L E D");
  await search.press("Enter");
  await page.waitForURL("**/words/dict-led?form=LED");
  await heading("LED");
  await listen(() => button("朗读单词").click(), "L E D");
  await page.getByRole("link", { name: "单词练习", exact: true }).click();
  await page.waitForURL("**/study/dict-led?form=LED");
  const card = page.locator(".question-card:visible");
  await card.getByRole("heading", { name: "LED", exact: true }).waitFor();
  assert.match(await card.innerText(), /an LED bulb/);
  await listen(() => button("朗读 LED").click(), "L E D");
  await card.locator(".answer-option").filter({ hasText: "发光二极管" }).click();
  await card.locator(".feedback-good").waitFor();
  await page.goto("/study/dict-led");
  await card.getByRole("heading", { name: "led", exact: true }).waitFor();
  assert.match(await card.innerText(), /The guide led us/);

  // The first example has the past participle. Pick the infinitive and
  // carry that reading through a book-based listening exercise.
  await page.goto("/words/dict-read?from=official-zk");
  await button("第 2 条例句").click();
  await page.getByRole("link", { name: "听音默写", exact: true }).click();
  await heading("听音默写");
  assert.equal(new URL(page.url()).searchParams.get("example"), "2");
  assert.doesNotMatch(page.url(), /read|reed/);
  await listen(() => button("朗读单词").click(), "reed");
  await page.getByRole("textbox", { name: "听写拼写" }).fill("read");
  await button("核对拼写").click();
  await page.getByText("拼写正确", { exact: true }).waitFor();
  await page.getByText("阅读，读", { exact: true }).waitFor();
  await button("返回单词详情").click();
  await page.getByText("/riːd/", { exact: true }).first().waitFor();
  await page.getByRole("link", { name: "单词练习", exact: true }).click();
  await card.getByRole("heading", { name: "read", exact: true }).waitFor();
  assert.match(await card.innerText(), /difficult to read/);
  await listen(() => button("朗读 read").click(), "reed");

  // The voice-only spelling must never become the answer or leak into
  // dictation. Keep the chosen verb reading on the return trip.
  await page.goto("/words/dict-delegate?from=official-cet6");
  await button("第 2 条例句").click();
  await page.getByRole("link", { name: "听音默写", exact: true }).click();
  await heading("听音默写");
  assert.equal(new URL(page.url()).searchParams.get("example"), "2");
  assert.doesNotMatch(page.url(), /delegate|delegait/);
  await listen(() => button("朗读单词").click(), "delegait");
  await page.getByRole("textbox", { name: "听写拼写" }).fill("delegate");
  await button("核对拼写").click();
  await page.getByText("拼写正确", { exact: true }).waitFor();
  await page.getByText("委派，交办", { exact: true }).waitFor();
  await button("返回单词详情").click();
  await page.getByText("/ˈdelɪɡeɪt/", { exact: true }).first().waitFor();
  await page.getByRole("link", { name: "单词练习", exact: true }).click();
  await card.getByRole("heading", { name: "delegate", exact: true }).waitFor();
  assert.match(await card.innerText(), /delegate work to others/);
  await listen(() => button("朗读 delegate").click(), "delegait");

  await page.goto("/study/dict-read");
  await card.getByRole("heading", { name: "read", exact: true }).waitFor();
  await page.waitForFunction(() => window.readings.length);
  assert.equal(await page.evaluate(() => window.readings.at(-1)), "red");
  await listen(() => page.keyboard.press("r"), "red");
  await card.locator(".answer-option").filter({ hasText: "读过" }).click();
  await card.locator(".feedback-good").waitFor();
  await page.locator("summary").filter({ hasText: "词义与用法" }).click();
  await page.getByRole("button", { name: /换一条例句/ }).click();
  await listen(() => button("朗读 read").click(), "reed");
  await listen(() => page.keyboard.press("r"), "reed");

  // A cached book must not silently replace a missing second example with
  // the first pronunciation. The same link should work again after retry.
  for (const path of ["/words/dict-read?from=official-zk&example=2", "/study/dict-read?example=2"]) {
    const shard = "**/dict/entries/*.json";
    await page.route(shard, route => route.abort());
    await page.goto(path);
    await button("重试加载").waitFor();
    assert.deepEqual(await page.evaluate(() => window.readings), []);
    await page.unroute(shard);
    await button("重试加载").click();
    await heading("read");
    await listen(() => button(path.startsWith("/words/") ? "朗读单词" : "朗读 read").click(), "reed");
  }
  await page.evaluate(() => {
    localStorage.setItem("lexi-study-exercise-mode-v1", "spell");
    localStorage.removeItem("lexi-auto-speak-v1");
  });
  for (const [slug, target] of [
    ["going", "going"], ["rowing?example=2", "rowing"], ["rowing?example=4", "rowing"],
    ["delegate?example=2", "delegate"], ["compact?example=3", "compact"], ["convict?example=4", "convict"],
    ["articulate?example=1", "articulate"], ["articulate?example=3", "articulate"],
  ]) {
    await page.goto("/study/dict-" + slug);
    const field = card.getByRole("textbox", { name: "输入目标英文单词" });
    await field.waitFor();
    assert.ok(!(await card.innerText()).toLowerCase().includes(target));
    await field.fill(target);
    await field.press("Enter");
    await card.locator(".feedback-good").waitFor();
  }
  // Android can report no voices until after the learner's first tap.
  await page.goto("/study/dict-record?track=ai");
  await page.getByText("/ˈrekɔːd/", { exact: true }).first().waitFor();
  await page.evaluate(() => {
    const speech = window.speechSynthesis;
    const loaded = speech.getVoices;
    const events = new EventTarget();
    const listeners = new Set();
    window.readings = [];
    speech.getVoices = () => [];
    speech.addEventListener = (type, cb) => { listeners.add(cb); events.addEventListener(type, cb); };
    speech.removeEventListener = (type, cb) => { listeners.delete(cb); events.removeEventListener(type, cb); };
    window.voiceCount = () => listeners.size;
    window.publishVoices = () => {
      speech.getVoices = loaded;
      events.dispatchEvent(new Event("voiceschanged"));
    };
  });
  await button("朗读 record").click();
  assert.equal(await page.evaluate(() => window.voiceCount()), 1);
  assert.deepEqual(await page.evaluate(() => window.readings), []);
  await page.evaluate(() => { window.publishVoices(); window.publishVoices(); });
  assert.deepEqual(await page.evaluate(() => window.readings), ["reckord"]);
  assert.equal(await page.evaluate(() => window.voiceCount()), 0);
  console.log("PASS delayed local voice, exact course IPA, no duplicate playback or waiting listener");
  assert.deepEqual(errors, []);
  console.log("PASS local word playback, example choice, dictation, voice shortcuts, LED lookup, retry and hidden spelling");
} finally {
  await browser.close();
}
