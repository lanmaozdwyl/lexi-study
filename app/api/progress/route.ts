import { applyOperations, getDatabase, readServerProgress } from "@/lib/server/database";
import { ApiError, failure, json, requestBody, requireAccount } from "@/lib/server/http";
import { enforceRateLimit, rateLimitRules } from "@/lib/server/rate-limit";
import { validateOperations } from "@/lib/server/validation";

export async function GET() {
  try { return json(readServerProgress(getDatabase(), await requireAccount())); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const body = await requestBody(request);
    const account = await requireAccount();
    const db = getDatabase();
    enforceRateLimit(db, request, "progress-post", { ...rateLimitRules().progress, accountKey: account.id });
    if (body.accountId !== account.id) throw new ApiError(409, "账号已在其他页面切换，请刷新后重试。");
    let operations;
    try { operations = validateOperations(body.operations, Date.now(), readServerProgress(db, account).progress); }
    catch (error) { throw new ApiError(400, error instanceof Error ? error.message : "同步数据有误。"); }
    return json(applyOperations(db, account, operations));
  } catch (error) { return failure(error); }
}
