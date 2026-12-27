import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import reviews from "../content/context-senses.json" with { type: "json" };
import originals from "../content/original-examples.json" with { type: "json" };
import corrections from "../content/corrected-examples.json" with { type: "json" };
import contrasts from "../content/contrast-examples.json" with { type: "json" };
import translations from "../content/translated-examples.json" with { type: "json" };
import variants from "../content/advanced-examples.json" with { type: "json" };
import prompts from "../content/companion-supplements.json" with { type: "json" };
import phoneticFallbacks from "../content/phonetic-fallbacks.json" with { type: "json" };
import reviewedPhonetics from "../content/reviewed-phonetics.json" with { type: "json" };
import guides from "../content/learner-guides.json" with { type: "json" };
import replacements from "../content/study-examples.json" with { type: "json" };
import { practiceCard, reviewedAdvancedExamples } from "../lib/advanced-senses.ts";
import { maskWordInSentence, studyCue } from "../lib/study-modes.ts";
import { dictationDeck } from "../lib/sentence-dictation.ts";
import { sentenceFromWord, type SentencePrompt } from "../lib/sentence-practice.ts";
import { parseBookMembership } from "../lib/book-coverage.ts";
import { contextSense, fitsStudyExample, isOriginalExample } from "../lib/context-senses.ts";
import { posLabel } from "../lib/learner-gloss.ts";
import { OFFICIAL_BOOKS, entryShardOf, officialAnswerIndex } from "../lib/official-catalog.ts";
import {
  buildOfficialBookWords, dictEntryToWordItem, learnerEntry, meaningKeys, practiceExample,
  type DictEntry, type OfficialBookPayload, type OfficialWordItem,
} from "../lib/question-builder.ts";
import { DEFAULT_STUDY_DECK_SETTINGS, filterAndOrderDeckWords } from "../lib/study-deck.ts";
import type { WordItem } from "../lib/study-data.ts";

export const companionDepth = 255;

function load<T>(file: string): T {
  return JSON.parse(readFileSync(new URL("../public/" + file, import.meta.url), "utf8"));
}

function checkChoices(card: WordItem) {
  assert.equal(card.choices.length, 4, card.id);
  assert.equal(card.answerIndex, officialAnswerIndex(card.id), card.id);
  assert.equal(card.choices[card.answerIndex], card.meaning, card.id);
  const seen = new Set<string>();
  for (const option of card.choices) {
    const keys = new Set(meaningKeys(option));
    assert.ok(keys.size, card.id);
    for (const key of keys) {
      assert.ok(!seen.has(key), card.id + " 重复义项 " + key);
      seen.add(key);
    }
  }
}

function checkHiddenSpelling(label: string, text: string, word: string) {
  // A complete four-letter answer can hide inside another word (skimmed,
  // window). Shorter fragments like "in" are common in unrelated words.
  if (/^[a-z]{4,}$/i.test(word)) {
    assert.ok(!text.toLowerCase().includes(word.toLowerCase()), label + " 仍含完整拼写 " + word);
  } else {
    assert.ok(!maskWordInSentence(text, word).matched, label + " 仍含目标词 " + word);
  }
}

function checkPracticeSentence(label: string, prompt: SentencePrompt) {
  const cloze = studyCue({ word: prompt.target, context: prompt.en }).cloze;
  assert.equal(cloze.match(/______/g)?.length, 1, label + " 填空数量应为一");
  checkHiddenSpelling(label, cloze, prompt.target);
  assert.equal(cloze.replace("______", prompt.target).toLowerCase(), prompt.en.toLowerCase(), label + " 填回目标词后与原句不符");
  assert.equal(dictationDeck([prompt], 1).length, 1, label + " 不能逐句听写");
}

// Case differences can be legitimate (names, quotations, sentence starts).
// Keep these as review suggestions, never silently change the word or grade.
function caseCandidate(card: OfficialWordItem) {
  if (!/^[a-z]+$/.test(card.word)) return false;
  for (const match of card.context.matchAll(/[A-Za-z]+/g)) {
    if (match[0] !== card.word && match[0].toLowerCase() === card.word &&
      /[A-Za-z]/.test(card.context.slice(0, match.index))) return true;
  }
  return false;
}

export function auditContextSenses() {
  const membership = parseBookMembership(load("catalog/membership.json"));
  const entries = new Map<string, DictEntry>();
  function entry(id: string) {
    if (!entries.has(id)) {
      const data = load<Record<string, DictEntry>>("dict/entries/" + entryShardOf(id) + ".json");
      for (const [key, value] of Object.entries(data)) entries.set(key, value);
    }
    const raw = entries.get(id);
    assert.ok(raw, id);
    return raw;
  }
  const ids = new Set<string>();
  const annotations = new Set<string>();
  const secondaryExamples = new Map<number, { en: string; zh?: string }>();
  let practiceAlternatives = 0;
  function checkAlternatives(lookup: DictEntry) {
    const { id } = lookup;
    const examples = lookup.examples.filter(ex => fitsStudyExample(lookup.word, ex.en));
    for (const [index, ex] of examples.entries()) {
      if (!index) continue;
      const sense = contextSense(id, ex.en, ex.id);
      if (!sense?.phonetic || !ex.zh) continue;
      const label = id + " 第 " + (index + 1) + " 句";
      const card = practiceExample(lookup, null, String(index + 1));
      assert.ok(card, label);
      checkChoices(card);
      assert.equal(card.context, ex.en, label);
      assert.equal(card.contextZh, ex.zh, label);
      assert.equal(card.tatoebaId, ex.id, label);
      assert.equal(card.word, sense.word, label);
      assert.equal(card.meaning, sense.meaning, label);
      assert.equal(card.phonetic, sense.phonetic, label);
      assert.deepEqual(contextSense(id, ex.en), sense, label);
      checkPracticeSentence(label, sentenceFromWord(card));
      assert.ok(!maskWordInSentence(card.meaning, card.word).matched, label + " 拼写提示包含答案");
      practiceAlternatives++;
    }
  }
  // A truncated usage note such as “推迟（与” is nonempty and can still
  // produce a valid quiz. Check the full text, including secondary senses.
  for (const { word, meaning } of [...reviews, ...originals, ...corrections, ...variants, ...contrasts]) {
    assert.match(meaning, /^(?:[^（）]|（[^（）]+）)+$/u, word + " 的释义或搭配说明不完整");
  }
  for (const row of reviews) {
    const id = "dict-" + row.word.toLowerCase();
    ids.add(id);
    const key = id + "/" + row.exampleId;
    assert.ok(!annotations.has(key), key);
    annotations.add(key);
    const raw = entry(id);
    const example = raw.examples.find(item => item.id === row.exampleId);
    assert.ok(example, key);
    if (raw.examples[0].id !== row.exampleId) {
      const secondary = learnerEntry(raw).examples.find(item => item.id === row.exampleId);
      assert.ok(secondary, key);
      secondaryExamples.set(row.exampleId, secondary);
    }
    assert.deepEqual(contextSense(id, example.en, example.id), row, key);
    assert.ok(row.cue.toLowerCase().includes(row.word.toLowerCase()), key);
    assert.ok(row.definition && row.meaning && posLabel(row.pos) !== row.pos, key);
    if (row.distractors) assert.equal(row.distractors.length, 3, key);
  }
  assert.equal(new Set(replacements.map(r => r.id)).size, replacements.length);
  for (const { id, replaces, example } of replacements) {
    const raw = entry(id);
    assert.equal(raw.examples[0].id, replaces, id);
    assert.deepEqual(raw.examples.find(ex => ex.id === example.id), example, id);
    assert.ok(contextSense(id, example.en, example.id), id);
  }

  assert.equal(new Set(contrasts.map(row => row.id + "/" + row.replaces)).size, contrasts.length, "同一原句重复配置");
  assert.equal(new Set(contrasts.map(row => row.en)).size, contrasts.length, "对照句重复");
  for (const row of contrasts) {
    const raw = entry(row.id);
    const slot = raw.examples.findIndex(ex => ex.id === row.replaces && ex.en === row.replacesEn);
    assert.ok(slot > 0, row.id + " 对照句须对应已有的次例句");
    const detail = learnerEntry(raw);
    assert.deepEqual(detail.examples[slot], { en: row.en, zh: row.zh }, row.id);
    assert.deepEqual(contextSense(row.id, row.en), row, row.id);
    assert.equal(contextSense(row.id, row.en, row.replaces), undefined, row.id);
    assert.ok(studyCue({ word: row.word, context: row.en }).cloze && row.zh.trim(), row.id);
    assert.ok(detail.phonetic.split(" 或 ").includes(row.phonetic), row.id);
  }

  const direct = new Map<string, OfficialWordItem>();
  // A word can occur at different positions in several books. Its earliest
  // position determines which cumulative coverage totals include it.
  const firstPosition = new Map<string, number>();
  const reviewedDepth = 1700;
  const sentencesByBook: SentencePrompt[][] = [];
  const opening = new Map<string, WordItem>();
  const doubleExamplePrompts = new Set<string>();
  const missingPhonetics = new Set<string>();
  const missingLookupPhonetics = new Set<string>();
  const translated = new Set<string>();
  const advancedCards = new Map<string, WordItem>();
  const byId = new Map(originals.map(row => [row.id, row]));
  const used = new Set<string>();
  assert.equal(byId.size, originals.length, "重复的词舟例句词条");
  const annotated = new Set<string>();
  const noExample = new Set<string>();
  const candidates = new Map<string, string>();
  const books = OFFICIAL_BOOKS.map(({ id, wordCount }) => {
    const raw = load<OfficialBookPayload>("catalog/books/" + id + ".json");
    const cards = buildOfficialBookWords(raw);
    assert.equal(cards.length, wordCount, id);
    let annotatedSlots = 0;
    let originalSlots = 0;
    for (const [index, card] of cards.entries()) {
      checkChoices(card);
      const key = card.id;
      if (!card.phonetic?.trim()) missingPhonetics.add(key);
      const original = byId.get(key);
      if (original) {
        const [, , , , , en, sourceId] = raw.words[index];
        assert.ok(!en && !sourceId && entry(key).examples.length === 0, key + " 需复核上游新增例句");
        assert.equal(card.context, original.en, key);
        assert.equal(card.contextZh, original.zh, key);
        assert.equal(card.tatoebaId, undefined, key);
        assert.ok(card.hasExample, key);
        assert.doesNotMatch(card.explanation, /Tatoeba|undefined/, key);
        used.add(key);
        originalSlots++;
      }
      let detail = direct.get(key);
      if (!detail) {
        const lookup = learnerEntry(entry(key));
        checkAlternatives(lookup);
        if (!lookup.phonetic.trim()) missingLookupPhonetics.add(key);
        detail = dictEntryToWordItem(lookup);
        assert.ok(!detail.phonetic.includes(" 或 "), key + " 本句仍含多个读音");
        checkChoices(detail);
        assert.ok(!maskWordInSentence(detail.meaning, detail.word).matched, key + " 拼写提示包含答案");
        direct.set(key, detail);
      }
      for (const field of ["word", "partOfSpeech", "phonetic", "meaning", "tatoebaId", "hasExample", "contextZh"] as const) {
        assert.equal(card[field], detail[field], key + "/" + field);
      }
      // Catalog definitions may be abbreviated when there is no sentence.
      if (!card.hasExample) {
        noExample.add(key);
        continue;
      }
      assert.equal(card.context, detail.context, key);
      if (card.contextZh?.trim()) translated.add(key);
      assert.ok(fitsStudyExample(card.word, card.context), key);
      const sense = contextSense(key, card.context, card.tatoebaId);
      if (sense) {
        annotated.add(key);
        annotatedSlots++;
        assert.equal(card.word, sense.word, key);
        assert.equal(card.meaning, sense.meaning, key);
        assert.equal(card.partOfSpeech, sense.pos, key);
        assert.equal(card.enDef, sense.definition, key);
        if (sense.phonetic) assert.equal(card.phonetic, sense.phonetic, key);
        if (sense.distractors) assert.deepEqual(card.choices.filter((_, i) => i !== card.answerIndex), sense.distractors, key);
      } else if (caseCandidate(card)) {
        candidates.set(key, card.context);
      }
    }
    const ordered = filterAndOrderDeckWords(cards, id, DEFAULT_STUDY_DECK_SETTINGS, membership).words;
    // 中考已覆盖全册。短册按原始词数核对，避免默认筛选意外删词。
    assert.ok(ordered.length >= Math.min(cards.length, reviewedDepth), id);
    const sentences: SentencePrompt[] = [];
    sentencesByBook.push(sentences);
    for (const [index, base] of ordered.slice(0, reviewedDepth).entries()) {
      const card = practiceCard(base, id);
      const label = id + " 第 " + (index + 1) + " 词 " + card.id;
      assert.ok(card.contextZh?.trim(), label + " 缺少译文");
      assert.ok(card.phonetic?.trim(), label + " 缺少音标");
      const readings = learnerEntry(entry(card.id)).phonetic;
      assert.doesNotMatch(readings, /[:'ә^g]/, label + " 查词仍含旧式音标");
      assert.ok(readings.split(" 或 ").includes(card.phonetic), label + " 查词缺少本句读音");
      const sentence = sentenceFromWord(card);
      checkPracticeSentence(label, sentence);
      sentences.push(sentence);
      const sense = contextSense(card.id, card.context, card.tatoebaId);
      assert.ok(sense, label + " 缺少语境标注");
      assert.ok(sense.cue && card.context.includes(sense.cue), label + " 缺少本句线索");
      assert.ok(sense.definition?.trim(), label + " 缺少英文释义");
      assert.equal(card.enDef, sense.definition, label);
      assert.equal(sense.meaning, card.meaning, label);
      // The companion only has the sentence, not an upstream sentence ID.
      assert.deepEqual(contextSense(card.id, card.context), sense, label + " 小舟词义不一致");
      firstPosition.set(card.id, Math.min(firstPosition.get(card.id) ?? Infinity, index + 1));
      if (index < companionDepth) {
        const promptKey = `${card.id}\n${card.context}`;
        if (!opening.has(promptKey)) opening.set(promptKey, card);
        if (index >= 30) doubleExamplePrompts.add(promptKey);
      }
    }
    if (id === "official-zk") assert.ok(cards.every(card => card.contextZh?.trim()), "中考缺少译文");
    for (const card of ordered) {
      const task = practiceCard(card, id);
      if (task === card) continue;
      checkChoices(task);
      assert.equal(task.id, card.id);
      assert.ok(!task.tatoebaId && isOriginalExample(task.id, task.context), task.id);
      assert.ok(studyCue(task).cloze && task.contextZh, task.id);
      assert.equal(contextSense(task.id, task.context)?.meaning, task.meaning);
      advancedCards.set(task.id, task);
    }
    const polish = (words: OfficialWordItem[]) => words.findIndex(card => card.id === "dict-polish") + 1 || null;
    return { id, slots: cards.length, originalSlots, annotatedSlots, retained: ordered.length,
      polishRaw: polish(cards), polishRetained: polish(ordered) };
  });

  // Check independent dictionary entries without enrolling them in a book
  // or including them in the book coverage totals.
  const outside = new Map<string, OfficialWordItem>();
  for (const [id, guide] of Object.entries(guides)) {
    if (!("dictionaryOnly" in guide && guide.dictionaryOnly)) continue;
    assert.ok(!direct.has(id), id + " 已收录进词书，请核对标记");
    const raw = entry(id);
    const lookup = learnerEntry(raw);
    checkAlternatives(lookup);
    const card = dictEntryToWordItem(lookup);
    checkChoices(card);
    assert.ok(!maskWordInSentence(card.meaning, card.word).matched, id + " 拼写提示包含答案");
    assert.ok(card.phonetic && !card.phonetic.includes(" 或 ") && card.contextZh?.trim(), id);
    assert.ok(studyCue(card).cloze?.includes("______"), id);
    const sense = contextSense(id, card.context, card.tatoebaId);
    assert.ok(sense && sense.meaning === card.meaning && sense.phonetic === card.phonetic, id);
    assert.deepEqual(contextSense(id, card.context), sense, id);
    if (byId.has(id)) {
      assert.equal(raw.examples.length, 0, id);
      assert.equal(card.context, byId.get(id)?.en, id);
      used.add(id);
    }
    outside.set(id, card);
  }
  assert.equal(used.size, byId.size, "有词舟例句未被词书或词典使用");
  for (const [id, ipa] of Object.entries(phoneticFallbacks)) {
    assert.ok(direct.has(id), id + " 不在八册中");
    for (const reading of ipa.split(" 或 ")) assert.match(reading, /^\/[^/\s]+(?: [^/\s]+)*\/$/u, id);
    const raw = entry(id);
    assert.equal(raw.phonetic, "", id + " 上游已有音标，请复核补录");
    assert.equal(learnerEntry(raw).phonetic, ipa, id);
  }
  for (const [id, pair] of Object.entries(reviewedPhonetics)) {
    const [source, reading] = pair;
    assert.equal(pair.length, 2, id);
    assert.ok(direct.has(id) && source && source !== reading, id);
    assert.match(reading, /^\/[^/:'ә]+\/$/u, id);
    const raw = entry(id);
    assert.equal(raw.phonetic, source, id + " 上游音标已变，请复核校订");
    assert.equal(learnerEntry(raw).phonetic, reading, id);
  }
  assert.equal(advancedCards.size, variants.length);
  const fixes = new Map(corrections.map(row => [row.id, row]));
  for (const variant of variants) {
    if (!variant.baseEn) continue;
    const fix = fixes.get(variant.id);
    assert.equal(fix?.replaces, variant.baseId, variant.id);
    assert.equal(fix?.en, variant.baseEn, variant.id);
  }
  for (const [id, source] of reviewedAdvancedExamples) {
    const card = direct.get(id);
    assert.ok(card && contextSense(id, card.context, card.tatoebaId), "复核自动过滤特例 " + id);
    const fix = fixes.get(id);
    assert.equal(card.tatoebaId ?? (fix?.en === card.context ? fix.replaces : undefined), source, id);
  }
  for (const row of corrections) {
    const first = entry(row.id).examples[0];
    assert.equal(first?.id, row.replaces, row.id);
    assert.equal(first?.en, row.replacesEn, row.id);
    const card = direct.get(row.id) ?? outside.get(row.id);
    assert.equal(card?.context, row.en, row.id);
    assert.equal(card?.contextZh, row.zh, row.id);
    assert.ok(studyCue({ word: row.word, context: row.en }).cloze, row.id);
    if (row.cue) {
      assert.ok(row.en.includes(row.cue) && row.cue.toLowerCase().includes(row.word.toLowerCase()), row.id);
      assert.ok(row.definition, row.id);
    }
  }
  const bySource = new Map([...direct.values(), ...outside.values()].map(card => [card.tatoebaId, card]));
  assert.equal(new Set(translations.map(row => row.id)).size, translations.length);
  for (const row of translations) {
    const card = bySource.get(row.id);
    const example = card ? { en: card.context, zh: card.contextZh } : secondaryExamples.get(row.id);
    assert.equal(example?.en, row.en, String(row.id));
    assert.equal(example?.zh, row.zh, String(row.id));
  }
  const expected = new Map<string, WordItem>([
    ...opening,
    ...[...advancedCards.values()].map(card => [`${card.id}\n${card.context}`, card] as const),
  ]);
  assert.equal(prompts.length, expected.size);
  for (const row of prompts) {
    const promptKey = `${row.wordId}\n${row.context}`;
    const card = expected.get(promptKey);
    assert.ok(card && expected.delete(promptKey) && card.context === row.context, row.wordId);
    assert.ok(row.hint && !row.hint.includes(card.meaning), row.wordId);
    checkHiddenSpelling(row.wordId + " 提示", row.hint, card.word);
    const raw = entry(row.wordId);
    const prior = [...raw.examples, ...learnerEntry(raw).examples];
    const seen = new Set([card.context]);
    assert.ok(row.examples.length >= (doubleExamplePrompts.has(promptKey) ? 2 : 1), row.wordId + " 补充例句不足");
    for (const { en, zh } of row.examples) {
      assert.ok(!seen.has(en) && zh.trim(), row.wordId);
      checkPracticeSentence(row.wordId + " 补充例句", { target: card.word, en, zh, meaning: card.meaning });
      assert.equal(zh, zh.trim(), row.wordId + " 追加例句译文含多余空白");
      assert.ok(!prior.some(example => example.en === en), row.wordId + " 追加例句重复词典原句");
      seen.add(en);
    }
  }
  assert.equal(expected.size, 0, `仍有前 ${companionDepth} 词或进阶题缺小舟素材`);
  const openingWords = new Set([...opening.values()].map(card => card.id));
  const positions = [...firstPosition.values()];
  // Take the same prefix from each book before deduplicating shared sentences.
  const dictationCountThrough = (limit: number) =>
    dictationDeck(sentencesByBook.flatMap(book => book.slice(0, limit)), Infinity).length;
  const countThrough = (limit: number) => positions.filter(position => position <= limit).length;
  return { books, slots: books.reduce((total, row) => total + row.slots, 0),
    translatedWords: translated.size, missingTranslations: direct.size - translated.size,
    firstHundredWords: countThrough(100), firstTwoHundredWords: countThrough(200),
    firstThreeHundredWords: countThrough(300), firstFourHundredWords: countThrough(400),
    firstFiveHundredWords: countThrough(500), firstSixHundredWords: countThrough(600),
    firstSevenHundredWords: countThrough(700), firstEightHundredWords: countThrough(800),
    firstNineHundredWords: countThrough(900), firstThousandWords: countThrough(1000),
    firstElevenHundredWords: countThrough(1100), firstTwelveHundredWords: countThrough(1200),
    firstThirteenHundredWords: countThrough(1300), firstFourteenHundredWords: countThrough(1400),
    firstFifteenHundredWords: countThrough(1500),
    firstSixteenHundredWords: countThrough(1600),
    firstSeventeenHundredWords: countThrough(1700),
    firstThousandDictationSentences: dictationCountThrough(1000),
    firstElevenHundredDictationSentences: dictationCountThrough(1100),
    firstTwelveHundredDictationSentences: dictationCountThrough(1200),
    firstThirteenHundredDictationSentences: dictationCountThrough(1300),
    firstFourteenHundredDictationSentences: dictationCountThrough(1400),
    firstFifteenHundredDictationSentences: dictationCountThrough(1500),
    firstSixteenHundredDictationSentences: dictationCountThrough(1600),
    firstSeventeenHundredDictationSentences: dictationCountThrough(1700),
    reviewedPhonetics: Object.keys(reviewedPhonetics).length,
    contrastExamples: contrasts.length, dictionaryOnlyWords: outside.size, practiceAlternatives,
    openingWords: openingWords.size, missingPhonetics: [...missingPhonetics].sort(),
    missingLookupPhonetics: [...missingLookupPhonetics].sort(),
    correctedExamples: corrections.length,
    advancedCards: advancedCards.size, companionClues: prompts.length,
    companionExamples: prompts.reduce((n, row) => n + row.examples.length, 0),
    originalExamples: used.size, originalSlots: books.reduce((total, row) => total + row.originalSlots, 0),
    uniqueWords: direct.size, annotations: reviews.length, annotatedWords: ids.size,
    annotatedBookWords: annotated.size, annotatedSlots: books.reduce((total, row) => total + row.annotatedSlots, 0),
    replacementCount: replacements.length, wordsWithoutExamples: noExample.size,
    caseCandidates: candidates.size, candidates };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { candidates, ...report } = auditContextSenses();
  console.log(JSON.stringify(report, null, 2));
  if (process.argv.includes("--pending")) for (const [id, en] of candidates) console.log(id + "\t" + en);
}
