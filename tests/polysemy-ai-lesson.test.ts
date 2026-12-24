import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { entryShardOf } from "../lib/official-catalog.ts";
import { otherCommonSenses } from "../lib/polysemy.ts";
import { buildOfficialBookWords, learnerEntry, type DictEntry } from "../lib/question-builder.ts";
import {
  buildProductionChallenge,
  containsTargetOrInflection,
  evaluateProductionLocally,
  STUDY_TRACK_OPTIONS,
  STUDY_TRACK_STORAGE_KEY,
} from "../lib/study-ai-lesson.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const lookup = (id: string): DictEntry => read("public/dict/entries/" + entryShardOf(id) + ".json")[id];

test("otherCommonSenses surfaces distinct secondary meanings such as pupil=瞳孔 and tell=分辨", () => {
  const zk = buildOfficialBookWords(read("public/catalog/books/official-zk.json"));
  const pupil = zk.find((w) => w.id === "dict-pupil")!;
  const pupilOthers = otherCommonSenses(pupil, learnerEntry(lookup("dict-pupil")).examples, 2);
  assert.ok(pupilOthers.length >= 1);
  assert.ok(pupilOthers.some((s) => s.meaning.includes("瞳孔")), JSON.stringify(pupilOthers));
  assert.ok(!pupilOthers.some((s) => s.meaning === pupil.meaning));

  const tell = zk.find((w) => w.id === "dict-tell")!;
  const tellOthers = otherCommonSenses(tell, learnerEntry(lookup("dict-tell")).examples, 2);
  assert.ok(tellOthers.length >= 1);
  assert.ok(tellOthers.some((s) => /分辨|辨别|区分/.test(s.meaning)), JSON.stringify(tellOthers));

  const address = zk.find((w) => w.id === "dict-address")!;
  const addressOthers = otherCommonSenses(address, learnerEntry(lookup("dict-address")).examples, 2);
  assert.ok(addressOthers.some((s) => /解决|处理|演说/.test(s.meaning)), JSON.stringify(addressOthers));
});

test("buildProductionChallenge and evaluateProductionLocally grade zh-to-en and free sentence output", () => {
  assert.equal(STUDY_TRACK_STORAGE_KEY, "lexi-study-track-v1");
  assert.deepEqual(STUDY_TRACK_OPTIONS.map((o) => o.id), ["normal", "ai"]);

  const cet4 = buildOfficialBookWords(read("public/catalog/books/official-cet4.json"));
  const slice = cet4.find((w) => w.id === "dict-slice")!;
  const dictSlice = learnerEntry(lookup("dict-slice"));
  const challenge = buildProductionChallenge(slice, dictSlice.examples, dictSlice.collocations);
  assert.equal(challenge.targetWord, "slice");
  assert.notEqual(challenge.referenceEn, slice.context, "should use fresh supplement sentence rather than card context");
  assert.ok(challenge.zhPrompt.length > 0);

  // Missing target word fails cleanly with diagnostic issue
  const missingWord = evaluateProductionLocally(challenge, "zh-to-en", "Can you cut the bread for our sandwiches?");
  assert.equal(missingWord.passed, false);
  assert.equal(missingWord.usedTargetWord, false);
  assert.ok(missingWord.issues.some((x) => x.includes("slice")));

  // Accurate translation passes with high score
  const exact = evaluateProductionLocally(challenge, "zh-to-en", challenge.referenceEn);
  assert.equal(exact.passed, true);
  assert.equal(exact.score, 100);
  assert.equal(exact.source, "local");

  // Irregular inflection check works via knownForms
  assert.equal(containsTargetOrInflection("She told the twins apart easily.", "tell", [["过去式", "told"]]), true);
  const free = evaluateProductionLocally(
    { ...challenge, targetWord: "tell", meaning: "分辨" },
    "free-sentence",
    "She told the two paintings apart immediately.",
    [["过去式", "told"]],
  );
  assert.equal(free.passed, true);
  assert.equal(free.usedTargetWord, true);
});
