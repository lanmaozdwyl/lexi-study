import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { evaluateEnToZhStage, parseSentenceSlots } from "../lib/ai-course-engine.ts";

type LessonEntry = {
  briefMeaning: string;
  enToZh: {
    sentence: string;
    referenceZh: string;
    keyTerms: string[];
    knowledgePoint: string;
    missHint: string;
  };
  dialogue: {
    speaker: string;
    speakerLine: string;
    intentZh: string;
    knowledgePoint: string;
    options: {
      text: string;
      correct: boolean;
      feedback: string;
    }[];
  };
  zhToEn: {
    zhPrompt: string;
    targetEn: string;
    knowledgePoint: string;
  };
};

type PolysemySense = {
  pos: string;
  meaning: string;
  phrase: string;
  phraseZh: string;
  en: string;
  zh: string;
};

const readJson = <T,>(relPath: string): T =>
  JSON.parse(readFileSync(new URL("../" + relPath, import.meta.url), "utf8")) as T;

const lessons = readJson<Record<string, LessonEntry>>("content/ai-course-lessons.json");
const polysemy = readJson<Record<string, PolysemySense[]>>("content/polysemy.json");

const normalizeSentence = (text: string): string =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Preserved verbatim from the original 20-word curated baseline
 * (and asserted in tests/m21-consolidation-browser.mjs).
 */
const LEGACY_POLYSEMY_OVERLAP_KEYS = new Set(["dict-tell"]);

test("ai-course-lessons covers all 100 polysemy keys with 103 curated entries total", () => {
  const lessonKeys = Object.keys(lessons);
  const polysemyKeys = Object.keys(polysemy);

  assert.equal(polysemyKeys.length, 100);
  assert.equal(lessonKeys.length, 103);

  const missing = polysemyKeys.filter((key) => !(key in lessons));
  assert.deepEqual(missing, [], `Missing polysemy keys: ${missing.join(", ")}`);

  for (const [id, entry] of Object.entries(lessons)) {
    assert.ok(entry.briefMeaning.trim().length > 0, `${id}: briefMeaning must be non-empty`);
    assert.ok(entry.enToZh.sentence.trim().length > 0, `${id}: enToZh.sentence must be non-empty`);
    assert.ok(entry.enToZh.referenceZh.trim().length > 0, `${id}: enToZh.referenceZh must be non-empty`);
    assert.ok(entry.enToZh.knowledgePoint.trim().length > 0, `${id}: enToZh.knowledgePoint must be non-empty`);
    assert.ok(entry.enToZh.missHint.trim().length > 0, `${id}: enToZh.missHint must be non-empty`);
    assert.ok(entry.dialogue.speaker.trim().length > 0, `${id}: dialogue.speaker must be non-empty`);
    assert.ok(entry.dialogue.speakerLine.trim().length > 0, `${id}: dialogue.speakerLine must be non-empty`);
    assert.ok(entry.dialogue.intentZh.trim().length > 0, `${id}: dialogue.intentZh must be non-empty`);
    assert.ok(entry.dialogue.knowledgePoint.trim().length > 0, `${id}: dialogue.knowledgePoint must be non-empty`);
    assert.ok(entry.zhToEn.zhPrompt.trim().length > 0, `${id}: zhToEn.zhPrompt must be non-empty`);
    assert.ok(entry.zhToEn.targetEn.trim().length > 0, `${id}: zhToEn.targetEn must be non-empty`);
    assert.ok(entry.zhToEn.knowledgePoint.trim().length > 0, `${id}: zhToEn.knowledgePoint must be non-empty`);
  }
});

test("every curated lesson has 3 dialogue options with exactly 1 correct answer and non-empty feedback", () => {
  for (const [id, entry] of Object.entries(lessons)) {
    const { options } = entry.dialogue;
    assert.equal(options.length, 3, `${id}: dialogue.options must contain exactly 3 items`);
    const correctCount = options.filter((opt) => opt.correct === true).length;
    assert.equal(correctCount, 1, `${id}: dialogue.options must have exactly 1 correct option`);

    for (const [idx, opt] of options.entries()) {
      assert.ok(opt.text.trim().length > 0, `${id}: dialogue.options[${idx}].text must be non-empty`);
      assert.ok(opt.feedback.trim().length > 0, `${id}: dialogue.options[${idx}].feedback must be non-empty`);
    }
  }
});

test("every curated zhToEn.targetEn parses into 4 to 11 sentence slots", () => {
  for (const [id, entry] of Object.entries(lessons)) {
    const slots = parseSentenceSlots(entry.zhToEn.targetEn);
    assert.ok(
      slots.length >= 4 && slots.length <= 11,
      `${id}: zhToEn.targetEn parsed to ${slots.length} slots (expected 4-11): "${entry.zhToEn.targetEn}"`,
    );
  }
});

test("every curated enToZh has keyTerms matching referenceZh and passes offline grading", async () => {
  for (const [id, entry] of Object.entries(lessons)) {
    const { keyTerms, referenceZh } = entry.enToZh;
    assert.ok(Array.isArray(keyTerms) && keyTerms.length > 0, `${id}: keyTerms must be non-empty`);
    assert.ok(
      keyTerms.every((term) => typeof term === "string" && term.trim().length > 0),
      `${id}: every keyTerm must be a non-empty string`,
    );
    assert.ok(
      keyTerms.some((term) => referenceZh.includes(term)),
      `${id}: at least one keyTerm must appear in referenceZh ("${referenceZh}")`,
    );

    const word = id.replace(/^dict-/, "");
    const grade = await evaluateEnToZhStage(
      { kind: "en-to-zh", ...entry.enToZh },
      word,
      referenceZh,
      { forceLocal: true },
    );
    assert.equal(grade.passed, true, `${id}: offline grading should pass for referenceZh`);
  }
});

test("all 103 lessons have mutually unique sentences and no new overlap with polysemy.json", () => {
  const seen = new Map<string, string>();
  const polysemySentences = new Set<string>();

  for (const senses of Object.values(polysemy)) {
    for (const sense of senses) {
      polysemySentences.add(normalizeSentence(sense.en));
    }
  }

  for (const [id, entry] of Object.entries(lessons)) {
    const pairs: [string, string][] = [
      ["enToZh.sentence", entry.enToZh.sentence],
      ["zhToEn.targetEn", entry.zhToEn.targetEn],
    ];

    for (const [field, sentence] of pairs) {
      const normalized = normalizeSentence(sentence);
      const previous = seen.get(normalized);
      assert.equal(
        previous,
        undefined,
        `Duplicate sentence between ${id}.${field} and ${previous}: "${sentence}"`,
      );
      seen.set(normalized, `${id}.${field}`);

      if (!LEGACY_POLYSEMY_OVERLAP_KEYS.has(id)) {
        assert.equal(
          polysemySentences.has(normalized),
          false,
          `${id}.${field} collides with an existing polysemy.json sentence: "${sentence}"`,
        );
      }
    }
  }

  assert.equal(seen.size, 206);
});
