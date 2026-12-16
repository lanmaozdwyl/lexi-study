import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { starterPreview } from "../../lib/starter-preview.ts";
import { readDelimited } from "../../lib/wordbook-import.ts";
import { choiceOrder } from "../../public/offline-store.js";
import { readLedgerMaterials } from "../review-ledger/data.mts";

const csvSources = [
  ["D", "daily-life-50.csv", "be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125"],
  ["S", "study-campus-50.csv", "29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95"],
  ["W", "workplace-50.csv", "6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2"],
] as const;

const candidateSource = [
  "content/revision-candidates.json",
  "8366c174ed9ccdf86e971fafd70c1ceeb1d18bea24d1a09c44086eed519d8d1e",
] as const;

const TRIAL_MATERIALS_SHA256 = "c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e";

const CANDIDATE_COLUMNS = [
  "word", "meaning", "context", "phonetic", "partOfSpeech",
  "explanation", "unit", "distractor1", "distractor2", "distractor3",
] as const;

type CandidateDraft = Record<(typeof CANDIDATE_COLUMNS)[number], string>;

type RawCandidate = {
  code: string;
  bookId: string;
  wordId: string;
  word: string;
  status: string;
  original: CandidateDraft;
  proposed: CandidateDraft;
  reason: string;
  versionStrategy: {
    keepOriginal: boolean;
    release: string;
    migrateProgress: boolean;
  };
};

async function readPinnedText(relativePath: string, expectedSha256: string) {
  const bytes = await readFile(new URL("../../" + relativePath, import.meta.url));
  const actual = createHash("sha256").update(bytes).digest("hex");
  assert.equal(actual, expectedSha256, relativePath + " 内容已变，请先复核原题、例句与候选材料");
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function readPatchPreviewMaterials() {
  const ledger = await readLedgerMaterials();
  const ledgerMaterialsSha256 = ledger.materialsSha256;

  const extraByCode = new Map<string, {
    phonetic: string;
    partOfSpeech: string;
    distractor1: string;
    distractor2: string;
    distractor3: string;
    rawAnswerIndex: number;
  }>();

  for (const [prefix, file, sha] of csvSources) {
    const csv = await readPinnedText("public/wordbooks/" + file, sha);
    const book = starterPreview(file, csv);
    const [header, ...records] = readDelimited(csv, ",");
    assert.equal(book.words.length, 50, file + " 应有 50 词");
    assert.equal(records.length, 50, file + " 记录行应为 50");

    for (const [index, word] of book.words.entries()) {
      const code = prefix + String(index + 1).padStart(2, "0");
      const { line, cells } = records[index];
      const fields = Object.fromEntries(header.cells.map((key, col) => [key, cells[col]]));
      assert.equal(line, index + 2, code + " 行号不符");
      extraByCode.set(code, {
        phonetic: fields.phonetic,
        partOfSpeech: fields.partOfSpeech,
        distractor1: fields.distractor1,
        distractor2: fields.distractor2,
        distractor3: fields.distractor3,
        rawAnswerIndex: word.answerIndex,
      });
    }
  }

  const candidatesRaw: RawCandidate[] = JSON.parse(
    await readPinnedText(candidateSource[0], candidateSource[1]),
  );
  assert.ok(Array.isArray(candidatesRaw) && candidatesRaw.length === 11, "11 对候选修订数应为 11");
  const candidateByCode = new Map<string, RawCandidate>();
  for (const entry of candidatesRaw) {
    assert.ok(!candidateByCode.has(entry.code), "候选修订题号重复: " + entry.code);
    candidateByCode.set(entry.code, entry);
  }
  assert.equal(candidateByCode.size, 11, "候选修订题号应唯一且为 11 项");

  const ledgerByCode = new Map(ledger.items.map(item => [item.code, item]));

  for (const [code, candidate] of candidateByCode) {
    const item = ledgerByCode.get(code);
    const extra = extraByCode.get(code);
    assert.ok(item && extra, code + " 无法对齐原书条目");
    assert.equal(candidate.bookId, item.bookId, code + " bookId 与原书不符");
    assert.equal(candidate.wordId, item.wordId, code + " wordId 与原书不符");
    assert.equal(candidate.word, item.word, code + " 目标词与原书不符");
    assert.equal(candidate.status, "pending-review", code + " 候选状态应为 pending-review");
    assert.deepEqual(candidate.versionStrategy, {
      keepOriginal: true,
      release: "opt-in-new-edition-only",
      migrateProgress: false,
    }, code + " versionStrategy 不符");
    assert.ok(typeof candidate.reason === "string" && candidate.reason.trim().length > 0, code + " 缺少 reason");

    assert.deepEqual(Object.keys(candidate.original).sort(), [...CANDIDATE_COLUMNS].sort(), code + " original 列不完整");
    assert.deepEqual(Object.keys(candidate.proposed).sort(), [...CANDIDATE_COLUMNS].sort(), code + " proposed 列不完整");

    const expectedOriginal: CandidateDraft = {
      word: item.word,
      meaning: item.meaning,
      context: item.context,
      phonetic: extra.phonetic,
      partOfSpeech: extra.partOfSpeech,
      explanation: item.explanation,
      unit: item.unit,
      distractor1: extra.distractor1,
      distractor2: extra.distractor2,
      distractor3: extra.distractor3,
    };
    assert.deepEqual(candidate.original, expectedOriginal, code + " original 与原书十列不符");

    for (const key of ["word", "meaning", "phonetic", "partOfSpeech", "unit"] as const) {
      assert.equal(candidate.proposed[key], candidate.original[key], code + " proposed 不应改写 " + key);
    }
    for (const key of CANDIDATE_COLUMNS) {
      assert.ok(typeof candidate.proposed[key] === "string" && candidate.proposed[key].trim().length > 0, code + " proposed." + key + " 不能为空");
    }
  }

  const items = ledger.items.map(item => {
    const extra = extraByCode.get(item.code);
    assert.ok(extra, item.code + " 缺少原书附加列");
    const candidate = candidateByCode.get(item.code) ?? null;

    let candidateView: null | {
      status: string;
      reason: string;
      versionStrategy: RawCandidate["versionStrategy"];
      original: CandidateDraft;
      proposed: CandidateDraft;
      proposedChoices: string[];
    } = null;

    if (candidate) {
      const order = choiceOrder(item.wordId);
      const rawProposedChoices = [
        candidate.proposed.distractor1,
        candidate.proposed.distractor2,
        candidate.proposed.distractor3,
      ];
      rawProposedChoices.splice(extra.rawAnswerIndex, 0, candidate.proposed.meaning);
      const proposedChoices = order.map(idx => rawProposedChoices[idx]);
      assert.equal(proposedChoices[item.answer], candidate.proposed.meaning, item.code + " 候选选项映射不符");
      candidateView = {
        status: candidate.status,
        reason: candidate.reason,
        versionStrategy: candidate.versionStrategy,
        original: candidate.original,
        proposed: candidate.proposed,
        proposedChoices,
      };
    }

    return {
      ...item,
      phonetic: extra.phonetic,
      partOfSpeech: extra.partOfSpeech,
      distractor1: extra.distractor1,
      distractor2: extra.distractor2,
      distractor3: extra.distractor3,
      candidate: candidateView,
    };
  });

  const materialsSha256 = createHash("sha256")
    .update(JSON.stringify({ ledgerMaterialsSha256, candidateSource, items }))
    .digest("hex");

  return {
    materialsSha256,
    ledgerMaterialsSha256,
    candidateSourceSha256: candidateSource[1],
    trialMaterialsSha256: TRIAL_MATERIALS_SHA256,
    items,
  };
}

export type PatchPreviewItem = Awaited<ReturnType<typeof readPatchPreviewMaterials>>["items"][number];
export type PatchPreviewMaterials = Awaited<ReturnType<typeof readPatchPreviewMaterials>>;
