import assert from "node:assert/strict";
import test from "node:test";
import { fetchLexiconJson } from "../lib/public-lexicon.ts";

const path = "/catalog/books/official-cet6.json";
const get = () => fetchLexiconJson<{name:string}>(path,data=>data.name==="六级","无法下载");
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

const membership = () => fetchLexiconJson<{ words: string[] }>(
  "/catalog/membership.json", item => item.words?.length > 0, "无法获取索引",
);

test("跨书索引连接中断自动重试一次，首次未返回响应时释放连接", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  let calls = 0;
  const signals: AbortSignal[] = [];
  t.mock.method(globalThis, "fetch", async (_: string, options: RequestInit) => {
    assert.equal(options.priority,"high");
    calls++;
    signals.push(options.signal!);
    if (calls === 1) return new Promise((_, reject) => options.signal?.addEventListener("abort", () => reject(Error("断线"))));
    return Response.json({ words: ["first"] });
  });
  const result = membership();
  t.mock.timers.tick(16_000);
  assert.deepEqual(await result, {words:["first"]});
  assert.equal(calls, 2);
  assert.equal(signals[0].aborted, true);
  assert.equal(signals[1].aborted, false);
});

test("索引下载重试有上限，明确的响应错误和无效内容只请求一次", async t => {
  let mode = 0;
  const request = t.mock.method(globalThis, "fetch", async () => {
    if (mode === 0) throw new TypeError("断线");
    if (mode === 1) return new Response("", {status: 503});
    if (mode === 2) return new Response("{");
    return Response.json({words:[]});
  });
  for (mode = 0; mode < 4; mode++) {
    await assert.rejects(membership(), {message:"无法获取索引"});
    assert.equal(request.mock.callCount(), mode+2);
  }
});

test("持续传输的整书可超过二十秒，跨块中文保留原字节",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const bytes = new TextEncoder().encode(JSON.stringify({name:"六级"}));
  t.mock.method(globalThis,"fetch",async (_:string, options:RequestInit)=>{
    assert.equal(options.priority,"high");
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        stream = controller;
        options.signal?.addEventListener("abort",()=>controller.error(new Error("aborted")));
      },
    }));
  });
  const result = get();
  await flush();
  for (const chunk of [bytes.slice(0,10),bytes.slice(10,12),bytes.slice(12)]) {
    t.mock.timers.tick(10_000);
    stream.enqueue(chunk);
    await flush();
  }
  stream.close();
  assert.deepEqual(await result,{name:"六级"});
});

test("整书连接、读取停滞、持续慢传都有上限。失败不泄露传输错误",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  let connect = false;
  t.mock.method(globalThis,"fetch",async (_:string, options:RequestInit)=>{
    if (!connect) return new Promise((_,reject)=>options.signal?.addEventListener("abort",()=>reject(Error("private"))));
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        stream = controller;
        options.signal?.addEventListener("abort",()=>controller.error(new Error("private")));
      },
    }));
  });
  const stalled = assert.rejects(get(), {message:"无法下载"});
  t.mock.timers.tick(25_000);
  await stalled;
  connect = true;
  const idle = assert.rejects(get(), {message:"无法下载"});
  await flush();
  t.mock.timers.tick(20_000);
  await idle;
  const tooLong = assert.rejects(get(),{message:"无法下载"});
  await flush();
  for(let i=0;i<5;i++) {
    t.mock.timers.tick(10_000);
    stream.enqueue(Uint8Array.of(32));
    await flush();
  }
  t.mock.timers.tick(10_000);
  await tooLong;
});
