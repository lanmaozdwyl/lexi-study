// Run against a throwaway local production preview. No real accounts or saved decks.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];

async function openRound(width, height, dailyGoal) {
  const page = await browser.newPage({
    baseURL: origin.origin, viewport: { width, height }, hasTouch: true, isMobile: width <= 820,
    serviceWorkers: "block", reducedMotion: width === 390 ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  if (dailyGoal) {
    await page.addInitScript(goal => {
      localStorage.setItem("lexi-study-progress-v2", JSON.stringify({
        version: 2, activeWordbook: "official-cet4", words: {}, activity: {}, dailyGoal: goal,
      }));
    }, dailyGoal);
  }
  await page.goto("/study");
  await page.getByRole("heading", { name: "movement", exact: true }).waitFor();
  await page.locator(".answer-option").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function checkTarget(control) {
  const visible = await control.evaluate(node => {
    const { left, top, width, height } = node.getBoundingClientRect();
    return height >= 44 && width >= 44 && node.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });
  assert.ok(visible, "full-sized unobstructed target " + control);
}

async function checkLookup(page) {
  await page.locator(".sentence-box").getByRole("button", { name: "student", exact: true }).tap();
  const lookup = page.getByRole("region", { name: "句内查词结果" });
  await lookup.waitFor();
  await lookup.evaluate(panel => Promise.allSettled(panel.getAnimations().map(animation => animation.finished)));
  await checkTarget(lookup.getByRole("button", { name: "关闭查词浮层" }));
  await checkTarget(lookup.getByRole("link", { name: "完整释义" }));
  const ratios = await lookup.evaluate(panel => {
    // The headword, pronunciation and full-entry link share the card's opaque background.
    const luminance = rgb => {
      const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return r * 0.2126 + g * 0.7152 + b * 0.0722;
    };
    const background = luminance(getComputedStyle(panel).backgroundColor);
    return ["strong", "strong + span", "a"].map(selector => {
      const text = luminance(getComputedStyle(panel.querySelector(selector)).color);
      return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    });
  });
  assert.ok(ratios.every(ratio => ratio >= 4.5), "lookup contrast " + ratios.join(", "));
  console.log("lookup contrast", await page.evaluate(() => document.documentElement.dataset.theme ?? "system"), ratios.map(n => n.toFixed(2)));
  await page.keyboard.press("Escape");
  await lookup.waitFor({ state: "hidden" });
}

async function checkLongCorrection(page, word, meaning) {
  await page.setViewportSize({ width: 320, height: 660 });
  await page.goto("/study/dict-" + word);
  const options = page.locator(".answer-list");
  await options.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const before = await options.boundingBox();
  await options.getByRole("button").filter({ hasNotText: meaning }).first().tap();
  const review = page.locator(".feedback-review");
  await review.waitFor();
  const correct = options.locator(".answer-correct .answer-text");
  const definition = await correct.innerText();
  assert.match(definition, meaning);
  const headword = review.getByText(word, { exact: true });
  assert.ok(await headword.evaluate(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))),
    "the correction split " + word);
  assert.ok((await review.innerText()).includes(definition));
  assert.match(await review.innerText(), /10 分钟后再复习/);
  assert.deepEqual(await options.boundingBox(), before, "long correction moved the answer list");
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await checkTarget(page.getByRole("button", { name: "查看本轮结果" }));
}

async function checkLongSpelling(page, word, expectedHints, height) {
  await page.setViewportSize({ width: 320, height });
  await page.evaluate(() => localStorage.setItem("lexi-study-exercise-mode-v1", "spell"));
  await page.goto("/study/dict-" + word);
  const input = page.getByRole("textbox", { name: "输入目标英文单词" });
  await input.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const mask = page.locator(".question-card [lang=en][aria-live=polite]");
  assert.equal(await input.getAttribute("aria-describedby"), await mask.getAttribute("id"));
  assert.ok(!(await page.locator(".word-display h1").innerText()).includes(word));
  const lines = () => mask.evaluate(el => {
    const letter = el.querySelector("[data-revealed]");
    return new Set(Array.from(letter.parentElement.children, slot => slot.offsetTop)).size;
  });
  assert.equal(await lines(), 1);
  assert.ok(!(await mask.textContent()).includes(word));
  const typed = word.slice(0, 4);
  await input.fill(typed);
  const count = word.replaceAll("-", "").length;
  assert.ok((await page.locator(".question-card form").innerText()).includes("4 / " + count));
  await page.getByRole("button", { name: "提示一个字母" }).tap();
  assert.deepEqual(await mask.locator("[data-revealed]").allTextContents(), expectedHints);
  assert.equal(await lines(), 1);
  assert.equal(await input.inputValue(), typed);
  await checkTarget(page.getByRole("button", { name: "检查拼写" }));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function checkReveal(page, width, height) {
  await page.setViewportSize({ width, height });
  for (const mode of ["cloze", "listen", "zh-to-en"]) {
    await page.evaluate(value => localStorage.setItem("lexi-study-exercise-mode-v1", value), mode);
    await page.goto("/study/dict-international");
    const choices = page.locator(".answer-option");
    await choices.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const positions = () => choices.evaluateAll(buttons => buttons.map(button => {
      const box = button.getBoundingClientRect();
      return [Math.round(box.left), Math.round(box.top)];
    }));
    const before = await positions();
    assert.equal(before.length, 4);
    assert.doesNotMatch(await page.locator(".word-display h1").innerText(), /international/i);
    if (mode !== "cloze") assert.equal(await page.locator(".sentence-box").count(), 0);
    if (mode === "listen") {
      const play = page.getByRole("button", { name: "朗读当前单词", exact: true });
      const description = await play.evaluate(button => document.getElementById(button.getAttribute("aria-describedby"))?.textContent);
      assert.equal(description, "形容词");
    }
    await page.getByRole("button", { name: "不认识", exact: true }).tap();
    await page.locator(".feedback-review").waitFor();
    assert.equal(await page.locator(".answer-correct").count(), 1);
    assert.equal(await page.locator(".answer-wrong").count(), 0, "unrated choices must not be marked wrong");
    assert.match(await page.locator(".sentence-box").innerText(), /international/i);
    assert.deepEqual(await positions(), before, mode + " answer positions at " + width);
    await checkTarget(page.getByRole("button", { name: "查看本轮结果" }));
  }
}

async function checkLandscape(page, width, height) {
  await page.setViewportSize({ width, height });
  for (const mode of ["cloze", "listen", "zh-to-en", "flash"]) {
    await page.evaluate(value => localStorage.setItem("lexi-study-exercise-mode-v1", value), mode);
    await page.goto("/study/dict-international");
    const targets = page.locator(mode === "flash" ? ".flash-actions button" : ".answer-option");
    await targets.nth(3).waitFor();
    if (mode === "flash") {
      assert.equal(await page.getByRole("button", { name: "认识 (3)", exact: true }).count(), 1);
    }
    await page.evaluate(() => document.fonts.ready);
    const buttons = await targets.evaluateAll(nodes => nodes.map(node => {
      const b = node.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      const bottom = document.querySelector(".mobile-nav").getBoundingClientRect().top || innerHeight;
      return { x, y, visible: b.top >= 0 && b.bottom <= bottom && b.height >= 44
        && node.contains(document.elementFromPoint(x, y)) };
    }));
    assert.equal(buttons.length, 4);
    assert.ok(buttons.every(b => b.visible), mode + " choices under the navigation at " + width);
    const { x, y } = buttons[3];
    await page.touchscreen.tap(x, y);
    await page.locator(".feedback-box").waitFor();
    await checkTarget(page.getByRole("button", { name: "查看本轮结果" }));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
}

async function checkTools(page) {
  const trigger = page.getByRole("button", { name: /更多工具/ });
  const dialog = page.getByRole("dialog", { name: "更多工具", exact: true });
  const search = dialog.getByRole("searchbox");
  const read = () => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  const before = await read();
  const { x, y } = await page.locator(".answer-option").first().boundingBox();
  await checkTarget(trigger);
  await trigger.tap();
  await search.waitFor();
  await page.keyboard.press("1");
  // Dismissing the backdrop directly over an answer must never submit that answer.
  await page.touchscreen.tap(x + 24, y + 20);
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.locator(".feedback-box").count(), 0);
  assert.equal(await read(), before);
  await page.keyboard.press("Control+k");
  await search.waitFor();
  assert.ok(await search.evaluate(node => node === document.activeElement));
  await search.fill("wave");
  await dialog.getByRole("option").first().waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await trigger.tap();
  await dialog.getByRole("button", { name: "切换深浅色主题" }).tap();
  await dialog.getByRole("button", { name: "关闭更多工具" }).tap();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await read(), before);
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "");
}

async function checkReading() {
  const page = await openRound(390, 844);
  const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
  const read = () => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  await button("太简单").tap();
  await page.locator(".feedback-good").waitFor();
  const graded = await read();
  const expand = page.getByText("词义与用法", { exact: true });
  const example = page.getByRole("group", { name: "当前例句" });
  await expand.tap();
  await example.getByRole("button", { name: "student", exact: true }).tap();
  const lookup = example.getByRole("region", { name: "句内查词结果" });
  await lookup.waitFor();
  await page.keyboard.press("Escape");
  await lookup.waitFor({ state: "hidden" });
  assert.equal(await example.isVisible(), true);
  const sentence = example.locator('p[lang="en"]');
  const text = await sentence.innerText();
  await button(/换一条例句/).tap();
  assert.notEqual(await sentence.innerText(), text);
  assert.equal(await sentence.innerText(), await page.locator('.sentence-box p[lang="en"]').innerText());
  assert.ok(await example.evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.top >= 0 && box.bottom < document.querySelector(".question-footer").getBoundingClientRect().top;
  }), "the new sentence should be visible at the reading position");
  const draft = page.getByLabel("我的助记笔记");
  await draft.fill("test draft");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await checkTarget(button("回到题卡"));
  await button("回到题卡").tap();
  await expand.waitFor();
  await page.waitForFunction(() => scrollY === 0);
  await expand.tap();
  await example.waitFor();
  assert.equal(await draft.inputValue(), "test draft");
  await page.keyboard.press("Escape");
  await expand.waitFor();
  assert.equal(await read(), graded);
  await button("下一题").tap();
  await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
  assert.ok(await example.isHidden());
  await page.close();
}

async function checkResults(misses) {
  const page = await openRound(320, 660, 5);
  const button = name => page.getByRole("button", { name, exact: true });
  const result = page.getByRole("region", { name: "本轮结果" });
  let firstAttempts = 0;
  for (let i = 0; i < 5 + misses; i++) {
    await page.locator(".answer-option:enabled").first().waitFor();
    // Retries can be interleaved before the last new word.
    const retry = await page.locator(".study-progress-row .retry-badge").isVisible();
    await button(!retry && firstAttempts < misses ? "不认识" : "太简单").tap();
    if (!retry) firstAttempts++;
    await button(i === 4 + misses ? "查看本轮结果" : "下一题").tap();
  }
  assert.equal(firstAttempts, 5);
  await result.waitFor();
  const read = () => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  const graded = await read();
  assert.deepEqual(await result.locator(".finish-stats strong").allTextContents(),
    ["5", String(5 - misses), (100 - misses * 20) + "%"]);
  if (misses > 3) {
    const unverified = result.locator('dl[aria-label="逐词回顾"] > div').filter({ hasText: "重测仅自评" });
    const more = unverified.locator("summary");
    await more.tap();
    assert.equal(await unverified.locator("a:visible").count(), misses);
  } else {
    await checkTarget(button("语境填空自测"));
    await checkTarget(result.getByRole("button", { name: /本轮拼句/ }));
  }
  const menu = result.getByRole("navigation", { name: "其他练习和学习记录" });
  assert.ok(await menu.isHidden());
  await result.getByText("更多练习与记录", { exact: true }).tap();
  await menu.waitFor();
  const routes = await menu.locator("a").evaluateAll(nodes => nodes.map(link => link.getAttribute("href")));
  assert.deepEqual(routes, [
    ...(misses ? ["/study?mode=mistakes", "/mistakes", "/practice?scope=mistaken"] : ["/practice?scope=all"]),
    "/collection", "/stats#spelling", "/stats#review", "/reports", "/stats", "/app",
  ]);
  assert.equal(await read(), graded);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.close();
}

try {
  await checkReading();
  await checkResults(0);
  await checkResults(1);
  await checkResults(4);
  for (const [width, height] of [[320, 660], [375, 667], [390, 844], [768, 960], [1280, 720]]) {
    const page = await openRound(width, height);
    const choices = page.locator(".answer-option");
    if (width === 320 || width === 390) {
      await checkLookup(page);
      await checkTools(page);
      await checkLookup(page);
    }
    const positions = () => choices.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height];
    }));
    const before = await positions();
    assert.equal(before.length, 4);
    for (const choice of await choices.all()) await checkTarget(choice);
    await choices.first().tap();
    await page.locator(".feedback-review").waitFor();
    assert.match(await page.locator(".answer-wrong").textContent(), /错选/);
    assert.match(await page.locator(".answer-correct").textContent(), /正确答案社会运动/);
    assert.deepEqual(await positions(), before, "the options moved on reveal at " + width);
    const next = page.getByRole("button", { name: "下一题", exact: true });
    await checkTarget(next);
    assert.ok(await next.evaluate(node => node === document.activeElement));
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await page.keyboard.press("2");
    await page.locator(".feedback-box").waitFor();
    assert.match(await choices.nth(1).getAttribute("class"), /answer-(wrong|correct)/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.close();
  }
  const phone = await openRound(320, 568);
  const choices = phone.locator(".answer-option");
  const next = phone.getByRole("button", { name: "下一题", exact: true });
  await phone.setViewportSize({ width: 812, height: 375 });
  for (const choice of await choices.all()) await checkTarget(choice);
  const sentence = await phone.locator(".sentence-box").boundingBox();
  assert.ok(sentence.x + sentence.width < (await choices.first().boundingBox()).x);
  await choices.first().tap();
  await phone.locator(".feedback-review").waitFor();
  await checkTarget(next);
  await phone.setViewportSize({ width: 320, height: 568 });
  await checkTarget(next);
  await next.tap();
  await phone.getByRole("heading", { name: "wave", exact: true }).waitFor();
  assert.equal(await phone.evaluate(() => window.scrollY), 0);
  await phone.goto("/study/dict-international");
  const longWord = phone.getByRole("heading", { name: "international", exact: true });
  await longWord.waitFor();
  assert.ok(await longWord.evaluate(node => node.scrollWidth <= node.clientWidth));
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await checkLongCorrection(phone, "millennium", /千年/);
  await checkLongCorrection(phone, "incomprehensible", /不能理解/);
  await phone.goto("/study/dict-acknowledgement");
  const compactWord = phone.getByRole("heading", { name: "acknowledgement", exact: true });
  await compactWord.waitFor();
  await phone.evaluate(() => document.fonts.ready);
  assert.ok(await compactWord.evaluate(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))),
    "compact heading left the last letter on a separate line");
  await checkLongSpelling(phone, "international", ["i", "n"], 660);
  await checkLongSpelling(phone, "counterproductive", ["c", "o"], 660);
  await checkLongSpelling(phone, "three-dimensional", ["t", "h", "-"], 844);
  await checkReveal(phone, 320, 660);
  await phone.emulateMedia({ reducedMotion: "reduce" });
  await checkReveal(phone, 320, 660);
  await checkReveal(phone, 390, 844);
  await checkLandscape(phone, 568, 320);
  await checkLandscape(phone, 812, 375);
  await phone.close();
  assert.deepEqual(errors, []);
  console.log("PASS study layout, modal isolation, shortcuts, rotation, long words, reading, notes and results");
} finally {
  await browser.close();
}
