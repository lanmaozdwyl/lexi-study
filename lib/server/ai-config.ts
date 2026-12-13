export class AiError extends Error {
  status: number;
  code: string;
  retryAfter?: number;
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message); this.status = status; this.code = code; this.retryAfter = retryAfter;
  }
}
export type AiConfig = { apiKey: string; endpoint: string; model: string; timeoutMs: number };
export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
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
export function aiConfigurationStatus() {
  try { readAiConfig(); return { configured: true, serviceMessage: "AI 服务已配置，提交后由模型生成点评。" }; }
  catch (error) { return { configured: false, serviceMessage: error instanceof AiError ? error.message : "AI 服务暂不可用。" }; }
}
