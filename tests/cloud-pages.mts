import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { build } from "esbuild";
import type { Secrets } from "../cloud/api.ts";
import { shellAsset } from "../cloud/routes.mjs";

const id = "custom-" + "d".repeat(64);
for (const path of [
  "/words/" + id + "-w1",
  "/wordbooks/" + id,
  "/wordbooks/" + id + "/edit",
  "/study/" + id + "-w2",
  "/words/listen/" + id,
  "/words/dict-allocate",
  "/study/dict-allocate",
  "/wordbooks/official-cet4",
]) {
  for (const suffix of ["", ".txt", "/__next._tree.txt", "/__next.!KHdvcmtzcGFjZSk.cloud-item.__PAGE__.txt"]) {
    assert.equal(shellAsset(path + suffix), "/cloud-item" + suffix);
  }
}
for (const path of ["/account", "/wordbooks/starter/nature", "/wordbooks/custom-x", "/words/" + id, "/wordbooks/" + id + "/other.txt"]) {
  assert.equal(shellAsset(path), null);
}
assert.equal(shellAsset("/offline.html"), "/offline-shell");

// Exercise the actual Worker bundle and PostgreSQL functions offline. Nothing calls Supabase.
async function bundleWorker(guest: boolean) {
  const bundled = await build({ entryPoints:[guest ? "cloud/guest-worker.ts" : "cloud/worker.ts"], bundle:true, write:false, format:"esm",platform:"browser" });
  if (guest) assert.doesNotMatch(bundled.outputFiles[0].text, /lexi_pages|LEXI_SUPABASE|LEXI_RPC_TOKEN|LEXI_INVITE_CODES/);
  return (await import("data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].contents).toString("base64"))).default;
}
const worker = await bundleWorker(false);
const guestWorker = await bundleWorker(true);
const db = await PGlite.create({ extensions:{pgcrypto} });
const migration = readFileSync("cloud/supabase.sql","utf8");
const origin="https://lexi.example.invalid";
const env: Secrets = {
  LEXI_SUPABASE_URL:"https://abcdefghijklmnopqrst.supabase.co", LEXI_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_local",
  LEXI_RPC_TOKEN:"a".repeat(64), LEXI_INVITE_CODES:"invite-local",
};
async function headers(token?: string) {
  await db.query("select set_config('request.headers',$1,false)", [JSON.stringify({"x-lexi-key":token})]);
}
const original = globalThis.fetch;
let failure: unknown;
try {
  // Even with bindings and a plausible session cookie, no preview call may reach RPC.
  let guestCalls = 0;
  globalThis.fetch = async () => { guestCalls++; throw Error("unexpected guest request"); };
  for (const [path, method, status] of [
    ["account", "GET", 200], ["health", "GET", 200], ["account", "POST", 403],
    ["account", "DELETE", 403], ["account/export", "GET", 403], ["sync", "POST", 403],
    ["ai/feedback", "POST", 403],
  ] as const) {
    const response = await guestWorker.fetch(new Request(origin + "/api/" + path, {
      method, headers: { Cookie: "__Host-lexi_session=" + "b".repeat(64) },
    }), env);
    assert.equal(response.status, status);
    assert.equal(response.headers.has("Set-Cookie"), false);
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    const answer = await response.json();
    if (status === 403) assert.equal(answer.code, "GUEST_ONLY");
    else if (path === "health") assert.deepEqual(answer, { status: "ok", mode: "guest", database: "disabled" });
    else assert.deepEqual(answer, { account: null, publicConfig: { guestOnly: true, inviteRequired: true, aiHidden: true } });
  }
  assert.equal(guestCalls, 0);
  console.log("PASS guest-only Pages bundle, no session, cloud writes or database requests");
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
    $$;`);
  await db.exec(migration);
  await db.exec(migration);
  await headers(env.LEXI_RPC_TOKEN);
  await assert.rejects(db.query("select public.lexi_pages('health','{}')"), /Worker authorization required/);
  await db.query("insert into lexi_private.pages_key(digest_hex) values (encode(extensions.digest($1::text,'sha256'),'hex'))",[env.LEXI_RPC_TOKEN]);
  for(const role of ["anon","authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select lexi_private.lexi_api('health','{}')"), /permission denied/);
    await assert.rejects(db.query("select * from lexi_private.accounts"), /permission denied/);
    await assert.rejects(db.query("select * from lexi_private.pages_key"), /permission denied/);
    if (role === "authenticated") await assert.rejects(db.query("select public.lexi_pages('health','{}')"), /permission denied/);
    await db.exec("reset role");
  }
  await db.exec("set role anon");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [crypto.randomUUID()]);
  await assert.rejects(db.query("select public.lexi_pages('health','{}')"), /Worker authorization required/);
  await db.exec("reset request.jwt.claim.sub");
  for (const token of [undefined, "", "x", "b".repeat(64)]) {
    await headers(token);
    await assert.rejects(db.query("select public.lexi_pages('health','{}')"), /Worker authorization required/);
    await assert.rejects(db.query("select public.lexi_pages('signup','{\"invited\":true}')"), /Worker authorization required/);
  }
  globalThis.fetch = async (url, options) => {
    try {
      assert.equal(String(url),env.LEXI_SUPABASE_URL + "/rest/v1/rpc/lexi_pages");
      assert.equal(options?.redirect,"manual");
      const sent = new Headers(options?.headers);
      assert.equal(sent.get("apikey"),env.LEXI_SUPABASE_PUBLISHABLE_KEY);
      assert.equal(sent.has("authorization"),false);
      await headers(sent.get("x-lexi-key") ?? "");
      const {action,arg} = JSON.parse(String(options?.body));
      const result = await db.query<{reply:unknown}>("select public.lexi_pages($1::text,$2::jsonb) as reply",[action,JSON.stringify(arg)]);
      return Response.json(result.rows[0].reply);
    } catch (error) { failure=error; throw error; }
  };
  const call = async (path: string, status: number, data?: unknown, cookie="", from=origin, method=data?"POST":"GET") => {
    const response:Response = await worker.fetch(new Request(origin+"/api/"+path,{method,
      headers:{Cookie:cookie,Origin:from,"Content-Type":"application/json"},body:data?JSON.stringify(data):undefined}),env);
    if(failure) throw failure;
    const value = await response.json();
    assert.equal(response.status,status,path + " " + JSON.stringify(value).slice(0,100));
    assert.match(response.headers.get("Cache-Control")||"",/no-store/);
    const raw=response.headers.get("Set-Cookie")||"";
    if(raw) assert.match(raw,/HttpOnly; Path=\/; Secure; SameSite=Lax/);
    assert.ok(!JSON.stringify(value).includes("password_hash"));
    return {value,cookie:raw.split(";")[0]};
  };
  assert.equal((await call("health",200)).value.database,"ok");
  const gateway = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    assert.equal(options?.redirect, "manual");
    return Response.redirect("https://redirect.invalid",307);
  };
  await call("health",503);
  globalThis.fetch = gateway;
  assert.equal((await call("account",200)).value.publicConfig.inviteRequired,true);
  const reg={action:"signup",username:"tester",password:"local-test-only-123",displayName:"试用",inviteCode:"invite-local"};
  await call("account",403,reg,"","https://other.invalid");
  await call("account",403,{...reg,inviteCode:"no"});
  await call("account",413,{large:"x".repeat(256001)});
  const first=await call("account",200,reg);
  await call("account",409,reg);
  const userId=first.value.account.id;
  const second=await call("account",200,{...reg,action:"login"});
  assert.notEqual(first.cookie,second.cookie);
  const op={id:crypto.randomUUID(),at:new Date().toISOString(),timezone:"Asia/Shanghai",type:"preferences",dailyGoal:12};
  const payload={accountId:userId,operations:[op,op]};
  await call("progress",409,{...payload,accountId:crypto.randomUUID()},first.cookie);
  await call("progress",400,{...payload,operations:[{...op,dailyGoal:200}]},first.cookie);
  assert.equal((await call("progress",200,payload,first.cookie)).value.revision,1);
  assert.equal((await call("progress",200,payload,second.cookie)).value.revision,1);
  const exported=(await call("account/export",200,undefined,second.cookie)).value;
  assert.equal(exported.progress.dailyGoal,12);
  assert.equal(exported.schemaVersion,1);
  const another=await call("account",200,{...reg,username:"elsewhere"});
  await call("progress",409,payload,another.cookie);
  assert.equal((await call("progress",200,undefined,another.cookie)).value.revision,0);
  const change={action:"change-password",currentPassword:reg.password,newPassword:"local-test-only-456"};
  const updated=await call("account",200,change,first.cookie);
  await call("progress",401,undefined,second.cookie);
  await call("progress",401,undefined,first.cookie);
  await call("account",401,{...reg,action:"login"});
  await call("account",200,{},updated.cookie,origin,"DELETE");
  await call("progress",401,undefined,updated.cookie);
  await call("ai/feedback",503,{});
  for (const key of ["LEXI_RPC_TOKEN","LEXI_SUPABASE_PUBLISHABLE_KEY","LEXI_SUPABASE_URL"] as const) {
    const before = env[key];
    env[key] = "";
    await call("health",503);
    env[key] = before;
  }
  env.LEXI_INVITE_CODES="";
  await call("health",503);
  console.log("Pages Worker + PostgreSQL: private schema, access, registration, session rotation, sync, replay, export and fail-closed checks passed.");
} finally {
  globalThis.fetch = original;
  await db.close();
}
