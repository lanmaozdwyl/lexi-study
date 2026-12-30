import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
const {chromium} = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const live = origin.origin === "https://cizhou-ag3.pages.dev" && process.env.LEXI_PUBLIC_READONLY === "1";
assert.ok(live || origin.hostname === "127.0.0.1");
const shots = process.env.LEXI_SHOTS_DIR;
const browser = await chromium.launch({executablePath:process.env.LEXI_PWA_CHROME,headless:true});
try {
  const ctx = await browser.newContext({baseURL:origin.origin, viewport:{width:1280,height:880},serviceWorkers:"block"});
  ctx.setDefaultTimeout(live ? 44000 : 13000);
  await ctx.addInitScript(() => {
    const voice = {name:"Test",lang:"en-US",localService:true,default:true};
    window.spoken = [];
    Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{
      getVoices:()=>[voice],
      speak: utterance=>{
        window.spoken.push(utterance.text);
        utterance.onstart?.();
        setTimeout(()=>utterance.onend?.(),30);
      },
      cancel:()=>{},addEventListener:()=>{},removeEventListener:()=>{},
    }});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class { constructor(text) {this.text=text;} }});
  });
  const page = await ctx.newPage();
  const faults=[];
  page.on("pageerror",e=>faults.push(e.message.slice(0,160)));
  page.on("request",r=>{
    const u=new URL(r.url());
    if (r.method()!=="GET" && r.method()!=="HEAD" || u.protocol==="https:" && u.origin!==origin.origin) faults.push(r.method()+" "+u.pathname);
  });
  async function shot(name) {
    if (!shots) return;
    mkdirSync(shots,{recursive:true});
    await page.screenshot({path:join(shots,name+".png"), animations:"disabled"});
  }
  const dialog = page.getByRole("dialog",{name:"把词块排成原句"});
  const bank = dialog.getByRole("group",{name:"待选词块"});
  const answer = dialog.getByRole("group",{name:"已排词块"});
  const action = name=>page.getByRole("button",{name,exact:typeof name==="string"});
  const snapshot = () => page.evaluate(()=>localStorage.getItem("lexi-study-progress-v2"));
  const tile = token=>bank.getByRole("button",{name:token,exact:true,disabled:false}).first();
  const fit = async(width,height) => {
    await page.setViewportSize({width,height});
    assert.ok(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth+1 && d.getBoundingClientRect().right <= innerWidth));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  await page.goto("/words/dict-international",{waitUntil:"domcontentloaded"});
  await page.getByText("1 / 4",{exact:true}).waitFor();
  const initial=await snapshot();
  const open=action(/^原句重组/);
  await open.click();
  await dialog.waitFor();
  const expected="International problems must be solved by diplomacy, not war.".split(" ");
  assert.equal(await bank.locator("button").count(),expected.length);
  await action("听原句").click();
  assert.equal(await page.evaluate(()=>window.spoken.at(-1)),expected.join(" "));
  await tile(expected[0]).click();
  await tile(expected[1]).click();
  await action("撤回").click();
  assert.equal(await answer.locator("button").count(),1);
  await answer.locator("button").first().click();
  await tile(expected[0]).click();
  for (const t of [expected[2],expected[1],...expected.slice(3)]) await tile(t).click();
  await action("检查语序").click();
  await page.getByText(/第 2 个词和原句不同/).waitFor();
  await shot("sentence-error-light");
  await action("从这里重排").click();
  assert.equal(await answer.locator("button").count(),1);
  await action("提示下一词").click();
  assert.deepEqual(await answer.locator("button").allTextContents(),expected.slice(0,2));
  for (const token of expected.slice(2)) {
    await page.keyboard.press(await tile(token).getAttribute("aria-keyshortcuts"));
  }
  await page.keyboard.press("Enter");
  await page.getByText("语序正确，已还原原句",{exact:true}).waitFor();
  await action("下一句").click();
  await fit(320,590);
  await shot("sentence-phone");
  await fit(390,780);
  await action("查看原句").click();
  await action("下一句").click();
  await action("查看原句").click();
  await action("下一句").click();
  await action("查看原句").click();
  await action("查看拼句结果").click();
  await page.getByText(/独立还原 0 句 · 提示或纠正后完成 1 句 · 查看原句 3 句/).waitFor();
  await action("只练这 4 句").click();
  await dialog.waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"hidden"});
  await page.setViewportSize({width:1280,height:880});
  await action("切换深浅色主题").click();
  await open.click();
  await tile(expected[0]).click();
  await tile(expected[1]).click();
  await shot("sentence-dark");
  await action("退出拼句").click();
  assert.equal(await snapshot(),initial);
  await page.goto("/study/dict-international",{waitUntil:"domcontentloaded"});
  const choice = page.locator(".answer-option");
  await choice.first().waitFor();
  assert.equal(await action("练习拼句").count(),0);
  // Pick a known incorrect option in the disposable guest profile.
  const target = JSON.parse(readFileSync("public/catalog/books/official-cet4.json","utf8")).words.find(row=>row[0]==="dict-international");
  assert.ok(target);
  const wrong = choice.filter({hasNotText:/国际/}).first();
  await wrong.click();
  await page.locator(".feedback-review").waitFor();
  const after=await snapshot();
  await page.getByText("词义与用法", { exact: true }).click();
  await action("练习拼句").click();
  await dialog.waitFor();
  for (const t of expected) await tile(t).click();
  await action("检查语序").click();
  await page.getByText("语序正确，独立完成",{exact:true}).waitFor();
  await action("查看拼句结果").click();
  await page.getByRole("heading",{name:"全部独立还原了"}).waitFor();
  await action("回到原页").click();
  assert.equal(await snapshot(),after);
  await action("查看本轮结果").click();
  await action("本轮拼句").click();
  await dialog.waitFor();
  await action("退出拼句").click();
  await page.goto("/mistakes",{waitUntil:"domcontentloaded"});
  await action("用错词拼句").click();
  await dialog.waitFor();
  await action("退出拼句").click();
  assert.equal(await snapshot(),after);
  assert.deepEqual(faults,[]);
  console.log("PASS sentence order: active examples, speech, hint, prefix recovery, keyboard, repeat, 320/390/1280, study + mistakes, unchanged formal record");
} finally {
  await browser.close();
}
