import { aiConfigurationStatus, AiError, assertAiPubliclyEnabled } from "@/lib/server/ai-config";
import { practiceWords, submitTranslation } from "@/lib/server/ai-service";
import { getDatabase, readServerProgress } from "@/lib/server/database";
import { failure, json, requestBody, requireAccount } from "@/lib/server/http";

function aiFailure(error: unknown) {
  if (!(error instanceof AiError)) return failure(error);
  const response = json({ error: error.message, code: error.code }, error.status);
  if (error.retryAfter) response.headers.set("Retry-After", String(error.retryAfter));
  return response;
}
export async function GET() {
  try {
    const account = await requireAccount();
    const { progress } = readServerProgress(getDatabase(), account);
    return json({ account: { id: account.id, displayName: account.displayName }, ...aiConfigurationStatus(), words: practiceWords(progress) });
  } catch (error) { return aiFailure(error); }
}
export async function POST(request: Request) {
  try {
    const account = await requireAccount();
    const body = await requestBody(request);
    assertAiPubliclyEnabled();
    const { progress } = readServerProgress(getDatabase(), account);
    const feedback = await submitTranslation(account, progress, body);
    return json({ source: "model", feedback });
  } catch (error) { return aiFailure(error); }
}
