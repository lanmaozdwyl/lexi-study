import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildHtml, buildTrialDataset, writeTrial } from "../scripts/build-content-trial.mts";
import { verifyContentQuality, loadQualityInputs } from "../scripts/verify-content-quality.mts";
import { verifyTrialIsolation } from "../scripts/verify-content-trial-build.mts";
import { blankResponse, choose, createPlan, resultFile, summarize } from "../tools/content-trial/core.js";

const data = await buildTrialDataset();
const ids = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const versions = ["original", "proposed"] as const;
const columns = ["word", "meaning", "context", "phonetic", "partOfSpeech",
  "explanation", "unit", "distractor1", "distractor2", "distractor3"].sort();

test("all 22 versions match the ten columns and the source book answer index", async () => {
  const input = await loadQualityInputs();
  const { books } = verifyContentQuality(input);
  assert.deepEqual(data.pairs.map(p => p.code), ids);
  assert.match(data.materialsSha256, /^[a-f0-9]{64}$/);
  for (const pair of data.pairs) {
    const row = input.candidates.find(c => c.code === pair.code)!;
    const source = books.find(book => book.id === row.bookId)!.words[Number(pair.code.slice(1)) - 1];
    assert.equal(source.id, row.wordId);
    assert.equal(pair.reason, row.reason);
    for (const version of versions) {
      const { draft, answerIndex, choices, masked } = pair[version];
      assert.deepEqual(Object.keys(draft).sort(), columns);
      assert.deepEqual(draft, row[version]);
      assert.equal(answerIndex, source.answerIndex);
      assert.equal(choices[answerIndex], draft.meaning);
      assert.deepEqual(choices.filter((_, i) => i !== answerIndex),
        [draft.distractor1, draft.distractor2, draft.distractor3]);
      assert.equal(masked.toLowerCase().replace("______", draft.word), draft.context.toLowerCase());
    }
  }
});

test("each seed balances answer slots per round, per version and overall with separated pairs", () => {
  const original = structuredClone(data);
  for (let seed = 0; seed < 128; seed++) {
    const plan = createPlan(seed, data);
    assert.deepEqual(plan, createPlan(seed, data));
    assert.equal(plan.length, 22);
    const first = plan.slice(0, 11);
    const second = plan.slice(11);
    assert.equal(first.filter(p => p.version === "original").length, seed % 2 ? 5 : 6);
    for (const round of [first, second]) assert.deepEqual(round.map(p => p.code).sort(), ids);
    for (const code of ids) {
      const i = first.findIndex(p => p.code === code);
      const j = second.findIndex(p => p.code === code);
      assert.ok(11 + j - i >= 6);
      assert.notEqual(first[i].version, second[j].version);
    }
    for (const group of [plan, first, second, ...versions.map(v => plan.filter(p => p.version === v))]) {
      const counts = [0, 0, 0, 0];
      for (const { options, draft } of group) {
        assert.deepEqual([...options].sort(),
          [draft.meaning, draft.distractor1, draft.distractor2, draft.distractor3].sort());
        counts[options.indexOf(draft.meaning)]++;
      }
      assert.deepEqual(counts.sort(), group.length === 22 ? [5, 5, 6, 6] : [2, 3, 3, 3]);
    }
    for (const round of [first, second]) for (const version of versions) {
      const cell = round.filter(item => item.version === version);
      const counts = [0, 0, 0, 0];
      for (const item of cell) counts[item.options.indexOf(item.draft.meaning)] += 1;
      assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `round/version slot balance ${seed}: ${counts}`);
    }
  }
  assert.deepEqual(data, original);
});

test("paired seeds reverse every version and separate seed pairs change order and options", () => {
  const a = createPlan(42, data);
  const b = createPlan(43, data);
  const c = createPlan(44, data);
  assert.deepEqual(a.map(p => p.code), b.map(p => p.code));
  assert.notDeepEqual(a.map(p => p.code), c.map(p => p.code));
  a.forEach((p, i) => assert.notEqual(p.version, b[i].version));
  assert.ok(a.some(p => {
    const other = c.find(q => q.code === p.code && p.version === q.version)!;
    return p.options.join() !== other.options.join();
  }));
  assert.equal(createPlan(0xffffffff, data).length, 22);
  for (const invalid of [-1, 0x100000000, NaN, 2.5]) assert.throws(() => createPlan(invalid, data), /种子/);
  const copy = structuredClone(data);
  copy.pairs[0].original.answerIndex = 1;
  assert.throws(() => createPlan(7, copy), /映射/);
  copy.pairs.pop();
  assert.throws(() => createPlan(7, copy), /11 对/);
});

test("two answers, cannot judge, skipping and missing responses are distinct", () => {
  const responses = Array.from({ length: 5 }, blankResponse);
  const [single, double, uncertain, skip] = responses;
  choose(single, 2);
  choose(single, 2);
  assert.equal(single.status, "unanswered");
  choose(single, 1);
  choose(double, 3);
  choose(double, 0);
  assert.equal(choose(double, 1), false);
  assert.deepEqual(double.selected, [3, 0]);
  choose(uncertain, 2);
  choose(uncertain, null);
  assert.deepEqual(uncertain.selected, []);
  skip.status = "skipped";
  assert.deepEqual(summarize(responses), { single: 1, double: 1, uncertain: 1, skipped: 1, unanswered: 1 });
  choose(uncertain, 0);
  assert.equal(uncertain.status, "answered");
});

test("anonymous file keeps the displayed order, opt-in notes and nullable comparisons", () => {
  const plan = createPlan(71, data);
  const responses = plan.map(blankResponse);
  const session = { seed: 71, mode: "demo", plan, responses, materialsSha256: data.materialsSha256 };
  const target = plan[0].options.indexOf(plan[0].draft.meaning);
  choose(responses[0], target);
  choose(responses[0], (target + 1) % 4);
  choose(responses[1], (plan[1].options.indexOf(plan[1].draft.meaning) + 1) % 4);
  choose(responses[2], null);
  responses[3].status = "skipped";
  Object.assign(responses[0], { guess: "测试补法", clue: "测试线索", opinion: "测试意见" });
  const raw = JSON.stringify(resultFile(session, false));
  assert.doesNotMatch(raw, /测试|account|cookie|token|user|device|timestamp|explanation|reason/i);
  const full = JSON.parse(JSON.stringify(resultFile(session, true)));
  assert.equal(full.responses[0].opinion, "测试意见");
  assert.deepEqual(full.responses.slice(0, 5).map((r: {targetIncluded: boolean | null}) => r.targetIncluded),
    [true, false, null, null, null]);
  assert.equal(full.mode, "demo");
  assert.equal(full.responses.length, 22);
  assert.equal(full.responses[0].selectedAnswers[0], plan[0].draft.meaning);
  assert.deepEqual(full.responses[0].options, plan[0].options);
});

test("single-file material is reproducible, offline, isolated and never overwritten", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lexi-content-trial."));
  try {
    await assert.rejects(writeTrial("."), /绝对路径/);
    await assert.rejects(writeTrial(process.cwd()), /临时根/);
    await symlink(dir, join(dir, "alias"));
    await assert.rejects(writeTrial(join(dir, "alias")), /临时根/);
    const path = await writeTrial(dir);
    const html = await readFile(path, "utf8");
    assert.equal(html, await buildHtml());
    assert.match(html, /connect-src 'none'/);
    assert.doesNotMatch(html, /<script[^>]*\bsrc=|<link |fetch\(|localStorage|sessionStorage|indexedDB|serviceWorker|__MATERIALS__/i);
    const packed = html.match(/atob\("([A-Za-z0-9+/=]+)"\)/)![1];
    assert.deepEqual(JSON.parse(Buffer.from(packed, "base64").toString()), data);
    assert.deepEqual((await readdir(dir)).sort(), ["alias", "content-trial.html"]);
    await writeFile(path, "保留");
    await assert.rejects(writeTrial(dir), { code: "EEXIST" });
    assert.equal(await readFile(path, "utf8"), "保留");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("production scan rejects absent outputs, leaked JS, RSC, worker and trial files", async () => {
  const project = await mkdtemp(join(tmpdir(), "lexi-content-trial."));
  try {
    await assert.rejects(verifyTrialIsolation(project), { code: "ENOENT" });
    const output = join(project, ".next");
    const client = join(output, "static", "chunk.js");
    const rsc = join(output, "server", "page.rsc");
    const worker = join(project, "public", "sw.js");
    for (const directory of ["public", ".next/static", ".next/server"]) {
      await mkdir(join(project, directory), { recursive: true });
    }
    await writeFile(join(output, "BUILD_ID"), "isolated-test");
    await writeFile(join(output, "server", "page.html"), "page");
    await writeFile(client, "chunk");
    await writeFile(worker, "worker");
    await assert.rejects(verifyTrialIsolation(project), /缺少/);
    await writeFile(rsc, "page");
    assert.equal((await verifyTrialIsolation(project)).files, 4);
    const pair = data.pairs[0];
    for (const [path, value, match] of [
      [client, pair.proposed.draft.context, /D05 建议句/],
      [rsc, pair.reason, /D05 理由/],
      [worker, pair.proposed.draft.explanation, /D05 解析/],
      [client, "lexi-content-trial-results", /独立结果格式/],
      [join(project, "public", "content-trial.html"), "test", /盲测文件/],
    ] as const) {
      await writeFile(path, value);
      await assert.rejects(verifyTrialIsolation(project), match);
      await writeFile(path, "cleared fixture");
    }
  } finally {
    await rm(project, { recursive: true });
  }
});
