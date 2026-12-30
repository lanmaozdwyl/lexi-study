import { cookies } from "next/headers.js";
import { NextResponse } from "next/server.js";
import { findSession, getDatabase } from "./database.ts";

// Ports on the same loopback host share cookies. Only isolated local previews
// opt in. The default name must keep existing installations signed in.
const previewPort = process.env.LEXI_ISOLATED_PREVIEW === "1"
  ? process.env.LEXI_APP_ORIGIN?.match(/^http:\/\/127\.0\.0\.1:(\d{1,5})$/)?.[1]
  : undefined;
export const SESSION_COOKIE = previewPort ? "lexi_preview_" + previewPort : "lexi_session";
export class ApiError extends Error {
  status: number;
  retryAfter?: number;
  constructor(status: number, message: string, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
export function failure(error: unknown) {
  if (error instanceof ApiError) {
    const response = json({ error: error.message }, error.status);
    if (error.retryAfter !== undefined && Number.isFinite(error.retryAfter)) {
      response.headers.set("Retry-After", String(error.retryAfter));
    }
    return response;
  }
  console.error("Account API failed:", error instanceof Error ? error.message : "Unknown error");
  return json({ error: "服务暂时不可用，请稍后再试。" }, 503);
}
export async function requestBody(request: Request): Promise<Record<string, unknown>> {
  const expectedOrigin = process.env.LEXI_APP_ORIGIN ?? new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin || request.headers.get("sec-fetch-site") === "cross-site") throw new ApiError(403, "请从本站页面提交操作。");
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ApiError(415, "请使用 JSON 格式。");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "提交内容为空。");
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 256_000) { await reader.cancel(); throw new ApiError(413, "提交内容过大，请分批同步。"); }
    chunks.push(value);
  }
  try {
    const data: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error();
    return data as Record<string, unknown>;
  } catch { throw new ApiError(400, "提交内容无法读取。"); }
}
export async function requireAccount() {
  const account = findSession(getDatabase(), (await cookies()).get(SESSION_COOKIE)?.value);
  if (!account) throw new ApiError(401, "登录已过期，请重新登录。未同步记录会保留在此浏览器。");
  return account;
}
export function attachSession(response: NextResponse, request: Request, token: string) {
  response.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: new URL(process.env.LEXI_APP_ORIGIN ?? request.url).protocol === "https:", path: "/", maxAge: 30 * 86_400 });
  return response;
}
