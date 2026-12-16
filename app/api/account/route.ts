import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { readAiPublicMode } from "@/lib/server/ai-config";
import { changePasswordAndRotateSession, consumeAuthAttempt, createAccount, findSession, getDatabase, hashToken, issueSession, readServerProgress } from "@/lib/server/database";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { ApiError, attachSession, failure, json, requestBody, requireAccount, SESSION_COOKIE } from "@/lib/server/http";
import { getPublicAuthConfig, verifyInviteCode } from "@/lib/server/public-auth";
import { enforceRateLimit, rateLimitRules } from "@/lib/server/rate-limit";
import { normalizeProgress } from "@/lib/study-engine";
import { validateImportedCollection } from "@/lib/server/validation";

export async function GET() {
  try {
    const db = getDatabase();
    const account = findSession(db, (await cookies()).get(SESSION_COOKIE)?.value);
    const publicAuth = getPublicAuthConfig();
    const publicConfig = readAiPublicMode() === "hidden" ? { ...publicAuth, aiHidden: true } : publicAuth;
    return json(account ? { ...readServerProgress(db, account), publicConfig } : { account: null, publicConfig });
  } catch (error) { return failure(error); }
}

async function handleChangePassword(request: Request, body: Record<string, unknown>) {
  const account = await requireAccount();
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword) throw new ApiError(400, "请输入当前密码。");
  if (newPassword.length < 10 || newPassword.length > 128) throw new ApiError(400, "新密码长度需为 10–128 位。");
  if (newPassword === currentPassword) throw new ApiError(400, "新密码不能与当前密码相同。");
  const db = getDatabase();
  enforceRateLimit(db, request, "account-password", { ...rateLimitRules().password, accountKey: account.id });
  if (!consumeAuthAttempt(db, "pw:" + account.username)) throw new ApiError(429, "尝试次数较多，请 15 分钟后再试。", 900);
  const row = db.prepare("SELECT password_hash AS passwordHash FROM users WHERE id = ?").get(account.id) as { passwordHash: string } | undefined;
  if (!row || !await verifyPassword(currentPassword, row.passwordHash)) throw new ApiError(401, "当前密码不正确。");
  const passwordHash = await hashPassword(newPassword);
  const { token } = changePasswordAndRotateSession(db, account.id, account.username, passwordHash);
  return attachSession(json(readServerProgress(db, account)), request, token);
}

export async function POST(request: Request) {
  try {
    const body = await requestBody(request);
    if (body.action === "change-password") return await handleChangePassword(request, body);
    if (body.action !== "signup" && body.action !== "login") throw new ApiError(400, "请选择注册或登录。");
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new ApiError(400, "用户名需为 3–24 位字母、数字或下划线。");
    if (password.length < 10 || password.length > 128) throw new ApiError(400, "密码长度需为 10–128 位。");
    const db = getDatabase();
    if (body.action === "signup") {
      enforceRateLimit(db, request, "account-signup", { ...rateLimitRules().signup, accountKey: username });
    } else {
      enforceRateLimit(db, request, "account-login", { ...rateLimitRules().login, accountKey: username });
    }
    if (!consumeAuthAttempt(db, username)) throw new ApiError(429, "尝试次数较多，请 15 分钟后再试。", 900);
    let account;
    if (body.action === "signup") {
      if (!verifyInviteCode(body.inviteCode)) throw new ApiError(403, "需要有效的邀请码才能注册。");
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (!displayName || displayName.length > 24) throw new ApiError(400, "学习昵称需为 1–24 个字符。");
      if (db.prepare("SELECT id FROM users WHERE username = ?").get(username)) throw new ApiError(409, "这个用户名已被使用，请换一个。");
      account = { id: randomUUID(), username, displayName };
      const seed = body.progress ? normalizeProgress(body.progress) : undefined;
      if (seed) {
        try { validateImportedCollection(body.progress, seed); }
        catch { throw new ApiError(400, "本地生词本记录有误。"); }
      }
      const passwordHash = await hashPassword(password);
      try { createAccount(db, account, passwordHash, seed); }
      catch (error) {
        if ((error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE") throw new ApiError(409, "这个用户名已被使用，请换一个。");
        throw error;
      }
    } else {
      const row = db.prepare("SELECT id, username, display_name AS displayName, password_hash AS passwordHash FROM users WHERE username = ?").get(username) as { id: string; username: string; displayName: string; passwordHash: string } | undefined;
      if (!await verifyPassword(password, row?.passwordHash) || !row) throw new ApiError(401, "用户名或密码不正确。");
      account = { id: row.id, username: row.username, displayName: row.displayName };
    }
    db.prepare("DELETE FROM auth_attempts WHERE key = ?").run(username);
    const previousToken = (await cookies()).get(SESSION_COOKIE)?.value;
    if (previousToken) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(previousToken));
    return attachSession(json(readServerProgress(db, account)), request, issueSession(db, account.id));
  } catch (error) { return failure(error); }
}

export async function DELETE(request: Request) {
  try {
    await requestBody(request);
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (token) getDatabase().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    const response = json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(process.env.LEXI_APP_ORIGIN ?? request.url).protocol === "https:",
    });
    return response;
  } catch (error) { return failure(error); }
}
