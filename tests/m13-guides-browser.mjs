import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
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
  const go = path=>page.goto(path,{waitUntil:"domcontentloaded"});
  const action = name=>page.getByRole("button",{name,exact:true});
  const fit = async(width,height) => {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
  };
  await go("/words/dict-natural");
  await page.getByRole("heading",{name:"natural",exact:true}).waitFor();
  await page.getByText("形容词",{exact:true}).first().waitFor();
  await page.getByText("自然光",{exact:true}).waitFor();
  await page.getByText("这片天然湖泊是许多水鸟的家园。",{exact:true}).waitFor();
  const definition = page.getByText(/existing in nature/).first();
  await page.getByText("查阅词典释义",{exact:true}).click();
  await definition.waitFor();
  assert.ok(!(await page.locator("main").innerText()).includes("白痴"));
  const original = await page.evaluate(()=>localStorage.getItem("lexi-study-progress-v2"));
  await action("朗读搭配 natural light").click();
  await page.waitForFunction(()=>window.spoken.includes("natural light"));
  await shot("guide-natural");
  const search = page.getByRole("searchbox",{name:"搜索词汇"});
  const match = (word,meaning)=>page.getByRole("option").filter({hasText:word}).filter({hasText:meaning}).first();
  await search.fill("affordable");
  await match("affordable","负担得起的").waitFor();
  await search.fill("项目");
  await match("project","工程").waitFor();
  if (!live) {
    await search.fill("倒带");
    await match("rewind","倒带").waitFor();
    await search.fill("sown");
    const verb = match("sown → sow","播种");
    const result = await verb.innerText();
    assert.ok(result.includes("/səʊ/") && !/母猪|saʊ/.test(result), result);
    await verb.getByRole("button",{name:"朗读 sow",exact:true}).click();
    await page.waitForFunction(()=>window.spoken.at(-1)==="sew");
    await search.fill("sows");
    const both = await match("sows → sow","母猪").innerText();
    assert.ok(both.includes("/səʊ/ 或 /saʊ/"), both);
  }
  await page.keyboard.press("Escape");
  await action("切换深浅色主题").click();
  await go("/words/dict-account-for");
  await page.getByText("短语动词",{exact:true}).first().waitFor();
  await action("朗读搭配 account for half the total").waitFor();
  await fit(390,820);
  await shot("guide-account-for");
  await fit(320,680);
  await go("/study/dict-natural");
  const question=page.getByRole("region",{name:"练习 natural",exact:true});
  await question.getByText("形容词",{exact:true}).waitFor();
  assert.equal(await question.getByText(/natural light/).count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem("lexi-study-progress-v2")),original);
  await question.locator(".answer-option").filter({hasText:"天然的"}).click();
  await question.locator(".feedback-good").waitFor();
  await question.getByText("词义与用法",{exact:true}).click();
  await question.getByText("natural light",{exact:true}).first().waitFor();
  await fit(320,670);
  assert.deepEqual(faults,[]);
  console.log("PASS corrected bilingual search and word details, spoken collocation, post-answer hint, dark phone and guest isolation");
} finally {
  await browser.close();
}
