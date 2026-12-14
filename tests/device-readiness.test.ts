import assert from "node:assert/strict";
import test from "node:test";
import {
  browserCondition, checkOfflinePage, connectionHint, deviceReadiness, type Readiness,
} from "../lib/device-readiness.ts";

const ready: Readiness = {
  browser: "supported", page: "ready", online: true, account: "confirmed", books: 2, unavailable: 0, pending: 0,
};
function inspect(changes: Partial<Readiness>) {
  const { rows, advice } = deviceReadiness({ ...ready, ...changes });
  return { values: rows.map(({ value }) => value), advice };
}

test("a positive check still suggests a real offline trial, never certifies delivery", () => {
  const { values, advice } = inspect({});
  assert.deepEqual(values, ["支持离线功能", "已就绪", "本机已确认", "2 本", "0 条", "浏览器显示在线"]);
  assert.match(advice, /断网重开/);
  assert.doesNotMatch(JSON.stringify({ values, advice }), /已同步|同步成功|保证/);
});

test("unconfirmed accounts mask every count, even with a stale previous summary", () => {
  for (const account of ["guest", "expired", "unknown"] as const) {
    const { values, advice } = inspect({ account, books: 7, unavailable: 3, pending: 9 });
    assert.deepEqual(values.slice(3, 5), ["未知", "未知"]);
    assert.doesNotMatch(advice, /[739]/);
    assert.match(advice, /登录/);
  }
});

test("offline, online and absent connection hints never resolve pending operations", () => {
  for (const online of [true, false, null]) {
    const { values, advice } = inspect({ online, pending: 4 });
    assert.equal(values[4], "4 条");
    assert.match(advice, /保留本页/);
  }
  assert.equal(inspect({ online: null }).values[5], "未知");
  assert.match(inspect({ online: false }).advice, /离线练习/);
});

test("missing storage evidence is distinct from zero and from unavailable copies", () => {
  const unknown = inspect({ pending: null, books: null });
  assert.deepEqual(unknown.values.slice(3, 5), ["未知", "未知"]);
  assert.match(unknown.advice, /勿清除/);
  assert.match(inspect({ pending: null }).advice, /保留本页/);
  assert.match(inspect({ books: 0 }).advice, /准备离线学习/);
  assert.match(inspect({ books: 0, unavailable: 1 }).values[3], /0 本（另有 1 本不可用）/);
  assert.match(inspect({ books: 0, unavailable: 1 }).advice, /暂不可练/);
});

test("browser capability and the worker reply are independent", () => {
  for (const browser of ["unsupported", "insecure", "unknown"] as const) {
    const result = inspect({ browser });
    assert.equal(result.values[1], "未知");
    assert.match(result.advice, /HTTPS/);
  }
  assert.equal(inspect({ page: "missing" }).values[1], "尚未就绪");
  assert.equal(inspect({ page: "unknown" }).values[1], "未知");
  assert.equal(inspect({ page: "checking" }).values[1], "检查中…");
});

test("missing browser globals yield unknown without probing the network", async () => {
  assert.equal(browserCondition(), "unknown");
  assert.equal(connectionHint(), null);
  assert.equal(await checkOfflinePage(), "unknown");
});
