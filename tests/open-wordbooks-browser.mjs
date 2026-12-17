// Guest-only release regression. Use disposable Chromium storage, no signup or secrets.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { openWordbooks } from "../lib/starter-wordbooks.ts";
import { starterPreview } from "../lib/starter-preview.ts";
import { exampleFor } from "../lib/second-example.ts";

const origin = new URL(process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.hostname === "127.0.0.1" || (origin.protocol === "https:" && origin.hostname === "cizhou-ag3.pages.dev"));
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: {width: 390,height: 840} });
context.setDefaultTimeout(15000);
const page = await context.newPage();
const errors = [];
page.on("pageerror", err => errors.push(new URL(page.url()).pathname + " " + err.message.slice(0,100)));
page.on("response", response => {
  if (response.status() >= 400) errors.push(response.status() + " " + new URL(response.url()).pathname);
});
const button = name => page.getByRole("button", { name, exact:true });
const heading = name => page.getByRole("heading", { name, exact:true });
const fit = async () => {
  const dims = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(dims[0] <= dims[1] + 1, page.url() + " overflow " + dims.join("/"));
};

try {
  await page.goto("/wordbooks");
  const shelf = page.getByRole("region", { name:"精选词书试读" });
  await shelf.waitFor();
  assert.equal(await shelf.getByRole("link").count(),11);
  for (const width of [320,390,720,1200,1440]) {
    await page.setViewportSize({width,height:840});
    await fit();
  }
  await page.setViewportSize({width:390,height:840});
  for (const { file, slug, title } of openWordbooks) {
    const trial = starterPreview(file,readFileSync(new URL("../public/wordbooks/" + file,import.meta.url),"utf8"));
    const first = trial.words[0];
    const example = exampleFor(trial.id, first);
    await shelf.getByRole("link",{name:"试学" + title}).tap();
    await heading(first.word).waitFor();
    await fit();
    assert.equal(await page.getByText("查看译文与出处").count(),0);
    await page.getByRole("button").filter({hasText:first.meaning}).tap();
    await page.getByText("答对了。",{exact:true}).waitFor();
    await page.getByText(example.context,{exact:true}).waitFor();
    await page.getByText("查看译文与出处").tap();
    await page.getByText(example.translation,{exact:true}).waitFor();
    if (example.tatoebaId) {
      assert.equal(await page.getByRole("link",{name:/Tatoeba/}).getAttribute("href"),
        "https://tatoeba.org/en/sentences/show/" + example.tatoebaId);
    }
    await page.getByRole("combobox",{name:"选择主题"}).selectOption({label:trial.words[40].unit});
    await heading(trial.words[40].word).waitFor();
    assert.equal(await page.getByText("查看译文与出处").count(),0);
    await button("加入并开始学习").tap();
    await page.locator(".question-card").waitFor();
    await fit();
    const displayed = await page.locator(".word-display h1").innerText();
    const item = trial.words.find(w => w.word === displayed);
    assert.ok(item, displayed);
    await page.locator(".answer-option").filter({hasText:item.meaning}).tap();
    await page.locator(".feedback-good").waitFor();
    await page.goto("/wordbooks/" + trial.id);
    await page.getByRole("link",{name:"单词详情",exact:true}).first().tap();
    const detail = page.getByRole("article", { name:"单词详情" });
    await detail.getByRole("heading", { name:first.word, exact:true }).waitFor();
    await button("换个语境").tap();
    await page.getByText("查看译文与出处").tap();
    await page.getByText(example.translation,{exact:true}).waitFor();
    await fit();
    await page.reload();
    await detail.getByRole("heading", { name:first.word, exact:true }).waitFor();
    await page.goto("/wordbooks");
    await shelf.waitFor();
    console.log("PASS trial, topic, translation, add, answer, saved book and detail",slug);
  }
  await page.goto("/account");
  await page.getByLabel("邀请码",{exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:"AI 翻译",exact:true}).count(),0);
  await page.evaluate(async () => {
    const registration = await Promise.race([navigator.serviceWorker.ready, new Promise(resolve => setTimeout(resolve,10000))]);
    if (!registration?.active || !(await caches.match("/offline.html"))) throw Error("offline shell unavailable");
  });
  await context.setOffline(true);
  await page.goto("/app");
  await page.locator("body").filter({hasText:/离线|断网/}).waitFor();
  await context.setOffline(false);
  assert.deepEqual(errors,[]);
  console.log("PASS mobile layout, invite field and cached offline shell");
} catch (error) {
  console.error(new URL(page.url()).pathname, (await page.locator("body").innerText()).slice(0,480), errors.slice(0,3));
  throw error;
} finally {
  await browser.close();
}
