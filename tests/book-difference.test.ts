import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { bookPair, comparisonHref, differenceBatch, differenceHref, studyRequest } from "../lib/book-difference.ts";
import { parseBookMembership } from "../lib/book-coverage.ts";
import { applyAnswer, createProgress, dateKey } from "../lib/study-engine.ts";
import { applyPlan, defaultPlan, newWordAllowance } from "../lib/study-planner.ts";

const membership = parseBookMembership(JSON.parse(readFileSync("public/catalog/membership.json", "utf8")));
const pair = bookPair("official-cet4", "official-cet6")!;
const now = new Date(2026, 11, 18, 13, 0);
const yesterday = new Date(2026, 11, 17, 13, 0);
const tomorrow = new Date(2026, 11, 19, 13, 0);

test("差集链接只携带公开词书标识。残缺、重复及自建书不可误入普通新词加练", () => {
  const url = new URL(differenceHref(pair), "https://study.invalid");
  const get = (key:string) => url.searchParams.get(key);
  assert.deepEqual(studyRequest(get("mode"),get("from"),get("to")), { mode:"extra", difference:pair });
  assert.equal(comparisonHref(pair), "/wordbooks?from=official-cet4&to=official-cet6#compare");
  for (const from of [undefined, pair.target, "book-abc", "../book", ["official-cet4"]]) {
    assert.equal(studyRequest("difference",from,pair.target).difference, null);
  }
  for (const mode of ["review", "review-all", "mistakes", "extra", "learn"]) {
    assert.deepEqual(studyRequest(mode,pair.source,pair.target),{mode});
  }
});

test("只按目标书顺序取独有新词，跳过已有记录。作答后轮次推进，不切换当前词书", () => {
  const progress = { ...createProgress(), activeWordbook:"official-ielts" };
  const snapshot = structuredClone(progress);
  const first = differenceBatch(membership,pair,progress,now)!;
  assert.equal(first.total,1956);
  assert.equal(first.remaining,1956);
  assert.equal(first.ids.length,5);
  assert.equal(first.ids[0],"dict-environmental");
  const four = new Set(membership.byBook.get(pair.source));
  assert.ok(first.ids.every(id => !four.has(id)));
  assert.deepEqual(progress,snapshot);
  const studied = first.ids.reduce((p,id) => applyAnswer(p,id,id !== first.ids[0],now),progress);
  const next = differenceBatch(membership,pair,studied,now)!;
  assert.equal(next.remaining,1951);
  assert.equal(next.ids.length,5);
  assert.ok(next.ids.every(id => !first.ids.includes(id)));
  assert.equal(studied.activeWordbook,progress.activeWordbook);
  assert.equal(studied.words[first.ids[0]].mistaken,true);
  assert.equal(studied.activity[dateKey(now)].length,5);
});

test("按当天剩余新词配额截断。跨书首次作答会消耗配额，旧词复习不会，次日可继续", () => {
  const limit = (newLimit:number) => applyPlan(createProgress(), { ...defaultPlan, newLimit }, yesterday.toISOString());
  const zero = differenceBatch(membership,pair,limit(0),now)!;
  assert.equal(zero.remaining,1956);
  assert.deepEqual(zero.ids,[]);
  const learned = applyAnswer(limit(2),"dict-available",true,yesterday);
  const reviewed = applyAnswer(learned,"dict-available",true,now);
  assert.equal(newWordAllowance(reviewed,dateKey(now)),2);
  const started = applyAnswer(reviewed,"dict-choice",true,now);
  const remaining = differenceBatch(membership,pair,started,now)!;
  assert.equal(remaining.ids.length,1);
  const done = applyAnswer(started,remaining.ids[0],false,now);
  assert.deepEqual(differenceBatch(membership,pair,done,now)!.ids,[]);
  assert.equal(differenceBatch(membership,pair,done,tomorrow)!.ids.length,2);
  assert.equal(differenceBatch(membership,pair,done,tomorrow)!.remaining,1955);
});
