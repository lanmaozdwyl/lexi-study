import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync} from "node:fs";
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
  const faults=[], books=[];
  const pairs = JSON.parse(readFileSync("content/confusables.json","utf8"));
  const samples = pairs.flatMap(pair=>pair.words.flatMap(w=>w.examples.map(ex=>({...ex,word:w.word}))));
  page.on("request",req=>{
    if (/^\/catalog\/books\//.test(new URL(req.url()).pathname)) books.push(req.url());
  });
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
  const main=page.locator("main");
  const read=()=>page.evaluate(()=>localStorage.getItem("lexi-study-progress-v2"));
  const heading=name=>main.getByRole("heading",{name,exact:true});
  const pick=async({mistake=false,keyboard=false}={})=>{
    const question=main.getByRole("heading",{level:1}).filter({hasText:"___"});
    await question.waitFor();
    const text=await question.textContent();
    const ex=samples.find(s=>s.gap===text);
    assert.ok(ex,text);
    const pair=pairs.find(p=>p.words.some(w=>w.word===ex.word));
    const other=pair.words.find(w=>w.word!==ex.word).word;
    const choice=action(mistake?other:ex.word);
    assert.equal(await main.getByText(ex.zh,{exact:true}).count(),0);
    assert.equal(await main.getByRole("link",{name:other,exact:true}).count(),0);
    if(keyboard) await page.keyboard.press(await choice.locator("kbd").textContent());
    else await choice.click();
    await main.getByText(ex.zh,{exact:true}).waitFor();
    assert.equal(await choice.isDisabled(),true);
    assert.equal(await main.getByRole("link",{name:other,exact:true}).getAttribute("href"),"/words/dict-"+other);
    await main.getByText(mistake?"选了 "+other+"，这里用 "+ex.word:"答对了",{exact:true}).waitFor();
    return ex;
  };
  await go("/confusables");
  await action("混合练习 · 8 题").waitFor();
  await shot("confusable-library");
  await action("我的词 · 0 组").click();
  await action("查看全部词组").click();
  await page.evaluate(()=>{
    const at=new Date().toISOString();
    const record={attempts:1,correct:0,stage:0,mistaken:true,dueAt:at,lastAnsweredAt:at};
    localStorage.setItem("lexi-study-progress-v2",JSON.stringify({version:2,dailyGoal:15,activeWordbook:"official-cet6",
      words:{"dict-effect":record},activity:{},wordCollection:{"dict-raise":{favorite:{value:true,at}}}}));
    window.dispatchEvent(new Event("lexi-progress-change"));
  });
  const original=await read();
  await action("我的词 · 2 组").click();
  await action("混合练习 · 4 题").waitFor();
  assert.equal(await main.getByRole("button",{name:/^练习 /}).count(),2);
  await action("我的词 · 2 组").click();
  const search=main.getByRole("searchbox",{name:"筛选易混词"});
  await search.fill("噪声");
  await action("练习 affect / effect").waitFor();
  await search.fill("AFFECT");
  await action("练习 affect / effect").click();
  const first=await pick({mistake:true,keyboard:true});
  await page.keyboard.press("2");
  await shot("confusable-feedback");
  await page.keyboard.press("Enter");
  const second=await pick();
  assert.notEqual(first.word,second.word);
  await action("听原句").click();
  await page.waitForFunction(en=>window.spoken.includes(en),second.gap.replace("___",second.word));
  await action("查看结果").click();
  await heading("答对 1 / 2 题").waitFor();
  await main.getByRole("button",{name:/重组本轮原句/}).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await action("切换深浅色主题").click();
  await fit(390,818);
  await action("只练错题 · 1 题").click();
  const retry=await pick();
  assert.notEqual(retry.gap,first.gap);
  assert.equal(retry.word,first.word);
  await fit(390,818);
  await shot("confusable-retry");
  await action("查看结果").click();
  await heading("答对 1 / 1 题").waitFor();
  await action("返回词组").click();
  // Returning from a round focuses the title on the next animation frame.
  // Wait for that transfer before sending the clear keystroke to the input.
  await main.locator("h1:focus").waitFor();
  await fit(320,665);
  await search.fill("");
  await action("混合练习 · 8 题").waitFor();
  await action("近义辨析").click();
  await heading("近义辨析").waitFor();
  await shot("confusable-categories");
  await action("混合练习 · 8 题").click();
  const seen=new Set();
  for(let i=0;i<8;i++){
    const {word}=await pick();
    assert.ok(!seen.has(word));
    seen.add(word);
    await fit(320,665);
    await action(i===7?"查看结果":"下一题").click();
  }
  await action("下一批 · 4 组").click();
  assert.ok(!seen.has((await pick()).word));
  await action("返回词组").click();
  await page.getByRole("navigation",{name:"移动端导航"}).getByRole("link",{name:"工具"}).click();
  await main.getByRole("link",{name:"易混词辨析"}).click();
  await page.waitForURL("**/confusables");
  assert.deepEqual(books,[]);
  await go("/confusables?word=__proto__");
  await main.getByText(/还没有辨析题/).waitFor();
  assert.equal(await read(),original);
  await go("/words/dict-affect");
  await main.getByRole("link",{name:"辨析 affect / effect"}).click();
  await main.getByRole("region",{name:"语境选词"}).waitFor();
  await fit(390,800);
  await shot("confusable-question");
  await pick();
  await action("返回词组").click();
  await heading("易混词辨析").waitFor();
  await go("/words/dict-breath");
  await main.getByRole("link",{name:"辨析 breath / breathe"}).click();
  await main.getByRole("region",{name:"语境选词"}).waitFor();
  const firstBreath = await pick();
  await action("下一题").click();
  const secondBreath = await pick();
  assert.deepEqual(new Set([firstBreath.word, secondBreath.word]), new Set(["breath", "breathe"]));
  assert.equal(await read(),original);
  assert.deepEqual(faults,[]);
  console.log("PASS pair from dictionary, personal filter, 8 + next batch, new context for mistakes, bilingual feedback, local audio, sentence practice, 320/390/1280, unchanged progress");
} finally {
  await browser.close();
}
