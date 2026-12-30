import assert from "node:assert/strict";
import test from "node:test";
import { primaryNavItems, workspaceNavigation } from "../lib/study-shortcuts-mobile.ts";

test("desktop and mobile share exactly five primary destinations", () => {
  assert.deepEqual(primaryNavItems.map(item => item.href), ["/app", "/study", "/wordbooks", "/stats", "/tools"]);
  assert.deepEqual(primaryNavItems.map(item => item.shortLabel), ["首页", "学习", "词书", "统计", "工具"]);
  for (const item of primaryNavItems) {
    assert.deepEqual(workspaceNavigation(item.href), { current: item, title: item.label });
  }
});

test("advanced practice and reporting stay in Tools with their own page titles", () => {
  for (const path of ["/read", "/listen", "/vocab-test", "/mistakes", "/confusables", "/reports",
    "/practice", "/collection", "/ai-practice", "/ai-coach"]) {
    const { current, title } = workspaceNavigation(path);
    assert.equal(current?.href, "/tools", path);
    assert.ok(title && title !== current?.label);
  }
});

test("one-word practice keeps the study destination active", () => {
  const { current, title } = workspaceNavigation("/study/dict-wave");
  assert.equal(current?.href, "/study");
  assert.equal(title, "单词练习");
});

test("book, word, editing, import and listening details share the book section", () => {
  for (const [path, label] of [
    ["/wordbooks/official-cet4", "词书详情"], ["/wordbooks/custom-test/edit", "编辑词书"],
    ["/wordbooks/import", "导入自建词表"], ["/words/dict-wave", "单词详情"],
    ["/words/listen/official-cet4", "听音默写"], ["/wordbooks/starter/daily", "词书已升级"],
  ]) {
    const { current, title } = workspaceNavigation(path);
    assert.equal(current?.href, "/wordbooks");
    assert.equal(title, label);
  }
});

test("account pages remain separate and route prefixes end at a path boundary", () => {
  assert.equal(workspaceNavigation("/account").current, undefined);
  assert.equal(workspaceNavigation("/account/check-export").title, "检查导出文件");
  assert.equal(workspaceNavigation("/study-notes").current, undefined);
  assert.equal(workspaceNavigation("/cloud-item").title, "学习内容");
});
