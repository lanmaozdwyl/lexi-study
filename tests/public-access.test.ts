import assert from "node:assert/strict";
import test from "node:test";
import { checkPublicAccess, parseOrigin } from "../scripts/verify-public-access.mts";

const origin = "https://lexi.example";
const script = "/_next/static/chunks/study-v1.js";
const headers = { "cache-control": "no-store", "strict-transport-security": "max-age=31536000; includeSubDomains" };
const health = { status: "ok", database: "ok" };
const guest = { account: null, publicConfig: { inviteRequired: true } };

function fixture(replace: Record<string, Response> = {}, calls: string[] = []): typeof fetch {
  const replies: Record<string, Response> = {
    "/api/health": Response.json(health, { headers }),
    "/api/account": Response.json(guest, { headers }),
    "/study": new Response(`<title>词舟</title><script async src="${script}"></script>`, { headers: { "content-type": "text/html" } }),
    [script]: new Response("void 0", { headers: { "content-type": "application/javascript; charset=utf-8" } }),
    ...replace,
  };
  return async (input, options) => {
    const url = new URL(String(input));
    assert.equal(url.origin, origin);
    assert.equal(options?.method ?? "GET", "GET");
    assert.equal(options?.redirect, "manual");
    assert.equal(options?.credentials, "omit");
    assert.equal(options?.cache, "no-store");
    assert.ok(options?.signal);
    calls.push(url.pathname);
    return replies[url.pathname];
  };
}

test("公网抽查只接受无凭据的 HTTPS 站点根地址", () => {
  assert.equal(parseOrigin(origin + "/"), origin);
  assert.equal(parseOrigin("https://localhost:42234"), "https://localhost:42234");
  for (const url of ["", "http://lexi.example", "https://u:p@lexi.example", origin + "/study", origin + "?secret", origin + "#a", origin + "\\x"]) {
    assert.throws(() => parseOrigin(url), /用法/);
  }
});

test("公网抽查验证健康、访客邀请策略、学习页和该页实际引用的同源脚本", async () => {
  const calls: string[] = [];
  const timings = await checkPublicAccess(origin, fixture({}, calls));
  assert.deepEqual(calls, ["/api/health", "/api/account", "/study", script]);
  assert.equal(timings.length, 4);
});

test("访客站必须显式选择，不能让生产数据库检查误通过", async () => {
  const preview = () => fixture({
    "/api/health": Response.json({ status: "ok", mode: "guest", database: "disabled" }, { headers }),
    "/api/account": Response.json({ account: null, publicConfig: { guestOnly: true, aiHidden: true, inviteRequired: true } }, { headers }),
  });
  assert.equal((await checkPublicAccess(origin, preview(), "guest")).length, 4);
  await assert.rejects(checkPublicAccess(origin, preview()), /数据库/);
  await assert.rejects(checkPublicAccess(origin, fixture(), "guest"), /独立访客版/);
});

test("健康与账号接口混用两个站点时拒绝通过", async () => {
  const healthOnly = fixture({
    "/api/health": Response.json({ status: "ok", mode: "guest", database: "disabled" }, { headers }),
  });
  const accountOnly = fixture({
    "/api/account": Response.json({ account: null, publicConfig: { guestOnly: true, aiHidden: true, inviteRequired: true } }, { headers }),
  });
  await assert.rejects(checkPublicAccess(origin, healthOnly, "guest"), /站点类型/);
  await assert.rejects(checkPublicAccess(origin, accountOnly), /站点类型/);
});

test("隧道跳转、占位页面、数据库异常与缺失的安全响应头都不能通过", async () => {
  for (const [reply, error] of [
    [Response.redirect("https://another.example/"), /HTTP 302/],
    [new Response("No tunnel here", { status: 404 }), /HTTP 404/],
    [new Response("<html>入口已变更</html>"), /类型或内容/],
    [Response.json({ ...health, database: "unavailable" }, { headers }), /数据库/],
    [Response.json(health), /no-store/],
    [Response.json(health, { headers: { ...headers, "strict-transport-security": "max-age=0" } }), /HSTS/],
  ] as const) {
    await assert.rejects(checkPublicAccess(origin, fixture({ "/api/health": reply })), error);
  }
});

test("已有账号、开放注册和异常响应均拒绝且不显示响应正文", async () => {
  for (const body of [{ ...guest, account: { displayName: "private" } }, { account: null, publicConfig: { inviteRequired: false } }, null]) {
    await assert.rejects(checkPublicAccess(origin, fixture({ "/api/account": Response.json(body, { headers }) })), /^Error: 匿名状态或邀请码策略不符合试用配置$/);
  }
  const broken = new Response("private", { headers: { ...headers, "content-type": "application/json" } });
  await assert.rejects(checkPublicAccess(origin, fixture({ "/api/account": broken })), /^Error: \/api\/account 返回了无效 JSON$/);
});

test("拒绝第三方脚本和伪装的资源响应", async () => {
  const foreign = new Response('<title>词舟</title><script src="https://other.example/study.js"></script>', { headers: { "content-type": "text/html" } });
  await assert.rejects(checkPublicAccess(origin, fixture({ "/study": foreign })), /前端脚本/);
  const html = new Response("<html>登录</html>", { headers: { "content-type": "text/javascript" } });
  await assert.rejects(checkPublicAccess(origin, fixture({ [script]: html })), /脚本地址/);
});

test("区分 DNS、证书与连接超时", async () => {
  for (const [code, reason] of [["ENOTFOUND", /DNS/], ["CERT_HAS_EXPIRED", /证书/], ["UND_ERR_CONNECT_TIMEOUT", /超时/]] as const) {
    await assert.rejects(checkPublicAccess(origin, async () => { throw new Error("fetch failed", { cause: { code } }); }), reason);
  }
});
