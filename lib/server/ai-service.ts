import { MAX_TRANSLATION_LENGTH, type PracticeWord } from "../ai/feedback.ts";
import { catalogWords } from "../study-catalog.ts";
import type { StudyProgress } from "../study-engine.ts";
import type { Account } from "../sync-types.ts";
import { AiError, readAiConfig } from "./ai-config.ts";
import { aiRequestLimiter } from "./ai-limits.ts";
import { generateFeedback } from "./ai-provider.ts";

export function practiceWords(progress: StudyProgress): PracticeWord[] {
  return catalogWords(progress, false).map(({ id, word, context }) => ({ id, word, context }));
}
export async function submitTranslation(account: Account, progress: StudyProgress, body: Record<string, unknown>, dependencies = { readConfig: readAiConfig, limiter: aiRequestLimiter, generate: generateFeedback }) {
  if (body.accountId !== account.id) throw new AiError(409, "ACCOUNT_CHANGED", "账号已切换，请刷新练习后重试。");
  if (Object.keys(body).some((key) => !["accountId", "wordId", "translation"].includes(key))) throw new AiError(400, "AI_INVALID_INPUT", "只需提交词条编号和译文，请刷新页面后重试。");
  if (typeof body.wordId !== "string" || body.wordId.length > 200 || typeof body.translation !== "string" || !body.translation.trim() || body.translation.length > MAX_TRANSLATION_LENGTH) throw new AiError(400, "AI_INVALID_INPUT", `请填写 1–${MAX_TRANSLATION_LENGTH} 字的中文译文。`);
  const word = catalogWords(progress, false).find((item) => item.id === body.wordId);
  if (!word) throw new AiError(403, "AI_WORD_FORBIDDEN", "词条不可用，请刷新并选择当前账号的词条。自定义词书需先同步且未归档。");
  const config = dependencies.readConfig(); // Missing configuration never consumes the budget.
  const release = dependencies.limiter.acquire(account.id);
  try { return await dependencies.generate(config, word, body.translation.trim()); }
  finally { release(); }
}
