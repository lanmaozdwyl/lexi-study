import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { buildHtml, buildTrialDataset, resolveOutputDirectory } from "../scripts/build-content-trial.mts";
import { verifyContentQuality, loadQualityInputs } from "../scripts/verify-content-quality.mts";
import "../tools/content-trial/core.js";

type TrialCore = {
  createPlan: (seed: string, data: Awaited<ReturnType<typeof buildTrialDataset>>) => {
    seed: string;
    items: { id: string; round: number; word: string; context: string; options: string[] }[];
    balance: { originalFirst: string[]; correctOptionPositions: Record<string, number> };
  };
};
const trialCore = (globalThis as typeof globalThis & { ContentTrialCore: TrialCore }).ContentTrialCore;
const candidates = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];

test("generated material maps all 11 original and proposed versions to their ten-column answer", async () => {
  const input = await loadQualityInputs();
  const { books } = verifyContentQuality(input);
  const data = await buildTrialDataset();
  assert.equal(data.questions.length, 22);
  assert.equal(Object.keys(data.reveal).length, 22);
  assert.deepEqual([...new Set(Object.values(data.reveal).map(value => value.code))].sort(), candidates);

  for (const candidate of input.candidates) {
    const book = books[candidate.code.startsWith("D") ? 0 : 1];
    const originalIndex = Number(candidate.code.slice(1)) - 1;
    const source = book.words[originalIndex];
    for (const version of ["original", "proposed"] as const) {
      const id = `${candidate.code}.${version}`;
      const question = data.questions.find(item => item.id === id)!;
      const key = data.reveal[id];
      const draft = candidate[version];
      assert.equal(question.word, draft.word);
      assert.equal(question.context, draft.context);
      assert.deepEqual(Object.keys(draft).sort(), ["word", "meaning", "context", "phonetic", "partOfSpeech", "explanation", "unit", "distractor1", "distractor2", "distractor3"].sort());
      assert.equal(key.meaning, draft.meaning);
      assert.equal(question.choices.length, 4);
      assert.equal(new Set(question.choices).size, 4);
      const expected = version === "original"
        ? source.choices
        : [candidate.proposed.distractor1, candidate.proposed.distractor2, candidate.proposed.distractor3];
      if (version === "proposed") expected.splice(source.answerIndex, 0, candidate.proposed.meaning);
      assert.deepEqual(question.choices, expected);
      assert.equal(question.choices[source.answerIndex], key.meaning, `${id} answerIndex`);
    }
  }
});

test("seed fixes paired rounds, hides labels from presentation objects and balances first and answer order", async () => {
  const data = await buildTrialDataset();
  const first = trialCore.createPlan("review-run-2026", data);
  assert.deepEqual(trialCore.createPlan("review-run-2026", data), first);
  const second = trialCore.createPlan("review-run-2027", data);
  assert.notDeepEqual(second.items, first.items);

  assert.equal(first.items.length, 22);
  assert.deepEqual(first.items.slice(0, 11).map(item => item.round), Array(11).fill(1));
  assert.deepEqual(first.items.slice(11).map(item => item.round), Array(11).fill(2));
  assert.equal(first.balance.originalFirst.length, 6);
  const roundOneCodes = first.items.slice(0, 11).map(item => data.reveal[item.id].code);
  const roundTwoCodes = first.items.slice(11).map(item => data.reveal[item.id].code);
  assert.equal(new Set(roundOneCodes).size, 11);
  assert.equal(new Set(roundTwoCodes).size, 11);
  assert.deepEqual([...roundOneCodes].sort(), [...roundTwoCodes].sort());

  const firstByCode = new Map(first.items.slice(0, 11).map(item => [data.reveal[item.id].code, data.reveal[item.id].version]));
  for (const item of first.items.slice(11)) {
    assert.notEqual(firstByCode.get(data.reveal[item.id].code), data.reveal[item.id].version);
    assert.deepEqual(Object.keys(item).sort(), ["id", "round", "word", "context", "options"].sort());
    assert.ok(item.options.every(option => !/^(原题|建议稿|正确答案)/u.test(option)));
  }

  for (const version of ["original", "proposed"] as const) {
    const versionItems = first.items.filter(item => data.reveal[item.id].version === version);
    const positionCounts = [0, 0, 0, 0];
    for (const item of versionItems) {
      const meaning = data.reveal[item.id].meaning;
      const index = item.options.indexOf(meaning);
      assert.ok(index >= 0);
      positionCounts[index] += 1;
      assert.equal(item.options.length, 4);
    }
    assert.ok(Math.max(...positionCounts) - Math.min(...positionCounts) <= 1, `${version} option positions ${positionCounts}`);
  }
});

test("single-file output is self-contained and can only be written under a task temp root", async () => {
  const html = await buildHtml();
  assert.match(html, /仅本机/u);
  assert.match(html, /content-trial-results/u);
  assert.ok(!html.includes("<script src=") && !html.includes("<link rel="));
  assert.ok(!html.includes("fetch(") && !html.includes("localStorage") && !html.includes("indexedDB"));

  const root = await mkdtemp(join(tmpdir(), "lexi-content-trial.test."));
  try {
    const output = join(root, "generated");
    assert.equal(await resolveOutputDirectory(output), resolve(output));
    await assert.rejects(resolveOutputDirectory(process.cwd()), /temporary directory|temp/i);
    await assert.rejects(resolveOutputDirectory(join(root, "..", "unsafe")), /lexi-content-trial/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
