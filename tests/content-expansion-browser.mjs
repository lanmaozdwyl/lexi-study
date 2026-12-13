// Use a disposable loopback build with the browser settings from docs/parallel/integration.md.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { previewWordbook } from "../lib/wordbook-import.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932"].includes(origin.port));
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const file = "workplace-50.csv";
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
try {
  const context = await browser.newContext({ baseURL: origin.origin, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(10000);
  const response = await context.request.get(`/wordbooks/${file}`);
  assert.equal(response.status(), 200);
  const bytes = await response.body();
  assert.deepEqual(bytes, await readFile(new URL(`../public/wordbooks/${file}`, import.meta.url)));
  const preview = previewWordbook(bytes.toString("utf8"), "csv");
  assert.deepEqual(preview.issues, []);
  assert.equal(preview.words.length, 50);

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Wait for the workspace client to initialise before dispatching the file change.
  const account = page.waitForResponse(response => new URL(response.url()).pathname === "/api/account");
  await page.goto("/wordbooks/import");
  assert.equal((await (await account).json()).account, null);
  const picker = page.getByLabel("选择 CSV 或 TSV 词表");
  await picker.setInputFiles({ name: file, mimeType: "text/csv", buffer: bytes });
  await page.getByText("50 个词全部通过格式校验").waitFor();
  await page.getByRole("button", { name: "检查全部 50 道题" }).click();
  const cards = page.locator(".import-preview-grid article");
  await cards.nth(49).waitFor();
  assert.deepEqual(await cards.locator(".preview-word").allTextContents(), preview.words.map(q => q.word));
  assert.deepEqual(await cards.locator(".preview-context").allTextContents(), preview.words.map(q => q.context));
  const choices = await cards.locator(".preview-choices span").allTextContents();
  assert.deepEqual(choices.map(text => text.slice(1)), preview.words.flatMap(q => q.choices));
  const answers = await cards.locator(".preview-choices .correct").allTextContents();
  assert.deepEqual(answers.map(text => text.slice(1)), preview.words.map(q => q.meaning));
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`);
  }
  // End at the preview. Do not accept the rights declaration or import into any account.
  assert.ok(await page.getByRole("button", { name: "生成词书并设为当前" }).isDisabled());
  await page.reload();
  await picker.waitFor({ state: "attached" });
  await page.getByText("自定义词书 0 / 10 本").waitFor();
  assert.equal(await cards.count(), 0);
  assert.deepEqual(errors, []);
  console.log(`Chrome ${browser.version()} passed: ${bytes.length} bytes, all 50 previews and 200 options, 320/390/1280px, no import.`);
} finally {
  await browser.close();
}
