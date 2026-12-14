import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  copyFileSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { createAccount, openDatabase } from "../lib/server/database.ts";
import { createRun } from "../scripts/verify-restore-drill.mts";

const origin = "http://127.0.0.1:41984";

function temporary(t: TestContext) {
  const root = mkdtempSync("/tmp/lexi-restore-drill.");
  t.after(() => rmSync(root, { recursive: true }));
  return join(root, "database");
}

function seeded(t: TestContext) {
  const drill = createRun(temporary(t));
  const db = openDatabase(join(drill.database("source", true), "lexi.sqlite"));
  t.after(() => db.close());
  for (let i = 0; i < 2; i++) {
    createAccount(db, { id: randomUUID(), username: randomUUID(), displayName: "测试" }, "unused");
  }
  return drill;
}

test("only the private temporary root is accepted, without resolving project data", t => {
  const base = temporary(t);
  for (const wrong of ["", "data", join(process.cwd(), "data"), base + "/../database", base + "/backups"]) {
    assert.throws(() => createRun(wrong), /专属临时根/);
  }
  const other = temporary(t);
  mkdirSync(other, { mode: 0o700 });
  symlinkSync(other, base);
  assert.throws(() => createRun(base), /路径异常/);
  assert.deepEqual(readdirSync(other), []);
});

test("repeated runs never reuse or read an old database", t => {
  const base = temporary(t);
  const first = createRun(base);
  const second = createRun(base);
  assert.notEqual(first.run, second.run);
  assert.throws(() => second.backup("source", origin), /空源/);
  assert.throws(() => second.restore(), /本轮/);
  assert.deepEqual(readdirSync(second.run), ["source"]);
});

test("a replaced source, link or unrecognized backup directory closes the run", t => {
  for (const kind of ["copy", "link", "symlink", "directory"]) {
    const drill = createRun(temporary(t));
    const dir = drill.database("source", true);
    const file = join(dir, "lexi.sqlite");
    if (kind === "directory") {
      symlinkSync(drill.run, join(dir, "backups"));
    } else {
      const old = join(drill.run, "old");
      renameSync(file, old);
      if (kind === "copy") copyFileSync(old, file);
      if (kind === "link") linkSync(old, file);
      if (kind === "symlink") symlinkSync(old, file);
    }
    assert.throws(() => drill.backup("source", origin), /替换|链接|未知文件/);
  }
});

test("online backup is standalone, a truncated copy fails and no sidecars are restored", t => {
  const drill = seeded(t);
  const backedUp = drill.backup("source", origin);
  assert.equal(backedUp.snapshot.length, 2);
  drill.rejectCorruption();
  const dir = drill.restore();
  assert.deepEqual(readdirSync(dir), ["lexi.sqlite"]);
  assert.throws(() => drill.restore(), /目标已存在/);
  assert.deepEqual(drill.backup("restored", origin).snapshot, backedUp.snapshot);
});

test("even an empty pre-existing target is refused, preserving WAL, SHM and files", t => {
  const drill = seeded(t);
  drill.backup("source", origin);
  const target = join(drill.run, "restored");
  mkdirSync(target);
  assert.throws(() => drill.restore(), /目标已存在/);
  for (const name of ["lexi.sqlite", "lexi.sqlite-shm", "lexi.sqlite-wal"]) {
    writeFileSync(join(target, name), "preserve", { flag: "wx" });
  }
  assert.throws(() => drill.restore(), /目标已存在/);
  for (const name of readdirSync(target)) assert.equal(readFileSync(join(target, name), "utf8"), "preserve");
});

test("the same bytes from a new inode cannot substitute for this run's checked copy", t => {
  const drill = seeded(t);
  const { name } = drill.backup("source", origin);
  const copy = join(drill.run, "source-check", name);
  const other = join(drill.run, "other");
  renameSync(copy, other);
  copyFileSync(other, copy);
  assert.throws(() => drill.restore(), /替换/);
  assert.ok(!readdirSync(drill.run).includes("restored"));
});

test("changed bytes, nonempty backup WAL and a linked target cannot be restored", t => {
  for (const kind of ["bytes", "wal", "target"]) {
    const drill = seeded(t);
    const { name } = drill.backup("source", origin);
    const dir = join(drill.run, "source-check");
    const file = join(dir, name);
    if (kind === "bytes") writeFileSync(file, "truncated");
    if (kind === "wal") writeFileSync(file + "-wal", "unexpected", { flag: "a" });
    if (kind === "target") symlinkSync(dir, join(drill.run, "restored"));
    assert.throws(() => drill.restore(), /已变化|WAL|目标已存在/);
    assert.ok(!readdirSync(dir).includes("lexi.sqlite"));
  }
});
