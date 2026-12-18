import assert from "node:assert/strict";
import test from "node:test";
import { fetchLexiconJson } from "../lib/public-lexicon.ts";

const path = "/catalog/books/official-cet6.json";
const get = () => fetchLexiconJson<{name:string}>(path,data=>data.name==="六级","无法下载");
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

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
