import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { auditContextSenses } from "../scripts/audit-context-senses.mts";
import { contextSense, fitsStudyExample, studyExamples } from "../lib/context-senses.ts";
import { lookupExactToken, searchDictionary, type DictionaryShardLoader } from "../lib/dictionary-search.ts";
import { entryShardOf, officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, dictEntryToWordItem, learnerEntry, practiceExample, type DictEntry } from "../lib/question-builder.ts";
import { maskWordInSentence } from "../lib/study-modes.ts";
import { dictationDeck } from "../lib/sentence-dictation.ts";
import type { SentencePrompt } from "../lib/sentence-practice.ts";
import { displayPhonetic, wordHref } from "../lib/learner-gloss.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL("../public/" + path, import.meta.url), "utf8"));
const entry = (id: string): DictEntry => read("dict/entries/" + entryShardOf(id) + ".json")[id];
const loader: DictionaryShardLoader = {
  loadEnShard: async letter => read("dict/en/" + letter + ".json"),
  loadZhBucket: async bucket => read("dict/zh/" + bucket + ".json"),
};

test("独立变形词的四条例句各自选音，查词保留所有读音，默认练习使用首例", () => {
  for (const word of [
    "leading", "closer", "wound", "bowed", "bowing", "rows", "rowing", "contents", "subjects",
    "records", "imports", "contracts", "contracting", "used", "tearing", "does", "could", "led", "reading",
    "learned",
  ]) {
    const id = "dict-" + word;
    const detail = learnerEntry(entry(id));
    const card = dictEntryToWordItem(detail);
    assert.equal(detail.examples.length, 4, id);
    const readings = detail.examples.map(({ en, zh, id: source }, i) => {
      const sense = contextSense(id, en, source);
      assert.ok(sense?.phonetic && zh, en);
      assert.deepEqual(contextSense(id, en), sense, en);
      const selected = practiceExample(detail, null, String(i + 1));
      assert.equal(selected?.context, en);
      assert.equal(selected?.contextZh, zh);
      assert.equal(selected?.tatoebaId, source);
      assert.equal(selected?.phonetic, sense.phonetic);
      assert.equal(selected?.choices[selected.answerIndex], sense.meaning);
      if (i === 0) {
        assert.equal(card.phonetic, sense.phonetic);
        assert.equal(card.meaning, sense.meaning);
        assert.equal(card.context, en);
      }
      return sense.phonetic;
    });
    assert.deepEqual(new Set(readings), new Set(detail.phonetic.split(" 或 ")), id);
    assert.ok(new Set(readings).size > 1);
  }
});

test("独立变形词从点词、搜索进入逐句练习时保留自身编号与读音", async () => {
  const words = [
    "graduated rejected combined combining discounted discounting entrancing abstracted rewriting rewrote",
    "protesting converted segmented compounded transplanted compressed inclined extracted updated updating",
    "upgraded upgrading implanted recalled incensed constructed insulting compacted delegated convicted",
    "surveying surveyed impacted initiated initiating documented appropriated fermented perverted tormented articulated",
    "living closed closing winding deserted contented produced producing subjected projected projecting",
    "recorded recording presented conducting increased increasing decreased decreasing exported exporting imported",
    "importing permitted conflicted conflicting contested suspected contracted addressed contrasting perfected alternating",
    "estimated associated separated separating housing abused transferred discarded pitched pitching running",
    "being thought thinking found finding working left feeling beginning turning provided",
    "ending hearing writing interesting standing understanding spoken remains remaining building drawing",
    "landing broken shopping pleased missing regarding fishing heating farming married drunk",
    "mistaken promising painting printing smoking wounded setting celebrated sailing daring spelling",
    "bared baring cupped signed signing slicing sliced drinking bearing learned learning shining got dreaming winded",
  ].join(" ").split(" ");
  const combined: SentencePrompt[] = [];
  for (const word of words) {
    const id = "dict-" + word;
    const raw = entry(id);
    const detail = learnerEntry(raw);
    const search = (await searchDictionary(word, loader))[0];
    for (const hit of [await lookupExactToken(word, loader), search]) {
      assert.equal(hit?.id, id);
      assert.equal(hit?.phonetic, detail.phonetic, id);
    }
    assert.doesNotMatch(detail.phonetic, /[:'ә^]/, id);
    assert.equal(displayPhonetic(id, "/updated/"), "/updated/", id);
    assert.equal(detail.examples.length, Math.max(1, raw.examples.length), id);
    const readings = new Set<string>();
    const prompts = detail.examples.map((ex, index) => {
      const sense = contextSense(id, ex.en, ex.id);
      assert.ok(sense?.phonetic && sense.definition && ex.zh, ex.en);
      assert.deepEqual(contextSense(id, ex.en), sense, ex.en);
      const card = practiceExample(detail, null, String(index + 1));
      assert.ok(card, ex.en);
      assert.equal(card.id, id);
      assert.equal(card.context, ex.en);
      assert.equal(card.contextZh, ex.zh);
      assert.equal(card.phonetic, sense.phonetic);
      assert.equal(card.choices[card.answerIndex], sense.meaning);
      assert.equal(card.answerIndex, officialAnswerIndex(id));
      readings.add(sense.phonetic);
      return { ...ex, target: word, meaning: sense.meaning };
    });
    assert.deepEqual(readings, new Set(detail.phonetic.split(" 或 ")), id);
    assert.deepEqual(dictationDeck(prompts, Infinity), prompts, id);
    combined.push(...prompts);
  }
  assert.equal(dictationDeck(combined, Infinity).length, combined.length, "独立词形合并听写时有重复句");
});

test("大小写不同的独立释义可从查词进入练习，同时沿用原有词条和答题位置", async () => {
  for (const [spelling, query, phonetic, index] of [
    ["LED", "发光二极管", "/ˌeliːˈdiː/", 2], ["Reading", "雷丁", "/ˈredɪŋ/", 3],
  ] as const) {
    const id = "dict-" + spelling.toLowerCase();
    const detail = learnerEntry(entry(id));
    const card = dictEntryToWordItem(detail);
    const alt = practiceExample(detail, spelling, null)!;
    assert.equal(alt.id, id);
    assert.equal(alt.answerIndex, card.answerIndex);
    assert.equal(alt.choices[alt.answerIndex], alt.meaning);
    assert.equal(new Set(alt.choices).size, 4);
    assert.equal(alt.context, detail.examples[index].en);
    assert.equal(alt.tatoebaId, undefined);
    assert.equal(alt.phonetic, phonetic);
    assert.equal(alt.word, spelling);
    assert.equal(practiceExample(detail, "arbitrary", null), undefined);
    assert.equal(practiceExample(detail, null, "99"), undefined);
    assert.deepEqual(practiceExample(detail, null, String(index + 1)), alt);
    assert.equal(wordHref("study", id, alt.word), "/study/" + id + "?form=" + spelling);
    assert.equal(wordHref("words", id, card.word), "/words/" + id);
    for (const hit of [await lookupExactToken(spelling, loader), (await searchDictionary(query, loader)).find(h => h.id === id)]) {
      assert.equal(hit?.word, spelling);
      assert.equal(hit?.phonetic, phonetic);
      assert.equal(hit?.shortZh, alt.meaning);
    }
  }
  const lower = await lookupExactToken("led", loader);
  assert.equal(lower?.phonetic, "/led/");
  assert.doesNotMatch(lower!.shortZh, /二极管/);
});

test("八册题面、首轮语境、语料出处和词典练习逐项对照，精简后 Polish 仍在高考和四级", () => {
  const report = auditContextSenses();
  assert.equal(report.slots, 38_846);
  assert.equal(report.uniqueWords, 14_936);
  assert.equal(report.originalExamples, 1_452);
  assert.equal(report.wordsWithoutExamples, 0);
  assert.equal(report.firstHundredWords, 760);
  assert.equal(report.firstTwoHundredWords, 1428);
  assert.equal(report.firstThreeHundredWords, 2035);
  assert.equal(report.firstFourHundredWords, 2580);
  assert.equal(report.firstFiveHundredWords, 3046);
  assert.equal(report.firstSixHundredWords, 3463);
  assert.equal(report.firstSevenHundredWords, 3861);
  assert.equal(report.firstEightHundredWords, 4198);
  assert.equal(report.firstNineHundredWords, 4530);
  assert.equal(report.firstThousandWords, 4881);
  assert.equal(report.firstElevenHundredWords, 5222);
  assert.equal(report.firstTwelveHundredWords, 5627);
  assert.equal(report.firstThirteenHundredWords, 6069);
  assert.equal(report.firstFourteenHundredWords, 6462);
  assert.equal(report.firstFifteenHundredWords, 6845);
  assert.equal(report.firstSixteenHundredWords, 7216);
  assert.equal(report.firstSeventeenHundredWords, 7463);
  assert.equal(report.books.find(b => b.id === "official-zk")?.retained, 1601);
  assert.ok(report.firstThousandDictationSentences >= 4433, "前一千词的不同听写句减少了");
  assert.ok(report.firstElevenHundredDictationSentences >= 4776, "前一千一百词的不同听写句减少了");
  assert.ok(report.firstTwelveHundredDictationSentences >= 5188, "前一千二百词的不同听写句减少了");
  assert.ok(report.firstThirteenHundredDictationSentences >= 5633, "前一千三百词的不同听写句减少了");
  assert.ok(report.firstFourteenHundredDictationSentences >= 6031, "前一千四百词的不同听写句减少了");
  assert.ok(report.firstFifteenHundredDictationSentences >= 6415, "前一千五百词的不同听写句减少了");
  assert.ok(report.firstSixteenHundredDictationSentences >= 6786, "前一千六百词的不同听写句减少了");
  assert.ok(report.firstSeventeenHundredDictationSentences >= 7035, "前一千七百词的不同听写句减少了");
  assert.equal(report.openingWords, 1765);
  assert.equal(report.contrastExamples, 447);
  assert.equal(report.dictionaryOnlyWords, 122);
  assert.ok(report.practiceAlternatives >= 1129);
  // The only unresolved headword is a family name with no verified pronunciation.
  assert.deepEqual(report.missingPhonetics, ["dict-cance"]);
  assert.deepEqual(report.missingLookupPhonetics, ["dict-cance"]);
  assert.equal(report.advancedCards, 20);
  // The opening cards now include the noun book at #205 in ZK.
  // Count distinct (wordId, context) pairs to keep the advanced verb separate.
  assert.equal(report.companionClues, 1784);
  assert.ok(report.companionExamples >= 3369);
  assert.ok(report.annotatedBookWords >= report.firstSeventeenHundredWords);
  assert.ok(report.translatedWords >= 10_601);
  assert.equal(report.caseCandidates, 0, "有未审校的句中大小写冲突，请运行 audit-context-senses.mts --pending");
  assert.equal(report.books.filter(book => book.polishRaw).length, 7);
  assert.deepEqual(report.books.filter(b => b.polishRetained).map(b => [b.id, b.polishRetained]),
    [["official-gk", 1097], ["official-cet4", 7]]);
});

const readingPairs = [
  "reject frequent combine discount entrance advocate abstract digest rewrite buffet protest convert",
  "segment compound defect transplant resume compress incline extract update upgrade escort implant",
  "recall incense construct insult compact delegate convict survey",
  "impact allied legitimate excess combat initiate supplement complement document appropriate",
  "dictate ferment pervert torment converse articulate compliment",
  "sow reuse duplicate overhaul consort underscore alloy merchandise",
].join(" ").split(" ");

test("多音词的每种读音都有可独立听写的例句", () => {
  for (const word of readingPairs) {
    const detail = learnerEntry(entry("dict-" + word));
    const readings = new Set(detail.phonetic.split(" 或 "));
    assert.equal(readings.size, 2, word);
    const prompts = detail.examples.map(ex => {
      const sense = contextSense(detail.id, ex.en, ex.id);
      assert.ok(sense?.phonetic && ex.zh, ex.en);
      readings.delete(sense.phonetic);
      return { ...ex, target: word, meaning: sense.meaning };
    });
    assert.equal(readings.size, 0, word);
    assert.deepEqual(dictationDeck(prompts, Infinity), prompts, word);
  }
});

test("重点词的全部例句各有本句义和单一读音，小舟、题卡和查词保持一致", async () => {
  const words = [
    "lead live close wind tear minute bow row desert content refuse produce",
    "subject project record object present conduct increase decrease export import permit conflict",
    "contest suspect contract address rebel progress contrast perfect alternate estimate associate separate",
    "use house excuse abuse intimate transfer deliberate subordinate discard invalid pitch run",
    ...readingPairs,
  ].join(" ").split(" ");
  for (const word of words) {
    const id = "dict-" + word;
    const detail = learnerEntry(entry(id));
    assert.equal((await lookupExactToken(word, loader))?.phonetic, detail.phonetic, word);
    assert.equal(detail.examples.length, word === "underscore" ? 2 : 4, word);
    const readings = new Set<string>();
    for (const ex of detail.examples) {
      const sense = contextSense(id, ex.en, ex.id);
      assert.ok(ex.zh?.trim() && sense?.meaning && sense.pos && sense.phonetic, ex.en);
      assert.deepEqual(contextSense(id, ex.en), sense, ex.en);
      const card = dictEntryToWordItem({ ...detail, examples: [ex] });
      assert.equal(card.phonetic, sense.phonetic, ex.en);
      assert.equal(card.meaning, sense.meaning, ex.en);
      readings.add(sense.phonetic);
    }
    assert.deepEqual(readings, new Set(detail.phonetic.split(" 或 ")), word);
  }
});

test("对照句只替换匹配的次例句，原句更新、编号变化、自建词条均不受影响", () => {
  const raw = entry("dict-close");
  const detail = learnerEntry(raw);
  const source = raw.examples[3];
  const replacement = detail.examples[3];
  assert.deepEqual(replacement, { en: "Please close the gate after you leave.", zh: "离开后请把门关上。" });
  assert.equal(contextSense(raw.id, replacement.en, source.id), undefined);
  assert.equal(contextSense(raw.id, replacement.en)?.phonetic, "/kləʊz/");
  assert.equal(contextSense(raw.id, detail.examples[0].en)?.phonetic, "/kləʊs/");
  assert.deepEqual(learnerEntry(detail).examples, detail.examples);
  for (const changed of [{ ...source, en: "Please close the window." }, { ...source, id: -1 }]) {
    assert.deepEqual(studyExamples(raw.id, [raw.examples[0], changed])[1], changed);
  }
  assert.equal(studyExamples("custom-close", raw.examples), raw.examples);
  assert.equal(studyExamples(raw.id, [source])[0].en, source.en);
});

test("动词和名词的重音、鞠躬与琴弓的读音随句子切换", () => {
  function readings(word: string) {
    const detail = learnerEntry(entry("dict-" + word));
    return detail.examples.map(ex => contextSense(detail.id, ex.en, ex.id)?.phonetic);
  }
  assert.deepEqual(readings("discard"), ["/dɪsˈkɑːd/", "/dɪsˈkɑːd/", "/ˈdɪskɑːd/", "/dɪsˈkɑːd/"]);
  assert.deepEqual(readings("bow"), ["/baʊ/", "/baʊ/", "/baʊ/", "/bəʊ/"]);
  assert.deepEqual(readings("wind"), ["/wɪnd/", "/wɪnd/", "/wɪnd/", "/waɪnd/"]);
  assert.deepEqual(readings("compact"), ["/kəmˈpækt/", "/kəmˈpækt/", "/ˈkɒmpækt/", "/kəmˈpækt/"]);
  assert.deepEqual(readings("delegate"), ["/ˈdelɪɡət/", "/ˈdelɪɡeɪt/", "/ˈdelɪɡət/", "/ˈdelɪɡət/"]);
  assert.deepEqual(readings("articulate"), ["/ɑːˈtɪkjələt/", "/ɑːˈtɪkjələt/", "/ɑːˈtɪkjəleɪt/", "/ɑːˈtɪkjəleɪt/"]);
  assert.deepEqual(readings("compliment"), ["/ˈkɒmplɪmənt/", "/ˈkɒmplɪment/", "/ˈkɒmplɪmənt/", "/ˈkɒmplɪment/"]);
  assert.deepEqual(readings("incensed"), ["/ɪnˈsenst/", "/ɪnˈsenst/", "/ˈɪnsenst/"]);
  assert.deepEqual(readings("surveying"), ["/səˈveɪɪŋ/", "/sɜːˈveɪɪŋ/", "/səˈveɪɪŋ/"]);
  assert.deepEqual(readings("resume"), ["/ˈrezjuːmeɪ/", "/ˈrezjuːmeɪ/", "/rɪˈzjuːm/", "/rɪˈzjuːm/"]);
  assert.deepEqual(readings("sow"), ["/səʊ/", "/saʊ/", "/səʊ/", "/səʊ/"]);
  assert.deepEqual(readings("duplicate"), ["/ˈdjuːplɪkət/", "/ˈdjuːplɪkeɪt/", "/ˈdjuːplɪkeɪt/", "/ˈdjuːplɪkət/"]);
});

test("专名和缩写在搜词、点词、词条及练习中共用显示拼写，保留原词条编号", async () => {
  for (const name of ["Africa", "Bible", "Sydney", "PhD", "Westerner", "English", "Monday", "Holocaust", "Irish", "Walkman"]) {
    const query = name.toLowerCase();
    const id = "dict-" + query;
    const raw = entry(id);
    const lookup = await lookupExactToken(query, loader);
    const search = (await searchDictionary(query, loader))[0];
    const detail = learnerEntry(raw);
    const card = dictEntryToWordItem(detail);
    for (const item of [lookup, search, detail, card]) {
      assert.equal(item?.id, id);
      assert.equal(item?.word, name);
      assert.ok(item?.phonetic, name);
    }
    assert.equal(card.answerIndex, officialAnswerIndex(id));
    assert.equal(raw.word, query);
  }
  const custom = { ...entry("dict-phd"), id: "custom-phd", word: "phd" };
  assert.equal(learnerEntry(custom).word, "phd");
  assert.equal(learnerEntry(custom).phonetic, custom.phonetic);
  const newer = { ...entry("dict-phd"), phonetic: "/updated/" };
  assert.equal(learnerEntry(newer).phonetic, newer.phonetic);
});

test("保留旧拼法对应的学习记录，两种来源显示正确的 reservoir 和对应例句", async () => {
  for (const spelling of ["reservior", "reservoir"]) {
    const id = "dict-" + spelling;
    const hit = await lookupExactToken(spelling, loader);
    assert.equal(hit?.id, id);
    assert.equal(hit.word, "reservoir");
    assert.ok(hit.phonetic);
    const card = dictEntryToWordItem(learnerEntry(entry(id)));
    assert.equal(card.id, id);
    assert.equal(card.word, "reservoir");
    assert.equal(card.phonetic, "/ˈrezəvwɑː/");
    assert.match(card.context, /\breservoir\b/);
    assert.match(card.contextZh!, /水库/);
  }
});

test("人名不会替代常用义，aged 的动词题与通用词典的读音分开", async () => {
  for (const [key, target, meaning] of [
    ["hardy", "hardy plants", "耐寒的"], ["foster", "foster a love", "培养"],
    ["hamlet", "quiet hamlet", "小村庄"], ["ford", "shallow ford", "浅滩"],
  ]) {
    const raw = entry("dict-" + key);
    const card = dictEntryToWordItem(learnerEntry(raw));
    assert.equal(card.word, key);
    assert.ok(card.context.includes(target), key);
    assert.ok(card.meaning.includes(meaning), key);
    assert.equal(contextSense(raw.id, raw.examples[0].en), undefined);
  }
  const hit = await lookupExactToken("aged", loader);
  assert.match(hit!.phonetic, /eɪdʒd.*ˈeɪdʒɪd/);
  const card = dictEntryToWordItem(learnerEntry(entry("dict-aged")));
  assert.deepEqual([card.phonetic, card.partOfSpeech, card.meaning], ["/eɪdʒd/", "verb", "变老，显老"]);
  assert.match(card.context, /father aged/);
  assert.ok((await searchDictionary("耐寒", loader)).some(item => item.id === "dict-hardy"));
  assert.ok((await searchDictionary("山脊", loader)).some(item => item.id === "dict-crest"));
});

test("短语释义保留搭配说明，拼写提示不出现目标词", () => {
  for (const [key, particle] of [
    ["off", "put"], ["about", "bring"], ["log", "in"], ["orient", "oneself"], ["lighten", "up"],
  ]) {
    const card = dictEntryToWordItem(learnerEntry(entry("dict-" + key)));
    assert.ok(card.meaning.endsWith(`（与 ${particle} 连用）`), key);
    assert.equal(maskWordInSentence(card.meaning, key).matched, false);
  }
});

test("看句选义、挖空与单词练习都保留 Polish 的语言义、重音和计分位置", () => {
  const id = "dict-polish";
  const direct = dictEntryToWordItem(learnerEntry(entry(id)));
  const official = buildOfficialBookWords(read("catalog/books/official-cet4.json")).find(card => card.id === id)!;
  for (const word of [direct, official]) {
    assert.equal(word.word, "Polish");
    assert.equal(word.phonetic, "/ˈpəʊlɪʃ/");
    assert.equal(word.partOfSpeech, "noun");
    assert.equal(word.meaning, "波兰语");
    assert.equal(word.choices[officialAnswerIndex(id)], "波兰语");
    assert.equal(word.choices.filter(choice => choice === "波兰语").length, 1);
    assert.doesNotMatch(word.choices.join(" ") + word.explanation, /擦亮|上光剂|波兰人/);
    assert.match(word.enDef!, /language spoken in Poland/);
    assert.match(word.context, /speak a little Polish/);
    assert.match(word.contextZh!, /波兰语/);
    assert.match(maskWordInSentence(word.context, word.word).masked, /speak a little ______/);
  }
  assert.deepEqual(direct.choices, official.choices);
});

test("同一词条的大小写、不同例句和自建词不会继承无关义项", () => {
  const id = "dict-polish";
  const [language, adjective] = entry(id).examples;
  assert.equal(contextSense(id, adjective.en, adjective.id)?.pos, "adjective");
  assert.equal(contextSense(id, adjective.en, language.id), undefined);
  assert.equal(contextSense(id, language.en.replace("Polish", "polish")), undefined);
  assert.equal(contextSense(id, "I speak a little Polishness."), undefined);
  assert.equal(contextSense("custom-polish", language.en, language.id), undefined);
  assert.equal(fitsStudyExample("Polish", "Polish the shoes."), false);
  assert.equal(fitsStudyExample("Polish", "nail polish"), false);
  assert.equal(fitsStudyExample("polish", "Polish the shoes."), true);
  assert.equal(fitsStudyExample("polish", language.en), false);
  assert.equal(fitsStudyExample("raid", "RAID-1 uses mirrors."), false);
  assert.equal(fitsStudyExample("raid", "They faced a raid."), true);
});

test("查词、词形还原及简繁中文反查区分大小写读音，命中同一个学习 ID", async () => {
  for (const query of ["Polish", "Polish.", "波兰语", "波蘭語", "polish", "polishes", "polishing", "擦亮", "润色"]) {
    const hit = (await searchDictionary(query, loader)).find(item => item.id === "dict-polish");
    assert.ok(hit, query);
    const upper = /^(Polish|波)/.test(query);
    assert.equal(hit.word, upper ? "Polish" : "polish", query);
    assert.equal(hit.phonetic, upper ? "/ˈpəʊlɪʃ/" : "/ˈpɒlɪʃ/", query);
    assert.match(hit.shortZh, upper ? /波兰语/ : /擦亮/, query);
    assert.doesNotMatch(hit.shortZh, upper ? /擦亮/ : /波兰语/, query);
  }
  for (const token of ["Polish", "polish", "polishes"]) {
    const hit = await lookupExactToken(token, loader);
    assert.equal(hit?.word, token === "Polish" ? "Polish" : "polish");
    assert.match(hit!.shortZh, token === "Polish" ? /波兰语/ : /擦亮/);
  }
});

test("多音词、词性和词书首轮常见搭配按当前例句判义", () => {
  for (const [id, pos, zh, ipa] of [
    ["movement", "noun", "社会运动", "/ˈmuːvmənt/"],
    ["adult", "adjective", "成人的", "/ˈædʌlt/"],
    ["calm", "adjective", "镇静的，冷静的", "/kɑːm/"],
    ["raid", "noun", "突袭，抢劫", "/reɪd/"],
    ["may", "auxiliary verb", "可能，也许", "/meɪ/"],
    ["read", "verb", "读过（过去分词）", "/red/"],
    ["attribute", "verb", "把……归因于", "/əˈtrɪbjuːt/"],
    ["refund", "noun", "退款，退还的款项", "/ˈriːfʌnd/"],
    ["elaborate", "adjective", "精心安排的，周密的", "/ɪˈlæbərət/"],
    ["discharge", "noun", "履行，执行", "/ˈdɪstʃɑːdʒ/"],
    ["furnished", "verb", "提供，供应", "/ˈfɜːnɪʃt/"],
    ["bored", "adjective", "感到无聊的", "/bɔːd/"],
    ["records", "noun", "唱片", "/ˈrekɔːdz/"],
    ["rows", "noun", "排，行", "/rəʊz/"],
    ["lead", "noun", "铅笔芯", "/led/"],
  ]) {
    const card = dictEntryToWordItem(entry("dict-" + id));
    assert.deepEqual([card.partOfSpeech, card.meaning, card.phonetic], [pos, zh, ipa], id);
  }
  assert.equal(contextSense("dict-lead", "This could lead to an accident.")?.phonetic, "/liːd/");
});

test("旧音标校订单独匹配词条和源读音，中英搜索、点词和词书共用同一读音", async () => {
  for (const [key, zh, ipa] of [
    ["worker", "工人", "/ˈwɜːkə/"], ["effort", "努力", "/ˈefət/"],
    ["this", "这", "/ðɪs/"], ["book", "书", "/bʊk/"],
    ["jagged", "锯齿状的", "/ˈdʒæɡɪd/"], ["haven", "避难所", "/ˈheɪvən/"],
  ]) {
    const id = "dict-" + key;
    const raw = entry(id);
    const source = raw.phonetic;
    assert.notEqual(source, ipa);
    const detail = learnerEntry(raw);
    const exact = await lookupExactToken(key, loader);
    const hits = await Promise.all([key, zh].map(async query =>
      (await searchDictionary(query, loader)).find(hit => hit.id === id)));
    for (const item of [exact, ...hits, detail, dictEntryToWordItem(raw), dictEntryToWordItem(detail)]) {
      assert.equal(item?.phonetic, ipa, key);
    }
    assert.equal(raw.phonetic, source);
    assert.equal(learnerEntry({ ...raw, phonetic: "/updated/" }).phonetic, "/updated/");
    assert.equal(displayPhonetic("custom-" + key, source), source);
    assert.equal(displayPhonetic(id, ""), "");
  }
});

test("haven 的四条练习只考名词，否定缩写不会误挖空或改掉共用语料", () => {
  const raw = entry("dict-haven");
  const detail = learnerEntry(raw);
  assert.equal(detail.examples.length, 4);
  for (const [i, source] of raw.examples.entries()) {
    assert.equal(maskWordInSentence(source.en, "haven").matched, false);
    const card = practiceExample(detail, null, String(i + 1));
    assert.ok(card?.contextZh && card.context.includes("haven "));
    assert.equal(card.partOfSpeech, "noun");
    assert.equal(card.phonetic, "/ˈheɪvən/");
    assert.equal(card.tatoebaId, undefined);
  }
  assert.equal(maskWordInSentence("We haven’t found a safe haven.", "haven").masked,
    "We haven’t found a safe ______.");
  assert.ok(maskWordInSentence("We can't stay.", "can").matched);
  const enjoy = learnerEntry(entry("dict-enjoy")).examples[0];
  assert.equal(enjoy.en, raw.examples[0].en);
  assert.ok(enjoy.zh);
});

test("缺失音标补录同时用于搜词、点词和详情，保留更新后的上游读音", async () => {
  for (const [key, ipa] of [
    ["theatre", "/ˈθɪətə/"], ["dr", "/ˈdɒktə/"], ["mm", "/ˈmɪlɪmiːtə/"],
    ["states", "/steɪts/"], ["surprisingly", "/səˈpraɪzɪŋli/"],
    ["remaining", "/rɪˈmeɪnɪŋ/"], ["turnpike", "/ˈtɜːnpaɪk/"],
  ]) {
    const id = "dict-" + key;
    const raw = entry(id);
    const detail = learnerEntry(raw);
    const search = (await searchDictionary(key, loader)).find(hit => hit.id === id);
    const token = await lookupExactToken(key === "dr" ? "Dr." : key, loader);
    for (const item of [search, token, detail, dictEntryToWordItem(detail)]) {
      assert.equal(item?.id, id);
      assert.equal(item?.phonetic, ipa, key);
    }
    assert.equal(raw.phonetic, "");
    assert.equal(displayPhonetic(id, "/updated/"), "/updated/");
  }
  assert.equal(displayPhonetic("custom-theatre", ""), "");
  assert.equal(displayPhonetic("dict-cance", ""), "");
  assert.equal(displayPhonetic("dict-refund", "/updated/"), "/updated/");
  for (const [query, id] of [["帽子", "dict-hats"], ["想法", "dict-ideas"], ["提供", "dict-furnished"]]) {
    const hit = (await searchDictionary(query, loader)).find(item => item.id === id);
    assert.ok(hit?.shortZh.includes(query) && hit.phonetic, query);
  }
});

test("通用查词列出两种读法，切换例句时只用对应的音标、翻译和释义", async () => {
  for (const [word, index, first, second, translation] of [
    ["read", 1, "/red/", "/riːd/", "法语"],
    ["refund", 1, "/ˈriːfʌnd/", "/rɪˈfʌnd/", "退还全部货款"],
    ["elaborate", 2, "/ɪˈlæbərət/", "/ɪˈlæbəreɪt/", "详细说说"],
    ["discharge", 2, "/ˈdɪstʃɑːdʒ/", "/dɪsˈtʃɑːdʒ/", "废水"],
    ["imports", 1, "/ˈɪmpɔːts/", "/ɪmˈpɔːts/", "进口各种原材料"],
    ["graduate", 1, "/ˈɡrædʒueɪt/", "/ˈɡrædʒuət/", "研究生"],
  ] as const) {
    const detail = learnerEntry(entry("dict-" + word));
    const lookup = await lookupExactToken(word, loader);
    assert.equal(lookup?.phonetic, detail.phonetic);
    assert.ok(detail.phonetic.includes(first) && detail.phonetic.includes(second), word);
    const card = dictEntryToWordItem(detail);
    assert.equal(card.phonetic, first);
    const other = detail.examples[index];
    assert.ok(other.zh?.includes(translation), word);
    assert.equal(contextSense(card.id, other.en, other.id)?.phonetic, second);
    assert.equal(contextSense(card.id, other.en)?.phonetic, second);
    assert.equal(contextSense(card.id, other.en, card.tatoebaId), undefined);
  }
  assert.equal(fitsStudyExample("diffuse", "How can we diffuse the conflict?"), false);
  assert.equal(fitsStudyExample("diffuse", "The lamp gives off diffuse light."), true);
});

test("替换错配专名例句时保留来源，不改原词库或覆盖上游新例句", () => {
  const raw = entry("dict-messenger");
  const before = structuredClone(raw);
  assert.match(raw.examples[0].en, /MESSENGER/);
  const resolved = learnerEntry(raw);
  const source = before.examples.find(ex => ex.id === 807580);
  assert.ok(source);
  assert.deepEqual(resolved.examples[0], { ...source, zh: "一名信使把信送到了白宫。" });
  assert.equal(resolved.examples.filter(ex => ex.id === 807580).length, 1);
  assert.deepEqual(dictEntryToWordItem(resolved), dictEntryToWordItem(raw));
  assert.deepEqual(raw, before);
  assert.deepEqual(learnerEntry(resolved), resolved);
  const changed = [{ en: "The messenger was here earlier.", id: 9999 }];
  assert.deepEqual(studyExamples(raw.id, changed), changed);
  const revised = [{ ...source, en: "The messenger left a note." }];
  assert.deepEqual(studyExamples(raw.id, revised), revised);
});

test("第十二轮独立词形四例均可切句练习，minute 与 kilo 修复单空与听写", async () => {
  for (const word of [
    "including", "according", "earlier", "interested", "supposed",
    "torn", "lying", "done", "founded", "armed", "fixed", "concerned", "proceeding", "surprising",
  ]) {
    const id = "dict-" + word;
    const detail = learnerEntry(entry(id));
    assert.equal(detail.examples.length, 4, word);
    assert.equal((await lookupExactToken(word, loader))?.phonetic, detail.phonetic, word);
    const prompts = detail.examples.map((ex, i) => {
      const card = practiceExample(detail, null, String(i + 1));
      assert.ok(card && ex.zh?.trim(), `${word}#${i + 1}`);
      const sense = contextSense(id, ex.en, ex.id);
      assert.ok(sense && sense.phonetic === card.phonetic && sense.meaning === card.meaning, `${word}#${i + 1}`);
      assert.deepEqual(contextSense(id, ex.en), sense, `${word}#${i + 1}`);
      return { target: word, en: ex.en, zh: ex.zh!, meaning: card.meaning };
    });
    assert.equal(dictationDeck(prompts, Infinity).length, 4, word);
  }
  const kilo = dictEntryToWordItem(learnerEntry(entry("dict-kilo")));
  assert.equal(kilo.meaning, "公斤，千克");
  assert.equal(kilo.phonetic, "/ˈkiːləʊ/");
  const minute = learnerEntry(entry("dict-minute"));
  assert.equal(minute.examples[0].en, "Please wait a minute while I fetch your keys.");
  assert.equal(practiceExample(minute, null, "3")?.phonetic, "/maɪˈnjuːt/");
});
