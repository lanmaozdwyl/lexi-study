// Fresh local guests only. No real model, account or external service.
import assert from "node:assert/strict";
import { cet4, formattedCount } from "./fixtures/deck-counts.mjs";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const ctx = await browser.newContext({
  baseURL: origin.origin, serviceWorkers: "block", viewport: { width: 390, height: 844 },
});
const errors = [];
try {
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin
    ? route.continue() : route.abort());
  const dialog = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  const field = dialog.getByRole("textbox", { name: "向伴学小人提问" });
  const open = page.getByRole("button", { name: /打开伴学小人/ });
  const card = page.locator(".question-card:visible");
  const close = () => dialog.getByRole("button", { name: "关闭问答弹窗" }).click();
  async function ask(question, expected) {
    const answers = dialog.locator("[aria-live=polite] > div").filter({ hasText: "词典速答" }).locator("p");
    const index = await answers.count();
    await field.fill(question);
    await field.press("Enter");
    const reply = await answers.nth(index).innerText();
    assert.match(reply, expected);
    return reply;
  }

  await page.goto("/study");
  await card.getByRole("heading", { name: "movement", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /student/), /社会运动/);
  assert.doesNotMatch(await ask("为什么？", /______/), /社会运动/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "社会运动" }).click();
  await card.getByText("听说你儿子参加了学生运动。", { exact: true }).waitFor();
  await open.click();
  await ask("这里的 movement 怎么理解？", /student movement.*社会运动/);
  await ask("为什么？", /took part in/);
  await ask("再简单一点", /社会运动/);
  const first = await ask("再举个例子", /movement.*\n.*运动/);
  assert.notEqual(first, await ask("还有呢？", /movement.*\n.*运动/));
  await ask("把整句话翻译成中文", /听说你儿子参加了学生运动/);
  await close();
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await card.getByRole("heading", { name: "wave", exact: true }).waitFor();
  await open.click();
  await ask("给点提示", /of fear/);
  assert.doesNotMatch(await dialog.innerText(), /movement|学生运动/);
  await close();

  // A hidden spelling card gets a clue without a headword, example or link.
  await page.evaluate(() => localStorage.setItem("lexi-study-exercise-mode-v1", "spell"));
  await page.goto("/study");
  await page.getByRole("textbox", { name: "输入目标英文单词" }).waitFor();
  await open.click();
  await ask("给我一点提示", /拼写/);
  assert.doesNotMatch(await dialog.innerText(), /\bwave\b|of fear/i);
  assert.equal(await dialog.locator('a[href*="dict-wave"]').count(), 0);
  await close();

  // Seed one due record. Exit the unanswered card and switch through the
  // dashboard, so a second fixture cannot mask lost progress on a book change.
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem("lexi-study-exercise-mode-v1", "context");
    localStorage.setItem("lexi-study-progress-v2", JSON.stringify({
      version: 2, dailyGoal: 1, activeWordbook: "official-zk", activity: {}, words: {
        "dict-address": { attempts: 1, correct: 1, stage: 1, mistaken: false,
          dueAt: new Date(now - 60000).toISOString(), lastAnsweredAt: new Date(now - 86400000).toISOString() },
      },
    }));
  });
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  const review = async () => {
    await page.goto("/study?mode=review");
    await card.getByRole("heading", { name: "address", exact: true }).waitFor();
  };
  await review();
  assert.match(await card.innerText(), /name and address/);
  const before = await progress();
  await page.getByRole("link", { name: "退出本轮", exact: true }).click();
  await page.getByRole("button", { name: "切换词书", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "切换词书" });
  await drawer.getByRole("button", { name: /大学英语四级/ }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")).activeWordbook === "official-cet4");
  await review();
  assert.deepEqual((await progress()).words, before.words);
  assert.match(await card.innerText(), /address the delay/);
  await open.click();
  await ask("这里的 address 怎么理解？", /着手处理/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "着手处理" }).click();
  await card.locator(".feedback-good").waitFor();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")).words["dict-address"].attempts === 2);
  const record = (await progress()).words;
  assert.deepEqual(Object.keys(record), ["dict-address"]);
  assert.equal(record["dict-address"].correct, 2);
  await page.goto("/app");
  await page.getByRole("region", { name: "学习主看板" }).getByText(`1 / ${formattedCount(cet4)} 词`, { exact: true }).waitFor();
  assert.deepEqual((await progress()).words, record);

  // Check the higher-level verb, its clue and its extra example against
  // the same sentence the learner actually sees in the review queue.
  await page.evaluate(() => {
    const key = "lexi-study-progress-v2";
    const snapshot = JSON.parse(localStorage.getItem(key));
    snapshot.activeWordbook = "official-ielts";
    snapshot.words = { "dict-present": {
      ...snapshot.words["dict-address"], dueAt: new Date(Date.now() - 60000).toISOString(),
    } };
    localStorage.setItem(key, JSON.stringify(snapshot));
  });
  await page.goto("/study?mode=review");
  await card.getByRole("heading", { name: "present", exact: true }).waitFor();
  assert.match(await card.innerText(), /present their findings/);
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /will/), /汇报|目前的/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "展示，汇报" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /present its design/);
  await ask("把整句话翻译成中文", /学生们将在会议上汇报研究结果/);
  await close();

  // Speak to the companion on a third-batch sentence with two follow-ups.
  // A previous answer or a second example must not change the translation.
  await page.goto("/study/dict-embark");
  await card.getByRole("heading", { name: "embark", exact: true }).waitFor();
  assert.match(await card.innerText(), /journey across the desert/);
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /on a journey/), /踏上|复仇/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "踏上" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /embark on a walking tour/);
  await ask("还有呢？", /embark on a new project/);
  await ask("把整句话翻译成中文", /横穿沙漠/);
  await close();

  await page.goto("/study/dict-prey");
  await card.getByRole("heading", { name: "prey", exact: true }).waitFor();
  assert.match(await card.innerText(), /fox waited quietly/);
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /waited quietly/), /猎物/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "猎物" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /owl watched its prey/);
  await ask("还有呢？", /rabbit can become prey/);
  await ask("把整句话翻译成中文", /狐狸静静地等着猎物出现/);
  await close();

  await page.goto("/study/dict-pitch");
  await card.getByRole("heading", { name: "pitch", exact: true }).waitFor();
  assert.match(await card.innerText(), /pitch the tent/);
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /a place.*the tent/), /搭起|支起/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "搭起" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /pitch our tent beside the lake/);
  await ask("还有呢？", /pitch a tent on this patch of grass/);
  await ask("把整句话翻译成中文", /他们在找一个可以搭帐篷的地方/);
  assert.doesNotMatch(await ask("conducted", /conducted → conduct.*kənˈdʌkt/), /ˈkɒndʌkt|行为/);
  await ask("rowed 的例句", /row across the lake[\s\S]*row about parking/);
  await close();

  await page.goto("/study/dict-deficit");
  await card.getByRole("heading", { name: "deficit", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /spent.*earned/), /赤字|亏空/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "赤字" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /ended the year with a small deficit/);
  await ask("还有呢？", /theatre's budget deficit/);
  await ask("把整句话翻译成中文", /俱乐部支出超过收入/);
  await close();

  await page.goto("/study/dict-delegate");
  await card.getByRole("heading", { name: "delegate", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /was elected/), /代表|委派/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "代表" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /sent a delegate to the school council/);
  await ask("还有呢？", /delegate from Kenya/);
  await ask("把整句话翻译成中文", /同学们信任他，选他当了代表/);
  await close();

  await page.goto("/study/dict-cause");
  await card.getByRole("heading", { name: "cause", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /raised money/), /事业|奋斗目标/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "事业，奋斗目标" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /the cause of peace/);
  await ask("还有呢？", /donations for a good cause/);
  await ask("把整句话翻译成中文", /他们为推动教育平等筹集资金/);
  assert.doesNotMatch(await ask("documenting", /documenting → document.*ˈdɒkjəment/), /ˈdɒkjəmənt|文件，文档/);
  await ask("fermenting 的例句", /dough to ferment[\s\S]*food particles ferment/);
  await close();

  await page.goto("/study/dict-slice");
  await card.getByRole("heading", { name: "slice", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /thin rounds.*黄瓜/), /切成片/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "切，切成片" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /slice the bread for our sandwiches/);
  await ask("还有呢？", /slice the pears/);
  await ask("把整句话翻译成中文", /请把这根黄瓜切成薄薄的圆片/);
  await ask("borne", /borne → bear.*beə[\s\S]*费用由主办方承担/);
  assert.doesNotMatch(await ask("founds 的例句", /founds a village school[\s\S]*founds a small company/), /found out/);
  await close();

  await page.goto("/study/dict-declare");
  await card.getByRole("heading", { name: "declare", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /customs officer.*免税限额/), /申报/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "申报" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /declare these gifts at customs/);
  await ask("还有呢？", /declare all fresh fruit on arrival/);
  await ask("把整句话翻译成中文", /海关人员问我们有没有东西要申报/);
  await close();

  await page.goto("/study/dict-hover");
  await card.getByRole("heading", { name: "hover", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /蜂鸟/), /悬停|盘旋/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "悬停，盘旋" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /dragonfly paused to hover/);
  await ask("还有呢？", /rescue helicopter began to hover/);
  await ask("把整句话翻译成中文", /蜂鸟能悬停在花朵上方/);
  await close();

  await page.goto("/study/dict-graphic");
  await card.getByRole("heading", { name: "graphic", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /novels.*对白气泡/), /图画的|图像的/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "图画的，图像的" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /turned her diary into a graphic novel/);
  await ask("还有呢？", /a graphic novel about space travel/);
  await ask("把整句话翻译成中文", /我们图书馆有一层书架摆满了图像小说/);
  await ask("documented", /documented .*ˈdɒkjəmentɪd[\s\S]*有据可查/);
  await ask("articulating 的例句", /articulate my concerns[\s\S]*articulate each syllable/);
  await close();

  await page.goto("/study/dict-company");
  await card.getByRole("heading", { name: "company", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /employees.*engineers/), /公司，企业/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "公司，企业" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /small solar company near the harbor/);
  await ask("还有呢？", /shipping company delivers fresh seafood/);
  await ask("把整句话翻译成中文", /这个公司三分之二的雇员是工程师/);
  await close();

  // The base noun and the advanced verb share the same progress ID.
  await page.goto("/study/dict-book");
  await card.getByRole("heading", { name: "book", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /she had ever read/), /书籍|预订|座位/);
  await close();
  await card.locator(".answer-option").filter({ hasText: "书，书籍" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /borrowed a book about whales/);
  await ask("还有呢？", /pressed flower fell out of my old book/);
  await ask("把整句话翻译成中文", /这是她读过的最有趣的书/);
  await close();

  await page.goto("/study/dict-dodge");
  await card.getByRole("heading", { name: "dodge", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /final score/), /回避|避开|\bdodge\b/i);
  await close();
  await card.locator(".answer-option").filter({ hasText: "回避，避开" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /dodge questions by changing the subject/);
  await ask("还有呢？", /dodge the issue of rent/);
  await ask("把整句话翻译成中文", /教练试图回避一个关于最终比分的问题/);
  await close();

  await page.goto("/study/dict-jelly");
  await card.getByRole("heading", { name: "jelly", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /grape.*颤动/), /果冻|果酱|\bjelly\b/i);
  await close();
  await card.locator(".answer-option").filter({ hasText: "果酱，果冻" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /purple jelly wobbled/);
  await ask("还有呢？", /jelly into little star-shaped moulds/);
  await ask("把整句话翻译成中文", /我最喜欢葡萄果冻/);
  await close();

  await page.goto("/study/dict-skim");
  await card.getByRole("heading", { name: "skim", exact: true }).waitFor();
  await open.click();
  assert.doesNotMatch(await ask("给我一点提示", /because.*成分/), /脱脂|\bskim\b/i);
  await close();
  await card.locator(".answer-option").filter({ hasText: "脱脂的" }).click();
  await card.locator(".feedback-good").waitFor();
  await open.click();
  await ask("再举个例子", /morning coffee with skim milk/);
  await ask("还有呢？", /a cup of skim milk/);
  await ask("把整句话翻译成中文", /几乎不含脂肪/);
  await close();

  for (const [slug, label, reading] of [
    ["this", "this", "/ðɪs/"], ["effort", "effort", "/ˈefət/"], ["haven", "haven", "/ˈheɪvən/"],
    ["phd", "PhD", "/ˌpiː eɪtʃ ˈdiː/"], ["aged", "aged", "/eɪdʒd/"],
    ["reservior", "reservoir", "/ˈrezəvwɑː/"],
    ["theatre", "theatre", "/ˈθɪətə/"], ["attribute", "attribute", "/əˈtrɪbjuːt/"],
    ["draft", "draft", "/drɑːft/"], ["documented", "documented", "/ˈdɒkjəmentɪd/"],
    ["articulate", "articulate", "/ɑːˈtɪkjələt/"],
    ["dream", "dream", "/driːm/"],
    ["goodwill", "goodwill", "/ɡʊdˈwɪl/"],
    ["ninth", "ninth", "/naɪnθ/"], ["chant", "chant", "/tʃɑːnt/"],
    ["glasshouse", "glasshouse", "/ˈɡlɑːshaʊs/"],
    ["kilogram", "kilogram", "/ˈkɪləɡræm/"], ["ape", "ape", "/eɪp/"], ["allergy", "allergy", "/ˈælədʒi/"],
    ["irish", "Irish", "/ˈaɪrɪʃ/"], ["walkman", "Walkman", "/ˈwɔːkmən/"],
    ["elaborate", "elaborate", "/ɪˈlæbərət/"], ["refund", "refund", "/ˈriːfʌnd/"],
  ]) {
    await page.goto("/words/dict-" + slug);
    await page.getByRole("heading", { name: label, exact: true, level: 1 }).waitFor();
    await page.getByText(reading, { exact: true }).first().waitFor();
  }
  // The second example uses refund as a verb. Returning to the first
  // example must restore the noun and its first-syllable stress.
  await page.getByRole("button", { name: "第 2 条例句" }).click();
  await page.getByText("/rɪˈfʌnd/", { exact: true }).first().waitFor();
  await page.getByText("我想知道你们是否会退还全部货款。", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "第 1 条例句" }).click();
  await page.getByText("/ˈriːfʌnd/", { exact: true }).first().waitFor();
  await page.getByText("这张火车票能退款吗？", { exact: true }).first().waitFor();
  for (const [word, index, reading, zh] of [
    ["apple", 4, "/ˈæpl/", "那只小狗是我爷爷的心肝宝贝。"],
    ["apple", 1, "/ˈæpl/", "她在午餐盒里放了一个青苹果。"],
    ["sow", 2, "/saʊ/", "小猪们挤在母猪身边取暖。"],
    ["sow", 1, "/səʊ/", "最后一场霜冻过后，我们就可以播种了。"],
    ["duplicate", 2, "/ˈdjuːplɪkeɪt/", "编辑文件前请先复制一份。"],
    ["winded", 4, "/ˈwɪndɪd/", "汤姆跑不了多远就会气喘吁吁。"],
    ["f", 2, "/ef/", "函数 f 在集合 X 上的取值全为零。"],
    ["f", 3, "/ef/", "字母 f 排在 e 和 g 之间。"],
    ["f", 4, "/ef/", "请用左手食指按下 f 键。"],
    ["f", 1, "/ef/", "在空格里写一个小写字母 f。"],
    ["minute", 3, "/maɪˈnjuːt/", "珠宝匠发现宝石里有一道细微的裂纹。"],
    ["minute", 1, "/ˈmɪnɪt/", "请等一分钟，我去拿你的钥匙。"],
    ["including", 2, "/ɪnˈkluːdɪŋ/", "十及十以内的数字最好拼写出来。"],
    ["supposed", 2, "/səˈpəʊzd/", "我刚想起来本来应该买一条面包的。"],
    ["torn", 2, "/tɔːn/", "那栋旧楼要是拆了，谁也不会为它掉眼泪。"],
    ["lying", 3, "/ˈlaɪɪŋ/", "她试图改掉孩子说谎的习惯。"],
    ["provided", 2, "/prəˈvaɪdɪd/", "只要你下周还，我就把这本书借给你。"],
    ["drunk", 3, "/drʌŋk/", "我们到达小屋时，水已经喝光了。"],
    ["bear", 2, "/beə/", "我们在河对岸看见了一只棕熊。"],
    ["cup", 3, "/kʌp/", "终场哨声响起后，队长举起了奖杯。"],
    ["impact", 4, "/ɪmˈpækt/", "这些新模块无疑会影响首页的加载速度。"],
    ["compliment", 2, "/ˈkɒmplɪment/", "我想夸夸她的演讲讲得很清楚。"],
    ["compliment", 3, "/ˈkɒmplɪmənt/", "他把她的话当作赞美。"],
    ["estimated", 3, "/ˈestɪmeɪtɪd/", "屏幕上显示着预计到达时间。"],
    ["pitched", 2, "/pɪtʃt/", "我失去平衡，一头栽进了淤泥里。"],
    ["articulate", 3, "/ɑːˈtɪkjəleɪt/", "这次谈话帮我说清了自己的顾虑。"],
    ["articulate", 1, "/ɑːˈtɪkjələt/", "他有时很难把自己的观点说清楚。"],
    ["incensed", 3, "/ˈɪnsenst/", "仪式开始时，神父向祭坛奉香。"],
    ["incensed", 2, "/ɪnˈsenst/", "突然涨租激怒了邻居们。"],
    ["surveying", 2, "/sɜːˈveɪɪŋ/", "常规的测量规则在这里并不适用。"],
    ["document", 3, "/ˈdɒkjəment/", "请用照片记录修复的每个阶段。"],
    ["haven", 3, "/ˈheɪvən/", "这片湿地是候鸟的安全栖息地。"],
    ["bow", 2, "/baʊ/", "那女孩笨拙地鞠了一躬。"],
    ["bow", 4, "/bəʊ/", "汤姆正在找人给他的小提琴弓换弓毛。"],
    ["close", 4, "/kləʊz/", "离开后请把门关上。"],
    ["close", 1, "/kləʊs/", "快十点了，我们也该睡觉了。"],
    ["learned", 1, "/lɜːnd/", "玛雅跟舅舅学会了怎么修补自行车内胎。"],
    ["abstract", 1, "/ˈæbstrækt/", "小孩子起初往往很难理解像公平这样抽象的概念。"],
  ]) {
    if (!page.url().endsWith("/words/dict-" + word)) await page.goto("/words/dict-" + word);
    await page.getByRole("heading", { name: word, exact: true, level: 1 }).waitFor();
    await page.getByRole("button", { name: "第 " + index + " 条例句" }).click();
    await page.getByText(reading, { exact: true }).first().waitFor();
    await page.getByText(zh, { exact: true }).first().waitFor();
  }
  assert.deepEqual(errors, []);
  console.log("PASS M21 hints, translation, two follow-ups, hidden spelling, shared progress, names and pronunciation");
} finally {
  await ctx.close();
  await browser.close();
}
