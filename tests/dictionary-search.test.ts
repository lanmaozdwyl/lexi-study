import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  damerauLevenshtein,
  lookupExactToken,
  searchDictionary,
  type DictionaryHit,
  type DictionaryShardLoader,
  type EnShard,
  type ZhRow,
} from "../lib/dictionary-search.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import verbForms from "../content/verb-form-supplements.json" with { type: "json" };

const dictRoot = join(process.cwd(), "public", "dict");

const fsLoader: DictionaryShardLoader = {
  async loadEnShard(letter: string) {
    try {
      const raw = await readFile(join(dictRoot, "en", `${letter}.json`), "utf8");
      return JSON.parse(raw) as EnShard;
    } catch {
      return null;
    }
  },
  async loadZhBucket(bucket: string) {
    try {
      const raw = await readFile(join(dictRoot, "zh", `${bucket}.json`), "utf8");
      return JSON.parse(raw) as ZhRow[];
    } catch {
      return null;
    }
  },
};

test("searchDictionary supports exact, prefix, and inflected lemma lookup across shards", async () => {
  const exact = await searchDictionary("study", fsLoader);
  assert.ok(exact.length > 0);
  assert.equal(exact[0].word, "study");
  assert.equal(exact[0].matchType, "exact");

  const inflected = await searchDictionary("studied", fsLoader);
  const studyHit = inflected.find((h) => h.word === "study");
  assert.ok(studyHit, "studied should resolve to study");
  assert.match(studyHit.lemmaNote ?? "", /study/);

  const crossShard = await searchDictionary("went", fsLoader);
  assert.ok(crossShard.some((h) => h.word === "go"), "went should resolve cross-shard to go");

  const prefix = await searchDictionary("allocat", fsLoader);
  assert.ok(prefix.some((h) => h.word === "allocate"));
});

test("点词与搜索精确识别已审校的变形，前缀不会套用变形的专属词义", async () => {
  for (const { form, word, labels, meaning } of verbForms) {
    const query = " (“" + form.toUpperCase() + "!”) ";
    const hits = await searchDictionary(query, fsLoader);
    for (const hit of [await lookupExactToken(query, fsLoader), hits[0]]) {
      assert.equal(hit?.id, "dict-" + word, form);
      assert.equal(hit?.matchedForm, form);
      assert.equal(hit?.shortZh, meaning);
      assert.equal(hit?.lemmaNote, form + " → " + word + "（" + labels.join(" / ") + "）");
    }
    assert.deepEqual(hits.filter(hit => hit.matchedForm === form).map(hit => hit.word), [word]);
  }
  const prefix = (await searchDictionary("bad", fsLoader)).find(hit => hit.id === "dict-bid");
  assert.match(prefix?.shortZh ?? "", /出价/);
});

test("中文反查能找回练过的常用义，保留词头、读音与其他常见义项", async () => {
  for (const [word, ...terms] of [
    ["sow", "播种", "母猪"], ["reuse", "再次使用", "再利用"],
    ["rewind", "倒带", "重绕"], ["jet", "喷气式飞机", "喷嘴"],
    ["starter", "开胃菜", "起动机"], ["aquarium", "鱼缸", "水族馆"],
    ["faucet", "水龙头"], ["nectar", "花蜜"], ["underscore", "下划线字符"],
    ["Walkman", "磁带随身听"], ["Roman", "古罗马的"], ["Irish", "爱尔兰语"],
  ]) {
    const exact = await lookupExactToken(word, fsLoader);
    assert.ok(exact && exact.word === word, word);
    for (const term of terms) {
      const hit: DictionaryHit | undefined = (await searchDictionary(term, fsLoader)).find(h => h.id === exact.id);
      assert.equal(hit?.word, exact.word, term);
      assert.equal(hit?.phonetic, exact.phonetic, term);
      assert.ok(hit?.shortZh.includes(term), term);
    }
  }
});

test("点词和搜索只为明确的动词变形选择原形的动词义和读音", async () => {
  for (const [form, word, ipa, meaning] of [
    ["rewound", "rewind", "/ˌriːˈwaɪnd/", "倒带，倒回（录音或录像）"],
    ["tore", "tear", "/teə(r)/", "撕裂，撕破，扯开"],
    ["learnt", "learn", "/lɜːn/", "学习，学会，得知"],
    ["shone", "shine", "/ʃaɪn/", "发光，照耀，表现出色"],
    ["sown", "sow", "/səʊ/", "播种，散布"],
    ["reused", "reuse", "/ˌriːˈjuːz/", "再利用，重复使用"],
    ["overhauled", "overhaul", "/ˌəʊvəˈhɔːl/", "彻底检修，全面改革"],
    ["alloyed", "alloy", "/əˈlɔɪ/", "将金属与其他元素熔合"],
    ["merchandised", "merchandise", "/ˈmɜːtʃəndaɪz/", "推销，陈列促销"],
    ["cupping", "cup", "/kʌp/", "用手捧住，围成杯状"],
    ["rowed", "row", "/rəʊ/ 或 /raʊ/", "划船（读 /rəʊ/）；争吵（读 /raʊ/）"],
  ]) {
    const query = "“" + form.toUpperCase() + "!”";
    const results = await searchDictionary(query, fsLoader);
    for (const hit of [await lookupExactToken(query, fsLoader), results.find(h => h.id === "dict-" + word)]) {
      assert.equal(hit?.word, word);
      assert.equal(hit?.matchedForm, form);
      assert.equal(hit?.phonetic, ipa);
      assert.equal(hit?.shortZh, meaning);
      assert.ok(hit?.verbDefinition, form);
      assert.ok(hit?.lemmaNote?.startsWith(form + " → " + word), form);
    }
  }
  for (const query of ["sow", "sows"]) {
    for (const hit of [await lookupExactToken(query, fsLoader), (await searchDictionary(query, fsLoader))[0]]) {
      assert.equal(hit?.phonetic, "/səʊ/ 或 /saʊ/");
      assert.match(hit?.shortZh ?? "", /播种.*母猪/);
    }
  }
  assert.equal((await lookupExactToken("sowing", fsLoader))?.id, "dict-sowing");
  const breathless = await searchDictionary("winded", fsLoader);
  assert.equal(breathless[0].id, "dict-winded");
  assert.match(breathless[0].shortZh, /气喘吁吁/);
  assert.equal(breathless[0].phonetic, "/ˈwɪndɪd/");
  assert.ok(!breathless.some(hit => hit.id === "dict-wind" && hit.matchedForm === "winded"));
  assert.equal((await lookupExactToken("wound", fsLoader))?.id, "dict-wound");
});

test("查询不规则词形后，原词、多义词形和独立词头保留自己的释义与读音", async () => {
  for (const [query, word, ipa, meaning] of [
    ["rewind", "rewind", "/ˌriːˈwaɪnd/", "快退"],
    ["tear", "tear", "/teə(r)/ 或 /tɪə(r)/", "眼泪"],
    ["tears", "tear", "/teə(r)/ 或 /tɪə(r)/", "眼泪"],
    ["torn", "torn", "/tɔːn/", "左右为难"],
    ["tearing", "tearing", "/ˈteərɪŋ/ 或 /ˈtɪərɪŋ/", "流泪"],
    ["learned", "learned", "/lɜːnd/ 或 /ˈlɜːnɪd/", "博学"],
    ["wound", "wound", "/wuːnd/ 或 /waʊnd/", "伤口"],
  ]) {
    for (const hit of [await lookupExactToken(query, fsLoader), (await searchDictionary(query, fsLoader))[0]]) {
      assert.equal(hit?.word, word);
      assert.equal(hit?.phonetic, ipa);
      assert.ok(hit?.shortZh.includes(meaning), query);
      assert.equal(hit?.verbDefinition, undefined);
      assert.equal(hit?.matchedForm, query === word ? undefined : query);
    }
  }
});

test("前缀、未知词形标签和上游已变的读音不会被当作已审校的动词变形", async () => {
  const data: EnShard = {
    w: [["sow", "dict-sow", "/sau. sәu/", "播种，母猪", 254, 6893]],
    x: [["sown", "sow", "dict-sow", "过去分词"]],
  };
  const loader = { ...fsLoader, loadEnShard: async () => data };
  assert.match((await searchDictionary("sow", loader))[0].shortZh, /母猪/);
  data.x[0][3] = "词形变化";
  assert.match((await lookupExactToken("sown", loader))!.shortZh, /母猪/);
  data.x[0][3] = "过去分词";
  data.w[0][2] = "/new/";
  assert.equal((await lookupExactToken("sown", loader))?.phonetic, "/new/");
});

test("索引中的短标记不会挤掉正常的前缀或加载无关字典分片", async () => {
  for (const q of ["d", "dp", "i", "p", "pd", "r", "s", "t"]) {
    const requested: string[] = [];
    const loader = {
      ...fsLoader,
      async loadEnShard(letter: string) {
        requested.push(letter);
        return fsLoader.loadEnShard(letter);
      },
    };
    const hits = await searchDictionary(q, loader);
    assert.deepEqual(requested, [q[0]], q);
    assert.equal(hits[0]?.word.toLowerCase(), q);
    assert.ok(!hits.some(h => h.matchType === "lemma"), q);
  }
});

test("同一拼写的复数和动词分开列出时，两个入口都保留歧义，且不修改分片", async () => {
  const data: EnShard = {
    w: [["sow", "dict-sow", "/sau. sәu/", "播种，母猪", 254, 6893]],
    x: [["sows", "sow", "dict-sow", "复数"], ["sows", "sow", "dict-sow", "第三人称单数"]],
  };
  const loader = { ...fsLoader, loadEnShard: async () => data };
  for (const rows of [data.x, data.x.slice().reverse()]) {
    data.x = rows;
    const copy = structuredClone(data);
    for (const hit of [await lookupExactToken("sows", loader), (await searchDictionary("sows", loader))[0]]) {
      assert.equal(hit?.phonetic, "/səʊ/ 或 /saʊ/");
      assert.match(hit?.shortZh ?? "", /播种.*母猪/);
      assert.match(hit?.lemmaNote ?? "", /复数/);
      assert.match(hit?.lemmaNote ?? "", /第三人称单数/);
    }
    assert.deepEqual(data, copy);
  }
  data.w = [["rewind", "dict-rewind", "/ri:'waind/", "倒回", 2, 20177]];
  data.x = [["rewound", "rewind", "dict-rewind", "词形变化"]];
  const lemma = await lookupExactToken("rewind", loader);
  for (const hit of [await lookupExactToken("rewound", loader), (await searchDictionary("rewound", loader))[0]]) {
    assert.equal(hit?.shortZh, lemma?.shortZh);
    assert.equal(hit?.lemmaNote, "rewound → rewind（词形变化）");
  }
});

test("词典的精确词头和已有变形映射优先于补录", async () => {
  const data: EnShard = { w: [["bear", "dict-bear", "", "熊", 0, 1]], x: [] };
  const loader = { ...fsLoader, loadEnShard: async () => data };
  data.x.push(["borne", "bear", "dict-bear", "过去分词（承担）"]);
  for (const hit of [await lookupExactToken("borne", loader), (await searchDictionary("borne", loader))[0]]) {
    assert.equal(hit?.lemmaNote, "borne → bear（过去分词（承担））");
  }
  data.x = [];
  data.w.push(["borne", "dict-borne", "", "独立词头", 0, 3]);
  assert.equal((await lookupExactToken("borne", loader))?.id, "dict-borne");
  const hits = await searchDictionary("borne", loader);
  assert.equal(hits[0].id, "dict-borne");
  assert.ok(!hits.some(hit => hit.matchedForm === "borne"));
});

test("born 和 drunk 保留自己的词条，排除源索引中的错误标记", async () => {
  for (const [form, word] of [["born", "bear"], ["drunk", "drink"]]) {
    const hits = await searchDictionary(form, fsLoader);
    assert.equal(hits[0].id, "dict-" + form);
    assert.equal(hits.find(hit => hit.word === word)?.lemmaNote, form + " → " + word + "（过去分词）");
  }
  for (const [form, word] of [["borning", "born"], ["d", "born"], ["dp", "drunk"]]) {
    assert.notEqual((await lookupExactToken(form, fsLoader))?.word, word);
    assert.ok(!(await searchDictionary(form, fsLoader, { limit: 100 })).some(hit => hit.word === word && hit.matchedForm));
  }
});

test("searchDictionary supports spell-tolerance Damerau-Levenshtein matching", async () => {
  assert.equal(damerauLevenshtein("accomodation", "accommodation", 2), 1);
  assert.equal(damerauLevenshtein("recieve", "receive", 2), 1);

  const fuzzy = await searchDictionary("accomodation", fsLoader);
  assert.ok(fuzzy.some((h) => h.word === "accommodation"), "typo accomodation should suggest accommodation");
});

test("searchDictionary supports Chinese reverse lookup", async () => {
  const apple = await searchDictionary("苹果", fsLoader);
  assert.ok(apple.some((h) => h.word === "apple"), "Chinese 苹果 should return apple");

  const abandon = await searchDictionary("放弃", fsLoader);
  assert.ok(abandon.some((h) => h.word === "abandon" || h.word === "give up"), "Chinese 放弃 should match abandon");
});

test("lookupExactToken resolves sentence tokens and inflections, and search merges custom words", async () => {
  const tokenHit = await lookupExactToken("Allocation", fsLoader);
  assert.ok(tokenHit);
  assert.equal(tokenHit.word, "allocation");

  const inflectedToken = await lookupExactToken("allocating", fsLoader);
  assert.ok(inflectedToken);
  assert.equal(inflectedToken.word, "allocate");

  const tpl = await readFile(join(process.cwd(), "public/templates/wordbook-template.csv"), "utf8");
  const customBook = makeImportedBook("测试词书", "模板", previewWordbook(tpl).words, new Date().toISOString());
  const merged = await searchDictionary(customBook.words[0].word, fsLoader, { customWords: customBook.words });
  assert.ok(merged.some((h) => h.word === customBook.words[0].word));
});
