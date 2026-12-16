import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const usage = "用法  npm run check:public -- https://你的域名 [--wait]";

export function parseOrigin(input: string) {
  if (!/^https:\/\/[^\s/@?#\\]+\/?$/.test(input) || !URL.canParse(input)) throw new Error(usage);
  return new URL(input).origin;
}

function networkMessage(error: unknown) {
  const code = ((error as Error)?.cause as NodeJS.ErrnoException)?.code ?? "";
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) return "本机 DNS 解析失败";
  if (/CERT|TLS|SSL|ISSUER/.test(code)) return "HTTPS 证书或 TLS 连接异常";
  if (/TIMEOUT|TIMEDOUT/.test(code) || (error as Error)?.name === "TimeoutError") return "请求超时";
  return "连接或响应读取失败";
}

// Only fetch this deployment, without credentials or cross-host redirects.
export async function checkPublicAccess(input: string, request = fetch) {
  const origin = parseOrigin(input);
  const timings: string[] = [];
  async function read(path: string, type: RegExp, api = false) {
    const start = performance.now();
    let response: Response;
    let body: string;
    try {
      response = await request(origin + path, {
        credentials: "omit", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15_000),
      });
      body = await response.text();
    } catch (error) {
      throw new Error(`${path} ${networkMessage(error)}`);
    }
    const { status, headers } = response;
    if (status !== 200) throw new Error(`${path} HTTP ${status}`);
    if (!type.test(headers.get("content-type") ?? "") || !body.trim()) throw new Error(`${path} 返回类型或内容异常`);
    if (api && !/(?:^|,)\s*no-store\s*(?:,|$)/i.test(headers.get("cache-control") ?? "")) {
      throw new Error(`${path} 缺少 no-store`);
    }
    if (path === "/api/health" && !/(?:^|;)\s*max-age=[1-9]\d*\s*(?:;|$)/i.test(headers.get("strict-transport-security") ?? "")) {
      throw new Error("缺少有效 HSTS，请核对 HTTPS 构建配置");
    }
    timings.push(`${path} ${Math.round(performance.now() - start)} ms`);
    return body;
  }

  async function json(path: string) {
    const body = await read(path, /^application\/json(?:\s*;|$)/i, true);
    try { return JSON.parse(body); } catch { throw new Error(`${path} 返回了无效 JSON`); }
  }
  const health = await json("/api/health");
  if (health?.status !== "ok" || health.database !== "ok") throw new Error("应用或数据库未就绪");
  const guest = await json("/api/account");
  if (guest?.account !== null || guest.publicConfig?.inviteRequired !== true) throw new Error("匿名状态或邀请码策略不符合试用配置");
  const page = await read("/study", /^text\/html(?:\s*;|$)/i);
  const script = page.match(/<script\b[^>]*\ssrc="(\/_next\/static\/chunks\/[\w.-]+\.js)"/i)?.[1];
  if (!script || !/<title>[^<]*词舟/.test(page)) throw new Error("学习页缺少词舟标题或前端脚本");
  const source = await read(script, /^(?:application|text)\/javascript(?:\s*;|$)/i);
  if (source.trimStart().startsWith("<")) throw new Error("脚本地址返回了网页");
  return timings;
}

async function main([url, option, ...extra]: string[]) {
  if (!url || (option !== undefined && option !== "--wait") || extra.length) throw new Error(usage);
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") throw new Error("请开启 TLS 证书校验");
  const origin = parseOrigin(url);
  const start = performance.now();
  for (;;) {
    try {
      const result = await checkPublicAccess(origin);
      console.log(result.join("\n"), "\n当前网络的 HTTPS 抽查通过。手机出题和作答仍需实测。");
      return;
    } catch (error) {
      const elapsed = Math.round((performance.now() - start) / 1000);
      if (!option || elapsed + 15 > 480) throw error;
      console.warn(`已等待 ${elapsed} 秒，${(error as Error).message}，15 秒后重试`);
      await sleep(15_000);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
