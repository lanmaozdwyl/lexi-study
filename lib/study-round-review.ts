import type { WordItem } from "./study-data.ts";
import type { RoundAnswer } from "./study-round.ts";

// Order the next practice queue by the last demonstrated difficulty. Each
// word gets just one row, even if it was attempted at all three stages.
const groups = [
  { key: "missed", label: "还需再练", practice: true },
  { key: "uncertain", label: "自评模糊", practice: true },
  { key: "unverified", label: "重测仅自评", practice: true },
  { key: "corrected", label: "拼写已改对", practice: true },
  { key: "hinted", label: "提示后答对", practice: true },
  { key: "recovered", label: "重测改对", note: "巩固通过", practice: false },
  { key: "retried", label: "重测改对", practice: false },
  { key: "unassisted", label: "重测通过", practice: false },
  { key: "consolidated", label: "巩固通过", practice: false },
  { key: "second", label: "二阶通过", practice: false },
  { key: "first", label: "首答正确", practice: false },
  { key: "familiar", label: "自评熟悉", practice: false },
] as const;

type Result = (typeof groups)[number]["key"];

function resultFor(answer: RoundAnswer): Result {
  const { retry, consolidation: step } = answer;
  const latest = step ?? retry ?? answer;
  if (latest.outcome !== "independent") return latest.outcome;
  if (!step) {
    const selfRating = (retry ?? answer).selfRating;
    if (selfRating === "hard") return "uncertain";
    if (selfRating) return retry ? "unverified" : "familiar";
  }

  const passedRetry = retry?.outcome === "independent" && !retry.selfRating;
  const recovered = step?.recovered || (passedRetry && answer.outcome === "missed");
  if (step?.final) return recovered ? "recovered" : "consolidated";
  if (recovered) return "retried";
  if (passedRetry) return "unassisted";
  return step ? "second" : "first";
}

export function studyRoundReview(answers: RoundAnswer[]) {
  const buckets = new Map<Result, WordItem[]>();
  for (const answer of answers) {
    const result = resultFor(answer);
    const list = buckets.get(result) ?? [];
    list.push(answer.word);
    buckets.set(result, list);
  }
  const rows = groups.flatMap(group => {
    const words = buckets.get(group.key);
    return words ? [{ ...group, words }] : [];
  });
  return {
    rows,
    focus: rows.flatMap(row => row.practice ? row.words : []),
  };
}
