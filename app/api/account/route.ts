import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { consumeAuthAttempt, createAccount, findSession, getDatabase, hashToken, issueSession, readServerProgress } from "@/lib/server/database";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { ApiError, attachSession, failure, json, requestBody, SESSION_COOKIE } from "@/lib/server/http";
import { normalizeProgress } from "@/lib/study-engine";
import { validateImportedCollection } from "@/lib/server/validation";

export async function GET() {
  try {
    const db = getDatabase();
    const account = findSession(db, (await cookies()).get(SESSION_COOKIE)?.value);
    return json(account ? readServerProgress(db, account) : { account: null });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    const body = await requestBody(request);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new ApiError(400, "用户名需为 3–24 位字母、数字或下划线。");
    if (password.length < 10 || password.length > 128) throw new ApiError(400, "密码长度需为 10–128 位。");
    if (body.action !== "signup" && body.action !== "login") throw new ApiError(400, "请选择注册或登录。");
    const db = getDatabase();
    if (!consumeAuthAttempt(db, username)) throw new ApiError(429, "尝试次数较多，请 15 分钟后再试。");
    let account;
    if (body.action === "signup") {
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
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
    return response;
  } catch (error) { return failure(error); }
}
