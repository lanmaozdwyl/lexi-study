import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildExampleHtml, reviewRoot } from "../scripts/build-example-review.mts";
import { pairExamples, readSources } from "../tools/example-review/data.mts";

assert.equal(process.argv.length, 4);
assert.equal(process.argv[2], "--root");
const root = await reviewRoot(process.argv[3]);
const file = join(root, "example-review.html");
assert.ok(await readFile(file, "utf8") === await buildExampleHtml(), "请用相同源码重新生成到全新目录");
const url = pathToFileURL(file).href;
const proof = await mkdtemp(join(root, "browser-"));
console.log("Evidence", proof);
const rows = pairExamples(await readSources());
const fullScope = "D01–D50 / S01–S50 / W01–W50";
const unexpected = [];
const samples = {};
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
assert.ok(process.env.LEXI_PWA_CHROME);
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME, headless: true,
  args: ["--disable-gpu", "--window-size=1440,1050"],
});

async function checkScope(page, expected, range) {
  assert.equal(await page.locator("#count").textContent(), expected.length + " 题");
  assert.equal(await page.locator("#range").textContent(), range);
  assert.deepEqual(await page.locator("article .number").allTextContents(), expected.map(row => row.code));
  assert.equal(await page.locator("#print").isDisabled(), !expected.length);
  assert.equal(await page.locator(".empty").isVisible(), !expected.length);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
}

async function checkCards(page) {
  const actual = await page.locator("article").evaluateAll(cards => cards.map(card => {
    const text = selector => card.querySelector(selector).textContent;
    const all = selector => [...card.querySelectorAll(selector)].map(node => node.textContent);
    return {
      code: text(".number"), word: text("h2 [lang]"), meaning: text(".meaning"),
      origin: text(".origin"), line: text(".line"), pair: all(".pair p"),
      marked: all("mark").map(s => s.toLowerCase()), notes: all(".notes div"),
      overflow: [...card.querySelectorAll("h2, .source, .pair p, .notes")].some(el => el.scrollWidth > el.clientWidth + 1),
    };
  }));
  assert.deepEqual(actual, rows.map(row => ({
    code: row.code, word: row.word, meaning: row.meaning, origin: row.title + " · " + row.unit,
    line: row.file + " · 第 " + row.line + " 行", pair: [row.context, row.second],
    marked: [row.word, row.word], notes: ["线索", "双解", "用法", "修改意见"], overflow: false,
  })));
}

async function printSample(page, name, expected, range) {
  await checkScope(page, expected, range);
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".controls").isVisible(), false);
  const pages = Math.ceil(expected.length / 2);
  assert.equal(await page.locator(".sheet").count(), pages);
  for (const [index, title] of (await page.locator(".print-head").allTextContents()).entries()) {
    assert.ok(title.includes("打印范围 " + expected.length + " 题 · " + range));
    assert.ok(title.endsWith("第 " + (index + 1) + " / " + pages + " 页"));
  }
  const pdf = await page.pdf({ path: join(proof, name + ".pdf"), preferCSSPageSize: true, displayHeaderFooter: false });
  assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, pages, name);
  samples[name] = { range, rows: expected };
  console.log("PDF", name, range, pages, "pages");
  await page.emulateMedia({ media: "screen" });
}

async function exercise(width) {
  const mobile = width < 500;
  const context = await browser.newContext({
    offline: true, hasTouch: mobile, isMobile: mobile, viewport: { width, height: mobile ? 844 : 980 },
  });
  context.setDefaultTimeout(6000);
  context.on("request", request => { if (request.url() !== url) unexpected.push(request.url()); });
  context.on("serviceworker", worker => unexpected.push(worker.url()));
  const page = await context.newPage();
  page.on("pageerror", error => unexpected.push(error.message));
  page.on("console", message => { if (message.type() === "error") unexpected.push(message.text()); });
  page.on("download", download => unexpected.push(download.suggestedFilename()));
  page.on("websocket", socket => unexpected.push(socket.url()));
  // Observe button activation without a system dialog. page.pdf exercises real print CSS separately.
  await page.addInitScript(() => {
    window.printCalls = 0;
    window.print = () => { window.printCalls++; };
  });
  await page.goto(url);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  const shot = name => page.screenshot({ path: join(proof, width + "-" + name + ".png") });
  const book = page.locator("#book");
  const topic = page.locator("#topic");
  const code = page.locator("#code");
  const clear = page.locator("#clear");
  const print = page.locator("#print");
  const activate = control => mobile ? control.tap() : control.press("Enter");
  await checkScope(page, rows, fullScope);
  await checkCards(page);
  assert.equal(await topic.locator("option").count(), 16);
  assert.ok(await page.locator("input,button,select").evaluateAll(nodes =>
    nodes.every(node => node.getBoundingClientRect().height >= 44)));
  await shot("all");

  if (!mobile) {
    for (const id of ["book", "topic", "code"]) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), id);
    }
    await page.keyboard.type("d5");
    await checkScope(page, [rows[4]], "D05");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    assert.ok(await print.evaluate(node => node === document.activeElement));
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Tab");
    assert.ok(await clear.evaluate(node => node === document.activeElement));
    await page.keyboard.press("Space");
    await checkScope(page, rows, fullScope);
    await printSample(page, "all", rows, fullScope);
  } else {
    await code.tap();
    await page.keyboard.type("W50");
    await checkScope(page, [rows[149]], "W50");
    await print.tap();
    await clear.tap();
  }
  assert.equal(await page.evaluate(() => window.printCalls), 1);

  for (const prefix of "DSW") {
    const subset = rows.filter(row => row.code.startsWith(prefix));
    await book.selectOption(prefix);
    const bookRange = prefix + "01–" + prefix + "50";
    await checkScope(page, subset, bookRange);
    if (!mobile && prefix === "S") await printSample(page, "campus", subset, bookRange);
    assert.equal(await topic.locator("option").count(), 6);
    for (const unit of new Set(subset.map(row => row.unit))) {
      await topic.selectOption(unit);
      const selected = subset.filter(row => row.unit === unit);
      assert.equal(selected.length, 10);
      const range = selected[0].code + "–" + selected.at(-1).code;
      await checkScope(page, selected, range);
      if (!mobile && selected[0].code === "W31") await printSample(page, "topic", selected, range);
    }
  }
  await code.fill(" d01 ");
  await checkScope(page, [], "无匹配题号");
  await shot("empty");
  await code.fill(" w50 ");
  await checkScope(page, [rows[149]], "W50");
  await shot("last");
  if (!mobile) await printSample(page, "last", [rows[149]], "W50");
  await activate(clear);
  await checkScope(page, rows, fullScope);
  await code.fill("05");
  const fifth = rows.filter(row => row.code.endsWith("05"));
  await checkScope(page, fifth, "D05 / S05 / W05");
  if (!mobile) await printSample(page, "fifth", fifth, "D05 / S05 / W05");
  for (const query of ["W51", "D00", "<&>", "D0x1"]) {
    await code.fill(query);
    await checkScope(page, [], "无匹配题号");
  }
  for (const id of ["D01", "S06", "W34"]) {
    const entry = rows.find(row => row.code === id);
    await code.fill(id);
    await checkScope(page, [entry], id);
    if (id === "S06") assert.match(entry.second, /tomorrow's seminar,/);
    if (id === "W34") assert.equal(entry.context.length, Math.max(...rows.map(row => row.context.length)));
    await page.locator("article").screenshot({ path: join(proof, width + "-" + id + ".png") });
  }
  await activate(page.locator("#back"));
  assert.ok(await book.evaluate(node => node === document.activeElement));
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.reload();
  await checkScope(page, rows, fullScope);
  assert.equal(page.url(), url);
  assert.equal(context.pages().length, 1);
  assert.deepEqual(await context.cookies(), []);
  assert.deepEqual(await page.evaluate(async () =>
    [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length]),
  [0, 0, 0, 0]);
  assert.deepEqual(unexpected, []);
  await context.close();
  console.log(width, mobile ? "touch" : "keyboard", "150 pairs, 15 topics, no overflow or unexpected requests/storage");
}

try {
  console.log("Chrome", browser.version(), "offline", url);
  for (const width of [320, 390, 1280]) await exercise(width);
  await writeFile(join(proof, "samples.json"), JSON.stringify(samples), { flag: "wx", mode: 0o600 });
} finally {
  await browser.close();
}
