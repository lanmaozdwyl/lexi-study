// Run against a disposable, loopback-only Next production build with type stripping.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { buildAiLessonForWord, parseSentenceSlots } from "../lib/ai-course-engine.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, learnerEntry } from "../lib/question-builder.ts";
import { buildConsolidationWord } from "../lib/study-consolidation.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const base = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(base.port && base.port !== "3000");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/(?:private\/)?tmp\/lexi-[^/]+\//);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
const json = async path => JSON.parse(await readFile(new URL("../public/" + path, import.meta.url), "utf8"));
const first = buildOfficialBookWords(await json("catalog/books/official-cet4.json"))[0];
const entry = learnerEntry((await json("dict/entries/" + entryShardOf(first.id) + ".json"))[first.id]);
const [translation, dialogue, compose] = buildAiLessonForWord(first, entry.examples, entry.collocations).stages;
const extra = buildConsolidationWord(first, 2, entry.examples);
assert.ok(extra.isFreshSentence);
const profile = await mkdtemp(join(tmpdir(), "lexi-tools-"));
const issues = [];
const pack = "/study-v1/pack/";
const output = process.env.LEXI_TEST_OUTPUT;
let context, page;
const open = async offline => {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.LEXI_PWA_CHROME, headless: true, baseURL: base.origin, offline,
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  });
  context.setDefaultTimeout(15000);
  // A new Chromium service worker may start after the page is offline.
  // Block its network leg too. Cache matches still go through the real SW.
  if (offline) await context.route("**/*", route => route.abort("internetdisconnected"));
  page = context.pages()[0];
  page.on("pageerror", err => issues.push(err.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== base.origin || (offline && /^\/(?:dict|api|catalog)\//.test(url.pathname))) {
      issues.push(url.pathname);
    }
  });
};
const button = name => page.getByRole("button", { name, exact: true });
const field = name => page.getByRole("textbox", { name, exact: true });
const tools = () => page.locator(".tools");
const pending = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("lexi-pending-v1:")).length);
const inspect = async label => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (output) await page.screenshot({ path: join(output, label + ".png"), fullPage: true });
};
async function ask(label, value, expected) {
  const input = field(label);
  await input.fill(value);
  await input.press("Enter");
  await tools().getByText(expected).first().waitFor();
}
try {
  await open(false);
  await page.goto("/account#offline");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await field("学习昵称").fill("离线测试");
  await field("用户名").fill("local_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button("创建账号并开始同步").tap();
  await page.getByLabel("离线词书", { exact: true }).selectOption("official-cet4");
  await button("准备离线学习").tap();
  await button("移除离线副本").waitFor();
  const info = await page.evaluate(async root => {
    const cache = await caches.open("lexi-study-tools-v1");
    const index = await (await cache.match(root + "index.json")).json();
    const keys = await cache.keys();
    return { count: keys.length, files: Object.keys(index.files).length,
      publicOnly: keys.every(r => new URL(r.url).pathname.startsWith(root) && !new URL(r.url).search) };
  }, pack);
  assert.deepEqual(info, { count: 34, files: 603, publicOnly: true });
  console.log("PASS explicit preparation, only public assets in the opt-in cache", info);
  // Shut down the entire browser. Neither React state nor a warm JS cache
  // can help the next page. The fresh process is offline before navigating.
  await context.close();
  await open(true);
  await page.goto("/app");
  assert.equal(await page.title(), "离线学习 · 词舟");
  await button("开始练习").tap();
  await page.getByRole("heading", { name: first.word, exact: true }).waitFor();
  await button("查词").tap();
  await ask("输入英文或中文", "tore", /tore → tear/);
  await inspect("lookup-tore");
  await ask("输入英文或中文", "rewound", /rewound → rewind/);
  await ask("输入英文或中文", "政府", /government/);
  await button("小舟问答").tap();
  await ask("向小舟提问", "把整句话翻译成中文", first.contextZh);
  await ask("向小舟提问", "再来一个例句", /例句精选/);
  await inspect("tutor");
  await button("巩固例句").tap();
  await tools().getByText(extra.word.context, { exact: true }).waitFor();
  await inspect("extra");
  console.log("PASS offline browser restart, tore, rewound, Chinese lookup, local tutor translation and follow-up, same-sense consolidation");
  await button("深潜研习").tap();
  await ask("向小舟提问", "把整句话翻译成中文", /先找出谁做了什么/);
  assert.ok(!(await tools().innerText()).includes(translation.referenceZh));
  await field("输入中文译文").fill(translation.referenceZh);
  await button("核对译文").tap();
  await button("下一步").tap();
  await button(dialogue.options.find(o => o.correct).text).tap();
  await button("下一步").tap();
  const slots = parseSentenceSlots(compose.targetEn);
  for (const [i, slot] of slots.entries()) await field("第 " + (i + 1) + " 个词").fill(slot.word);
  await button("核对拼写").tap();
  await tools().getByText("三步练习完成").waitFor();
  await inspect("course");
  assert.equal(await pending(), 0);
  await page.locator(".choice").nth(first.answerIndex).tap();
  await button("下一题").waitFor();
  assert.equal(await pending(), 1);
  await page.reload();
  await page.getByRole("heading", { name: "system", exact: true }).waitFor();
  assert.equal(await pending(), 1);
  assert.deepEqual(issues, []);
  console.log("PASS three-stage local course with guarded hint, mobile width, preserved position and exactly one queued answer");
} catch (error) {
  if (page && !page.isClosed()) {
    console.error("Tools", (await tools().allTextContents()).join(" ").slice(0, 500), issues);
    if (output) await page.screenshot({ path: join(output, "failure.png"), fullPage: true });
  }
  throw error;
} finally {
  await context?.close();
  await rm(profile, { recursive: true, force: true });
}
