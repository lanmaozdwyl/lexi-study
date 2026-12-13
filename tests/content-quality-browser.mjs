// On a disposable loopback build only. Optional upgrade run starts both builds
// itself, sequentially, using the same isolated account, origin and database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import workplace from "../content/workplace-second-examples.json" with { type: "json" };

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932", "41941", "41942", "41943", "41944", "41945"].includes(origin.port));
assert.match(await realpath(process.env.LEXI_DATA_DIR), /^\/(private\/)?tmp\/lexi-/);
const shots = process.env.LEXI_QUALITY_SHOTS;
const { bookId, examples } = workplace[0];
const first = examples.find(e => e.wordId === bookId + "-w1");
assert.equal(first.word, "reception");
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME, headless: true,
  // Avoid repeated pixel rows in headless Chrome after mobile-to-desktop resizing.
  args: ["--disable-gpu", "--window-size=1440,1000"],
});
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const sentence = page => page.locator("blockquote:visible");
async function device() {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 860 },
  });
  context.setDefaultTimeout(12_000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  return context;
}

async function saved(page) {
  await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
  const response = await page.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function signup(context) {
  const page = await context.newPage();
  await page.goto("/account");
  await page.getByLabel("学习昵称").fill("词库试读");
  await page.getByLabel("用户名", { exact: true }).fill("cq_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(page, "创建账号并开始同步").click();
  await button(page, "退出登录").waitFor();
  await saved(page);
  return page;
}

async function fit(page, name) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    const target = name === "trial" ? page.getByRole("button", { name: /前台/ })
      : name === "edited" ? sentence(page) : button(page, "回到原句");
    const reachable = await target.evaluate(el => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const rect = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
    });
    assert.ok(reachable, name + " is covered at " + width);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll("blockquote, blockquote mark")].filter(el => el.getClientRects().length)
        .every(el => el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth + 1));
    assert.ok(fits, name + " overflows at " + width);
    if (shots) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: join(shots, name + "-" + width + ".png") });
    }
  }
  await page.setViewportSize({ width: 390, height: 860 });
}

// Observe text, voice and trusted events. The native speak method still runs;
// no voice, result, timer or playback event is synthesized by this test.
async function observeSpeech(page) {
  await page.getByText(/本机 · /).waitFor();
  await page.evaluate(() => {
    window.playbacks = [];
    const nativeSpeak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = function (utterance) {
      const record = {
        text: utterance.text, local: utterance.voice?.localService,
        lang: utterance.voice?.lang, voice: utterance.voice?.name, events: [],
      };
      window.playbacks.push(record);
      for (const type of ["start", "end", "error"]) {
        utterance.addEventListener(type, event => record.events.push([type, event.isTrusted]));
      }
      return nativeSpeak(utterance);
    };
  });
}
async function listen(page, expected, label) {
  const count = await page.evaluate(() => window.playbacks.length);
  await button(page, "朗读例句").tap();
  await page.getByText("例句朗读完成", { exact: true }).waitFor({ timeout: 30000 });
  const calls = await page.evaluate(() => window.playbacks);
  assert.equal(calls.length, count + 1);
  const record = calls.at(-1);
  assert.equal(record.text, expected);
  assert.equal(record.local, true);
  assert.match(record.lang, /^en[-_]/i);
  assert.deepEqual(record.events, [["start", true], ["end", true]]);
  console.log("Native speech", label, record.voice, record.lang, "trusted start and end", record.text);
}

async function questionAndRecall(page, book) {
  const [word] = book.words;
  const full = await saved(page);
  assert.equal(await page.locator(".sentence-box:visible p").textContent(), word.context);
  const choices = await page.locator(".answer-option:visible").allTextContents();
  assert.equal(choices.length, 4);
  const index = choices.findIndex(value => value.includes(word.meaning));
  assert.ok(index >= 0);
  await page.keyboard.press(String(index + 1));
  await button(page, "查看本轮结果").waitFor();
  const answered = await saved(page);
  assert.equal(answered.revision, full.revision + 1);
  assert.equal(answered.progress.words[word.id].correct, 1);
  assert.ok(answered.progress.words[word.id].dueAt);
  await button(page, "查看本轮结果").tap();
  await button(page, "语境填空自测").tap();
  await heading(page, "把刚学的词填回原句").waitFor();
  assert.equal(await sentence(page).textContent(), word.context.replace(word.word, "______"));
  await button(page, "换个语境").tap();
  await heading(page, "在新语境里拼出这个词").waitFor();
  const masked = first.context.replace(first.word, "______");
  assert.equal(await sentence(page).textContent(), masked);
  assert.doesNotMatch(await sentence(page).innerText(), /reception/i);
  await fit(page, "cloze");
  await button(page, "回到原句").press("Enter");
  assert.equal(await sentence(page).textContent(), word.context.replace(word.word, "______"));
  await button(page, "换个语境").press("Space");
  assert.equal(await sentence(page).textContent(), masked);
  const input = page.getByLabel("填写目标词");
  await input.fill("recepton");
  await input.press("Enter");
  await page.getByText(/和原词还有差别/).waitFor();
  await input.fill("Reception");
  await input.press("Enter");
  await button(page, "查看自测结果").tap();
  await button(page, "重练未拼对的词").tap();
  await heading(page, "在新语境里拼出这个词").waitFor();
  assert.equal(await sentence(page).textContent(), masked);
  await input.fill(first.word);
  await button(page, "检查拼写").tap();
  await button(page, "查看自测结果").tap();
  await heading(page, "已重练 1 个词").waitFor();
  assert.deepEqual(await saved(page), answered);
  assert.equal(answered.progress.spelling, undefined);
  console.log("Numeric answer, two cloze contexts, correction and retry preserved revision and schedule.");
  return answered;
}

async function details(page, book) {
  const [word] = book.words;
  await page.goto("/wordbooks/" + book.id);
  await link(page, "单词详情").first().tap();
  await heading(page, word.word).waitFor();
  assert.equal(await sentence(page).textContent(), word.context);
  await observeSpeech(page);
  await listen(page, word.context, "W01 original");
  await button(page, "换个语境").focus();
  await page.keyboard.press("Enter");
  await heading(page, "第二例句").waitFor();
  assert.equal(await sentence(page).textContent(), first.context);
  assert.equal(await sentence(page).locator("mark").innerText(), word.word);
  assert.equal(await heading(page, "语境解析").count(), 0);
  assert.ok(!(await page.locator("article[aria-label='单词详情']:visible").innerText()).includes(word.explanation));
  await listen(page, first.context, "W01 alternate");
  await fit(page, "detail");
  await button(page, "回到原句").tap();
  await heading(page, "语境解析").waitFor();
  await page.getByRole("article", { name: "单词详情" }).getByText(word.explanation, { exact: true }).waitFor();
  assert.equal(await sentence(page).textContent(), word.context);
  for (let i = 1; i < book.words.length; i++) {
    const alt = examples.find(e => e.wordId === book.wordIds[i]);
    await page.setViewportSize({ width: [320, 390, 1280][i % 3], height: 860 });
    await page.goto("/words/" + alt.wordId);
    await heading(page, alt.word).waitFor();
    assert.equal(await sentence(page).textContent(), book.words[i].context);
    await button(page, "换个语境").tap();
    await heading(page, "第二例句").waitFor();
    assert.equal(await sentence(page).textContent(), alt.context);
    assert.equal(await sentence(page).locator("mark").innerText(), alt.word);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), alt.word);
    if (i !== 12 && i !== 49) continue;
    await observeSpeech(page);
    if (await button(page, "英式").isEnabled()) await button(page, "英式").tap();
    await listen(page, alt.context, alt.word);
  }
  console.log("All 50 workplace detail pages switched context and highlighted the correct target.");
}

async function versionCheck(page, baseline) {
  const original = baseline.progress.customBooks[0];
  await page.goto("/wordbooks/" + bookId);
  await page.locator(".rename-book summary").tap();
  await page.getByLabel("词书名称", { exact: true }).fill("职场沟通复核");
  await button(page, "保存名称").tap();
  await heading(page, "职场沟通复核").waitFor();
  const renamed = await saved(page);
  assert.equal(renamed.progress.bookMetadata[bookId].name, "职场沟通复核");
  assert.deepEqual(renamed.progress.words, baseline.progress.words);
  await link(page, "单词详情").first().tap();
  await button(page, "换个语境").tap();
  assert.equal(await sentence(page).textContent(), first.context);
  await link(page, "返回《职场沟通复核》").tap();

  const download = page.waitForEvent("download");
  await button(page, "导出词表").click();
  const bytes = await readFile(await (await download).path());
  assert.ok(bytes.toString().includes(original.words[0].context));
  for (const alt of examples) assert.ok(!bytes.toString().includes(alt.context));
  await page.goto("/wordbooks/import");
  await saved(page);
  await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "workplace-roundtrip.csv", mimeType: "text/csv", buffer: bytes,
  });
  await button(page, "检查全部 50 道题").tap();
  const cards = page.locator(".import-preview-grid article:visible");
  await cards.nth(49).waitFor();
  assert.deepEqual(await cards.locator(".preview-context").allTextContents(), original.words.map(w => w.context));
  assert.deepEqual((await cards.locator(".preview-choices span").allTextContents()).map(t => t.slice(1)),
    original.words.flatMap(w => w.choices));
  await page.getByLabel("内容来源").fill("词舟原创");
  await page.getByRole("checkbox").check();
  await button(page, "生成词书并设为当前").tap();
  await page.getByText("已加入我的词书", { exact: true }).waitFor();
  const imported = await saved(page);
  assert.deepEqual(imported.progress, renamed.progress);

  await page.goto("/wordbooks/" + bookId);
  await link(page, "编辑题目与新版本").tap();
  const changed = "Please leave my keys at reception when you check out.";
  await page.getByLabel(/英文例句/).fill(changed);
  await page.getByLabel("解析（可选）").fill("退房时请将钥匙交至前台，reception 指前台。");
  await button(page, "校验并预览全部题目").tap();
  await heading(page, "全部 50 道题预览").waitFor();
  const preview = page.locator("section[aria-label='全部题目预览'] article");
  assert.equal(await preview.count(), 50);
  assert.deepEqual(await preview.locator("p:first-of-type").allTextContents(),
    [changed, ...original.words.slice(1).map(w => w.context)]);
  await page.getByRole("checkbox").check();
  await button(page, "保存新版本").tap();
  await heading(page, "新版本已加入词书").waitFor();
  await page.getByText("当前账号已同步。", { exact: true }).waitFor();
  const edited = await saved(page);
  const copy = edited.progress.customBooks[1];
  assert.notEqual(copy.id, bookId);
  assert.equal(copy.words[0].context, changed);
  assert.ok(copy.wordIds.every(id => !edited.progress.words[id] && !original.wordIds.includes(id)));
  assert.deepEqual(edited.progress, { ...imported.progress, customBooks: [original, copy], activeWordbook: copy.id });
  await link(page, "查看新版本").tap();
  await link(page, "单词详情").first().tap();
  await heading(page, "原句").waitFor();
  assert.equal(await sentence(page).textContent(), changed);
  assert.equal(await button(page, "换个语境").count(), 0);
  await fit(page, "edited");
  await page.goto("/words/" + copy.wordIds[1]);
  await heading(page, "原句").waitFor();
  assert.equal(await sentence(page).textContent(), original.words[1].context);
  assert.equal(await button(page, "换个语境").count(), 0);
  await page.goto("/words/" + first.wordId);
  await button(page, "换个语境").tap();
  assert.equal(await sentence(page).textContent(), first.context);
  assert.deepEqual(await saved(page), edited);
  await page.goto("/study/" + copy.wordIds[0]);
  await page.locator(".answer-option:visible").filter({ hasText: "前台" }).tap();
  await button(page, "查看本轮结果").tap();
  await button(page, "语境填空自测").tap();
  await heading(page, "把刚学的词填回原句").waitFor();
  assert.equal(await sentence(page).textContent(), changed.replace(first.word, "______"));
  assert.equal(await button(page, "换个语境").count(), 0);
  const practiced = await saved(page);
  assert.deepEqual(practiced.progress.words[first.wordId], baseline.progress.words[first.wordId]);
  assert.equal(practiced.progress.words[copy.wordIds[0]].correct, 1);
  console.log("Rename, CSV download and reimport (50 rows, 200 choices), edit, fallback and old progress passed.");
}

async function runBrowser() {
  const context = await device();
  const page = await signup(context);
  await page.goto("/app");
  await page.locator(".goal-control summary").tap();
  await page.getByLabel("每日新词上限").fill("1");
  await button(page, "保存目标").tap();
  const start = await saved(page);
  assert.equal(start.progress.studyPlan.newLimit, 1);
  await link(page, "试学职场沟通").tap();
  await button(page, "加入并开始学习").waitFor();
  await fit(page, "trial");
  await page.getByRole("button", { name: /前台/ }).tap();
  await page.getByText("答对了。", { exact: true }).waitFor();
  assert.equal(start.progress.customBooks, undefined);
  assert.deepEqual(await saved(page), start);
  await button(page, "加入并开始学习").tap();
  await heading(page, first.word).waitFor();
  const current = await saved(page);
  const [book] = current.progress.customBooks;
  assert.equal(current.progress.customBooks.length, 1);
  assert.equal(book.id, bookId);
  assert.equal(book.words.length, 50);
  assert.equal(book.wordIds[0], first.wordId);
  assert.deepEqual(current.progress.words, {});
  const baseline = await questionAndRecall(page, book);
  await details(page, book);
  assert.deepEqual(await saved(page), baseline);
  await versionCheck(page, baseline);
  await context.close();
}

// In upgrade mode, only stop subprocesses this script starts. Never replace an
// existing listener or change either build on disk.
async function serve(cwd, run) {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", origin.port],
    { cwd, stdio: ["ignore", "pipe", "inherit"] });
  const finished = once(child, "exit");
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Next startup timeout")), 20000);
      child.stdout.on("data", chunk => {
        if (chunk.toString().includes("Ready")) { clearTimeout(timeout); resolve(); }
      });
      child.once("exit", () => { clearTimeout(timeout); reject(new Error("Next exited")); });
    });
    console.log("Running", origin.origin, "PID", child.pid, "build", await readFile(join(cwd, ".next/BUILD_ID"), "utf8"));
    await run();
  } finally {
    child.kill("SIGTERM");
    await finished;
  }
}

async function upgrade(legacy) {
  const old = await realpath(legacy);
  assert.match(old, /^\/(private\/)?tmp\/lexi-/);
  assert.equal(JSON.parse(await readFile(join(old, "package.json"), "utf8")).version, "0.9.0");
  const current = fileURLToPath(new URL("../", import.meta.url));
  assert.notEqual(await realpath(current), old);
  const context = await device();
  let prior;
  await serve(old, async () => {
    const page = await signup(context);
    await page.goto("/wordbooks/starter/workplace");
    await button(page, "加入并开始学习").tap();
    await page.locator(".answer-option:visible").filter({ hasText: "财务室" }).tap();
    await page.getByText("本题已记录", { exact: true }).waitFor();
    await saved(page);
    await page.goto("/words/" + first.wordId);
    await button(page, "收藏 reception").tap();
    await button(page, "模糊").tap();
    prior = await saved(page);
    assert.equal(prior.progress.words[first.wordId].mistaken, true);
    assert.ok(prior.progress.words[first.wordId].dueAt);
    assert.equal(prior.progress.wordCollection[first.wordId].favorite.value, true);
    assert.equal(prior.progress.wordCollection[first.wordId].familiarity.value, "unsure");
    assert.equal(await button(page, "换个语境").count(), 0);
    await page.close();
  });
  await serve(current, async () => {
    const page = await context.newPage();
    await page.goto("/words/" + first.wordId);
    await button(page, "取消收藏 reception").waitFor();
    assert.deepEqual(await saved(page), prior);
    await button(page, "换个语境").tap();
    assert.equal(await sentence(page).textContent(), first.context);
    assert.deepEqual(await saved(page), prior);
    await context.close();
    console.log("0.9.0 account, book, mistake, due date, marks and revision survived the build change.");
    await runBrowser();
  });
}

try {
  if (process.env.LEXI_QUALITY_LEGACY) await upgrade(process.env.LEXI_QUALITY_LEGACY);
  else await runBrowser();
  assert.deepEqual(errors, []);
  console.log("Content quality passed in Chrome", browser.version(), "at 320/390/1280px.");
} finally {
  await browser.close();
}
