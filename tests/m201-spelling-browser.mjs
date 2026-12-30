// Private loopback guest only. State is scoped to one fresh context per case.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });

async function exercise(goal, path, test) {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: true, serviceWorkers: "block", viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(dailyGoal => {
      const key = "lexi-study-progress-v2";
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        version: 2, dailyGoal, activeWordbook: "official-cet4", words: {}, activity: {},
      }));
      localStorage.setItem("lexi-study-exercise-mode-v1", "spell");
    }, goal);
    const b = name => page.getByRole("button", { name, exact: true });
    const input = page.getByRole("textbox", { name: "输入目标英文单词" });
    const feedback = page.locator(".question-card .feedback-box");
    const snapshot = () => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
    const submit = async text => { await input.fill(text); await input.press("Enter"); };
    const next = async () => { await b("下一题").tap(); await input.waitFor(); };
    const finish = async expected => {
      await b("查看本轮结果").tap();
      await page.getByText("更多练习与记录", { exact: true }).tap();
      const scores = page.locator(".finish-stats strong");
      await scores.first().waitFor();
      assert.deepEqual(await scores.allTextContents(), expected);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    };
    const shot = async name => {
      if (shots) await page.screenshot({ path: join(shots, name + ".png"), animations: "disabled" });
    };
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await input.waitFor();
    await test({ page, b, input, feedback, snapshot, submit, next, finish, shot });
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

try {
  await exercise(1, "/study/dict-raid", async ({ page, b, input, feedback, snapshot, submit, finish, shot }) => {
    await submit("   ");
    assert.deepEqual((await snapshot()).words, {});
    await submit("raia");
    await page.getByText(/拼写还有偏差/).waitFor();
    const first = await snapshot();
    const word = first.words["dict-raid"];
    assert.deepEqual([word.attempts, word.correct, word.mistaken, word.rating], [1, 0, true, "again"]);
    assert.equal(Date.parse(word.dueAt) - Date.parse(word.lastAnsweredAt), 600000);
    assert.equal(await input.inputValue(), "");
    await b("检查拼写").tap(); // A second tap with no new input is not a second attempt.
    await b("学习设置").tap();
    assert.ok(await page.getByRole("radio", { name: "看句选义" }).isDisabled());
    await b("关闭学习设置").tap();
    await page.getByRole("dialog", { name: "学习设置" }).waitFor({ state: "hidden" });
    await submit("raid");
    await feedback.getByText("已改对拼写").waitFor();
    assert.match(await feedback.innerText(), /稍后再巩固/);
    await shot("m201-corrected");
    assert.deepEqual(await snapshot(), first);
    await finish(["1", "0", "0%"]);
    await page.getByText("首次拼错后改对 1 词", { exact: true }).waitFor();
    assert.equal(await page.getByText(/首答提示后答对/).count(), 0);
    await shot("m201-first-attempt");
    await page.reload();
    await input.waitFor();
    assert.deepEqual(await snapshot(), first);
  });

  await exercise(5, "/study", async ({ page, b, feedback, snapshot, submit, next, finish, shot }) => {
    await submit("movement"); await next();
    await submit("wave"); await next();
    await page.getByText("连对 2", { exact: true }).waitFor();
    await b("提示一个字母").tap();
    assert.equal((await snapshot()).words["dict-adult"], undefined);
    await submit("adult");
    await feedback.getByText("提示后答对").waitFor();
    assert.equal(await page.getByText(/^连对 /).count(), 0);
    await next();
    await submit("sailr"); await submit("sailor"); await next();
    await submit("figure");
    const beforeRetry = await snapshot();
    await next();
    await page.getByText("本轮重测", { exact: true }).waitFor();
    await submit("adult");
    await feedback.getByText("本轮重测通过！").waitFor();
    await next();
    await b("提示一个字母").tap();
    await submit("sailor");
    await feedback.getByText("提示后答对").waitFor();
    await page.setViewportSize({ width: 320, height: 660 });
    await finish(["5", "3", "60%"]);
    await page.getByText("重测独立答对 1 词").waitFor();
    await page.getByText("重测提示后答对 1 词").waitFor();
    assert.deepEqual(await snapshot(), beforeRetry);
    await page.getByText("首答提示后答对 1 词", { exact: true }).waitFor();
    await page.getByText("首次拼错后改对 1 词", { exact: true }).waitFor();
    await page.getByText("最高连对 2 词").waitFor();
    await shot("m201-five-words");
    const rows = Object.values((await snapshot()).words);
    assert.equal(rows.length, 5);
    assert.ok(rows.every(w => w.attempts === 1));
    assert.equal(rows.filter(w => w.correct === 1).length, 3);
    assert.equal(rows.filter(w => w.mistaken).length, 2);
  });

  await exercise(2, "/study", async ({ page, b, input, feedback, snapshot, submit, next, finish }) => {
    await b("提示一个字母").tap();
    await b("移出计划").tap();
    const prompt = page.getByRole("dialog", { name: "移出学习计划？" });
    assert.doesNotMatch(await prompt.innerText(), /movement/i);
    await b("确认移出").tap();
    await submit("wavx");
    await page.getByText(/拼写还有偏差/).waitFor();
    assert.equal(await b("移出计划").count(), 0);
    const original = (await snapshot()).words["dict-wave"];
    await b("撤销移出").tap();
    await b("学习设置").tap();
    await page.getByRole("radio", { name: "极速刷词" }).tap();
    await b("认识 (3)").tap();
    await feedback.getByText("提示后答对").waitFor();
    await next();
    await page.getByText(/上次拼写有误/).waitFor();
    assert.equal(await input.inputValue(), "");
    await submit("wave");
    await feedback.getByText("已改对拼写").waitFor();
    await finish(["2", "0", "0%"]);
    assert.deepEqual((await snapshot()).words["dict-wave"], original);
  });

  await exercise(1, "/study", async ({ page, b, feedback, snapshot, submit, next, finish }) => {
    await submit("movemnt");
    const saved = await snapshot();
    await submit("movemant");
    await feedback.getByText("再记一次").waitFor();
    await next();
    await page.getByText("本轮重测", { exact: true }).waitFor();
    await b("提示一个字母").tap();
    await submit("movement");
    await finish(["1", "0", "0%"]);
    await page.getByText("重测提示后答对 1 词").waitFor();
    assert.equal(await page.getByText(/重测独立答对/).count(), 0);
    assert.deepEqual(await snapshot(), saved);
  });

  await exercise(3, "/study", async ({ page, b, snapshot, submit, next, finish }) => {
    await b("学习设置").tap();
    const toggle = page.getByRole("checkbox", { name: "错词本轮重测" });
    await toggle.uncheck();
    await b("关闭学习设置").tap();
    await b("提示一个字母").tap();
    await submit("movement"); await next();
    await submit("wave"); await next();
    await submit("adult");
    await finish(["3", "2", "67%"]);
    const first = (await snapshot()).words["dict-movement"];
    assert.deepEqual([first.attempts, first.correct, first.rating], [1, 0, "again"]);
  });

  console.log("PASS independent spelling, corrections, spaced retries, opt-out, persistence, undo and streaks");
} finally {
  await browser.close();
}
