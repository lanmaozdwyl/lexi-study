import type { AiPublicMode } from "../ai/feedback.ts";

export type { AiPublicMode };

export class AiError extends Error {
  status: number;
  code: string;
  retryAfter?: number;
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message); this.status = status; this.code = code; this.retryAfter = retryAfter;
  }
}
export type AiConfig = { apiKey: string; endpoint: string; model: string; timeoutMs: number };

const PUBLIC_MODES: readonly AiPublicMode[] = ["auto", "coming-soon", "hidden", "enabled"];

export function readAiPublicMode(env: Record<string, string | undefined> = process.env): AiPublicMode {
  const raw = env.LEXI_AI_PUBLIC_MODE?.trim().toLowerCase();
  if (raw && PUBLIC_MODES.includes(raw as AiPublicMode)) return raw as AiPublicMode;
  return "auto";
}

export function assertAiPubliclyEnabled(env: Record<string, string | undefined> = process.env): AiPublicMode {
  const mode = readAiPublicMode(env);
  if (mode === "coming-soon") throw new AiError(503, "AI_COMING_SOON", "AI 翻译点评公测筹备中，暂未开放。");
  if (mode === "hidden") throw new AiError(503, "AI_DISABLED", "AI 翻译入口当前未开放。");
  return mode;
}

export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  assertAiPubliclyEnabled(env);
  const apiKey = env.LEXI_AI_API_KEY?.trim();
  const model = env.LEXI_AI_MODEL?.trim();
  if (!apiKey || !model) throw new AiError(503, "AI_NOT_CONFIGURED", "尚未配置 AI 服务");
  try {
    const base = new URL(env.LEXI_AI_BASE_URL?.trim() || "https://api.openai.com/v1");
    // Plain HTTP is only useful for a local compatible service or an isolated test stub.
    if ((base.protocol !== "https:" && !(base.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))) || base.username || base.password || base.search || base.hash) throw new Error();
    base.pathname = base.pathname.replace(/\/$/, "") + "/chat/completions";
    const timeoutMs = Number(env.LEXI_AI_TIMEOUT_MS ?? 12000);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 20000 || model.length > 200 || /[\r\n]/.test(apiKey)) throw new Error();
    return { apiKey, endpoint: base.toString(), model, timeoutMs };
  } catch { throw new AiError(503, "AI_CONFIG_INVALID", "AI 服务配置有误，请联系管理员。"); }
}
export function aiConfigurationStatus(env: Record<string, string | undefined> = process.env): {
  configured: boolean;
  publicMode: AiPublicMode;
  serviceMessage: string;
} {
  const mode = readAiPublicMode(env);
  if (mode === "coming-soon") return { configured: false, publicMode: "coming-soon", serviceMessage: "AI 翻译点评公测筹备中 · 暂未开放" };
  if (mode === "hidden") return { configured: false, publicMode: "hidden", serviceMessage: "AI 翻译入口当前未开放，可继续使用语境练习、错题本与专项复习。" };
  try {
    readAiConfig(env);
    return { configured: true, publicMode: "enabled", serviceMessage: "AI 服务已配置，提交后由模型生成点评。" };
  } catch (error) {
    return { configured: false, publicMode: mode, serviceMessage: error instanceof AiError ? error.message : "AI 服务暂不可用。" };
  }
}
