import { createProgress, normalizeProgress } from "../lib/study-engine.ts";
import { reduceProgress } from "../lib/server/progress-reducer.ts";
import { validateOperations, validateImportedCollection } from "../lib/server/validation.ts";
import type { ServerProgress } from "../lib/sync-types.ts";

export type Secrets = {
  LEXI_SUPABASE_URL: string;
  LEXI_SUPABASE_PUBLISHABLE_KEY: string;
  LEXI_RPC_TOKEN: string;
  LEXI_INVITE_CODES: string;
};
type Payload = Record<string, unknown>;
type Result = ServerProgress & { status?: number; database?: string; seen: string[]; goalAt: string; bookAt: string; conflict?: boolean };
const encoder = new TextEncoder();
const publicConfig = { inviteRequired: true, aiHidden: true };
const cookieName = "__Host-lexi_session";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Strict-Transport-Security": "max-age=31536000" };
class Problem extends Error {
  constructor(public status: number, message: string) { super(message); }
}
function json(value: unknown, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...headers, ...extra } });
}
function hex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
}
async function hash(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
function credentials(token: string) {
  return { "Set-Cookie": cookieName + "=" + token + "; HttpOnly; Path=/; Secure; SameSite=Lax; Max-Age=" + (token ? 2592000 : 0) };
}
async function bodyOf(req: Request) {
  if (req.headers.get("Origin") !== new URL(req.url).origin || req.headers.get("Sec-Fetch-Site") === "cross-site") throw new Problem(403, "请从本站提交。");
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get("Content-Type") || "")) throw new Problem(415, "请使用 JSON。");
  const stream = req.body?.getReader();
  if (!stream) throw new Problem(400, "提交内容为空。");
  const decoder = new TextDecoder();
  let size = 0, raw = "";
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    size += value.byteLength;
    if (size > 256000) { await stream.cancel(); throw new Problem(413, "提交内容过大，请分批同步。"); }
    raw += decoder.decode(value, { stream: true });
  }
  try {
    const body = JSON.parse(raw + decoder.decode());
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error();
    return body as Payload;
  } catch { throw new Problem(400, "提交内容无法读取。"); }
}
const clean = (value: unknown) => typeof value === "string" ? value : "";
const state = (result: Result) => ({ account:result.account, progress:normalizeProgress(result.progress), revision:result.revision });

export async function api(request: Request, env: Secrets) {
  const path = new URL(request.url).pathname, method = request.method;
  const token = request.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-lexi_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const session = token ? await hash(token) : "";
  const ip = await hash(request.headers.get("CF-Connecting-IP") || "local");
  const invited = env.LEXI_INVITE_CODES?.split(",").map(s => s.trim()).filter(Boolean);
  async function rpc(action: string, fields: Payload = {}): Promise<Result> {
    const key = env.LEXI_SUPABASE_PUBLISHABLE_KEY;
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.LEXI_SUPABASE_URL) || !key?.startsWith("sb_publishable_")
        || !/^[a-f0-9]{64}$/.test(env.LEXI_RPC_TOKEN) || !invited?.length) throw Error();
    // Older workerd dates reject redirect:"error" before the request is sent.
    // Never forward the credential. Treat all 3xx responses as failures below.
    const reply = await fetch(env.LEXI_SUPABASE_URL + "/rest/v1/rpc/lexi_pages", {
      method:"POST", redirect:"manual", headers:{ apikey:key, "Content-Type":"application/json", "X-Lexi-Key":env.LEXI_RPC_TOKEN },
      body:JSON.stringify({action,arg:{ ...fields,session,ip }}), signal:AbortSignal.timeout(10000),
    });
    if (!reply.ok) throw Error();
    const result = await reply.json() as Result;
    if (result.status === 429) throw new Problem(429,"请求过于频繁，请稍后再试。");
    if (result.status === 403) throw new Problem(403,"需要有效的邀请码才能注册。");
    if (result.status === 409) throw new Problem(409,"这个用户名已被使用，请换一个。");
    if (result.status === 401) throw new Problem(401,action==="login" ? "用户名或密码不正确。" : action==="change-password" ? "当前密码不正确或会话已过期。" : "登录已过期，请重新登录。");
    if (typeof result.status === "number") throw Error();
    return result;
  }
  try {
    if (path === "/api/health" && method === "GET") {
      const health = await rpc("health");
      if (health.database!=="ok") throw Error();
      return json({status:"ok", database:"ok", timestamp:new Date().toISOString()});
    }
    if (path === "/api/ai/feedback") return json({error:"AI 翻译入口当前未开放。",code:"AI_DISABLED"},503);
    if (path === "/api/account" && method === "GET") {
      if (session) {
        try { return json({ ...state(await rpc("read")), publicConfig }); }
        catch (err) { if (!(err instanceof Problem && err.status===401)) throw err; }
      }
      return json({account:null,publicConfig});
    }
    if (path === "/api/account" && method === "DELETE") {
      await bodyOf(request);
      if (session) await rpc("logout");
      return json({ok:true},200,credentials(""));
    }
    if (path === "/api/account" && method === "POST") {
      const body = await bodyOf(request);
      const action = body.action;
      const nextToken = hex(crypto.getRandomValues(new Uint8Array(32)));
      const fields: Payload = {newSession:await hash(nextToken)};
      if (action==="change-password") {
        const current = clean(body.currentPassword), next = clean(body.newPassword);
        if (!current || next.length < 10 || next.length > 128 || current === next) throw new Problem(400,"请填写当前密码以及不同的 10–128 位新密码。");
        fields.password = await hash(current);
        fields.nextPassword = await hash(next);
      } else if (action==="signup" || action==="login") {
        const username = clean(body.username).trim().toLowerCase(), password = clean(body.password);
        if (!/^[a-z0-9_]{3,24}$/.test(username) || password.length<10 || password.length>128) throw new Problem(400,"请检查用户名和密码长度。");
        fields.username = username;
        // Fixed length input avoids bcrypt's 72-byte truncation for Unicode passwords.
        fields.password = await hash(password);
        if (action==="signup") {
          const name = clean(body.displayName).trim();
          if (!name || name.length>24) throw new Problem(400,"学习昵称需为 1–24 个字符。");
          fields.displayName = name;
          const candidate = await hash(clean(body.inviteCode).trim());
          fields.invited = (await Promise.all((invited || []).map(hash))).includes(candidate);
          try {
            const progress = body.progress ? normalizeProgress(body.progress) : createProgress();
            validateImportedCollection(body.progress,progress);
            fields.progress = progress;
          } catch { throw new Problem(400,"本地进度格式有误。"); }
        }
      } else throw new Problem(400,"请选择注册或登录。");
      return json(state(await rpc(action, fields)),200,credentials(nextToken));
    }
    if (method==="GET" && (path==="/api/progress" || path==="/api/account/export")) {
      if (!session) throw new Problem(401,"请先登录。");
      const data = state(await rpc("read"));
      if (path==="/api/progress") return json(data);
      const exportedAt = new Date().toISOString();
      return json({schemaVersion:1,exportedAt,...data},200,{"Content-Disposition":'attachment; filename="lexi-study-export-' + exportedAt.replace(/[:.]/g,"-") + '.json"'});
    }
    if (method==="POST" && path==="/api/progress") {
      const body = await bodyOf(request);
      if (!session) throw new Problem(401,"请先登录。");
      const ops = body.operations;
      if (!Array.isArray(ops) || !ops.length || ops.length>100 || ops.some(o=>typeof o?.id!=="string" || !/^[a-f0-9-]{36}$/.test(o.id))) throw new Problem(400,"同步记录格式有误。");
      const ids = ops.map(o=>o.id as string);
      for (let attempt=0;attempt<3;attempt++) {
        const snapshot = await rpc("prepare",{ids});
        if (body.accountId!==snapshot.account.id) throw new Problem(409,"账号已切换，请刷新后重试。");
        const seen = new Set(snapshot.seen);
        const pending = ops.filter(o=>{ if(seen.has(o.id)) return false; seen.add(o.id); return true; });
        if (!pending.length) return json({...state(snapshot),acknowledged:ids});
        const progress = normalizeProgress(snapshot.progress);
        let changes;
        try {
          const validated = validateOperations(pending, Date.now(), progress);
          changes = reduceProgress(progress, validated, snapshot.goalAt, snapshot.bookAt);
        } catch { throw new Problem(400,"同步记录格式有误。"); }
        const result = await rpc("commit",{ids:pending.map(o=>o.id), revision:snapshot.revision,...changes});
        if (!result.conflict) return json({account:snapshot.account,revision:result.revision,progress:changes.progress,acknowledged:ids});
      }
      throw new Problem(409,"其他设备正在同步，请重试。");
    }
    return json({error:"请求路径或方法无效。"},404);
  } catch (err) {
    if (err instanceof Problem) return json({error:err.message},err.status,err.status===429?{"Retry-After":path==="/api/progress"?"60":"900"}:{});
    return json({error:"服务暂时不可用，请稍后再试。"},503);
  }
}
