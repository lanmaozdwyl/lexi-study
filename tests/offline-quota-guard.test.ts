import assert from "node:assert/strict";
import test from "node:test";
import {
  ELEVATED_QUOTA_BYTES,
  HIGH_QUOTA_BYTES,
  QUOTA_DISCLAIMER,
  estimateUtf16Bytes,
  evaluateQuotaGuard,
  formatBytes,
  isOtherAccountStorageKey,
  type QuotaGuardInput,
} from "../lib/offline-quota-guard.ts";

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

test("UTF-16 byte estimation and human-readable size formatting handle boundaries", () => {
  assert.equal(estimateUtf16Bytes(""), 0);
  assert.equal(estimateUtf16Bytes("abc"), 6);
  assert.equal(estimateUtf16Bytes("词舟"), 4);

  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1024), "1.0 KiB");
  assert.equal(formatBytes(1536), "1.5 KiB");
  assert.equal(formatBytes(ELEVATED_QUOTA_BYTES), "2.50 MiB");
  assert.equal(formatBytes(HIGH_QUOTA_BYTES), "4.00 MiB");
  assert.equal(formatBytes(-1), "未知");
  assert.equal(formatBytes(Number.NaN), "未知");
});

test("warning levels escalate across normal, elevated, high and restricted states", () => {
  const baseStorage = {
    books: [{ id: "daily", name: "日常核心", bytes: 500_000 }],
    pendingCount: 0,
    pendingBytes: 0,
    cacheBytes: 100_000,
    otherAccountKeyCount: 0,
  };

  const normal = evaluateQuotaGuard({
    confirmed: true,
    storage: baseStorage,
    storageWarning: "",
    storageError: "",
  });
  assert.equal(normal.known, true);
  assert.equal(normal.level, "normal");
  assert.equal(normal.totalBytes, 600_000);
  assert.equal(normal.booksBytes, 500_000);
  assert.equal(normal.disclaimer, QUOTA_DISCLAIMER);

  const elevated = evaluateQuotaGuard({
    confirmed: true,
    storage: {
      ...baseStorage,
      books: [{ id: "big", name: "大词书", bytes: ELEVATED_QUOTA_BYTES - 100_000 }],
    },
    storageWarning: "",
    storageError: "",
  });
  assert.equal(elevated.level, "elevated");
  assert.equal(elevated.totalBytes, ELEVATED_QUOTA_BYTES);

  const high = evaluateQuotaGuard({
    confirmed: true,
    storage: {
      ...baseStorage,
      books: [{ id: "huge", name: "超大词书", bytes: HIGH_QUOTA_BYTES }],
    },
    storageWarning: "",
    storageError: "",
  });
  assert.equal(high.level, "high");

  for (const restrictedCase of [
    { storageWarning: "浏览器未能保存进度", storageError: "" },
    { storageWarning: "", storageError: "QuotaExceededError" },
    { storageWarning: "", storageError: "SecurityError" },
    { storageWarning: "", storageError: "", syncMessage: "此浏览器无法暂存，离开页面前请确认同步成功。" },
  ]) {
    const restricted = evaluateQuotaGuard({
      confirmed: true,
      storage: baseStorage,
      ...restrictedCase,
    });
    assert.equal(restricted.level, "restricted");
    assert.match(restricted.headline, /请勿清除站点数据/);
  }
});

test("pending > 0 always highlights step 1 protection before step 2 per-book removal", () => {
  const report = evaluateQuotaGuard({
    confirmed: true,
    storage: {
      books: [
        { id: "daily", name: "日常核心", bytes: 40_000 },
        { id: "cet4", name: "大学英语四级", bytes: 120_000 },
      ],
      pendingCount: 2,
      pendingBytes: 1_200,
      cacheBytes: 8_000,
      otherAccountKeyCount: 0,
    },
    storageWarning: "",
    storageError: "QuotaExceededError",
  });

  assert.equal(report.pendingProtected, true);
  assert.equal(report.level, "restricted");
  assert.equal(report.steps[0].highlight, true);
  assert.match(report.steps[0].detail, /请勿清除站点数据，先联网确认待同步记录归零/);
  assert.match(report.steps[1].detail, /逐本安全移除暂不用的已准备词书副本/);
  assert.deepEqual(report.books.map((book) => book.id), ["cet4", "daily"]);
  assert.equal(report.disclaimer, QUOTA_DISCLAIMER);
});

test("other account keys are counted by key name only without reading values or leaking identifiers", () => {
  const foreignReadKeys: string[] = [];
  const storageKeys = [
    "lexi-active-account-v1",
    "lexi-offline-access-v1",
    "lexi-study-progress-v2",
    "lexi-account-cache-v1:acct-a",
    "lexi-offline-book-v1:acct-a:daily",
    "lexi-pending-v1:acct-a:11111111-1111-1111-1111-111111111111",
    "lexi-account-cache-v1:acct-a-other",
    "lexi-offline-book-v1:acct-b:secret-book",
    "lexi-pending-v1:acct-b:22222222-2222-2222-2222-222222222222",
  ];
  const fakeLocalStorage = new Proxy(
    {
      keys: storageKeys,
      getItem(key: string) {
        if (key.includes("acct-b") || key.includes("acct-a-other")) {
          foreignReadKeys.push(key);
          throw new Error("forbidden read of foreign account");
        }
        return "{}";
      },
    },
    {},
  );

  let otherAccountKeyCount = 0;
  for (const key of fakeLocalStorage.keys) {
    if (isOtherAccountStorageKey(key, "acct-a")) {
      otherAccountKeyCount++;
    } else if (
      key.startsWith("lexi-offline-book-v1:acct-a:") ||
      key.startsWith("lexi-pending-v1:acct-a:") ||
      key === "lexi-account-cache-v1:acct-a"
    ) {
      fakeLocalStorage.getItem(key);
    }
  }

  assert.equal(otherAccountKeyCount, 3);
  assert.deepEqual(foreignReadKeys, []);

  const report = evaluateQuotaGuard({
    confirmed: true,
    storage: {
      books: [],
      pendingCount: 0,
      pendingBytes: 0,
      cacheBytes: 2_000,
      otherAccountKeyCount,
    },
    storageWarning: "",
    storageError: "",
  });
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(serialized, /acct-b|acct-a-other|secret-book/);
  assert.match(serialized, /3 项/);
});

test("unconfirmed states mask all private book names and numeric breakdowns", () => {
  const input: QuotaGuardInput = {
    confirmed: false,
    storage: {
      books: [{ id: "custom-1", name: "手机测试私有词书", bytes: 88_000 }],
      pendingCount: 3,
      pendingBytes: 2_400,
      cacheBytes: 12_000,
      otherAccountKeyCount: 4,
    },
    storageWarning: "存储空间受限",
    storageError: "SecurityError",
  };

  const report = evaluateQuotaGuard(input);
  assert.equal(report.known, false);
  assert.equal(report.level, "restricted");
  assert.equal(report.books.length, 0);
  assert.equal(report.totalBytes, null);
  assert.equal(report.pendingCount, null);
  assert.equal(report.otherAccountKeyCount, null);
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(serialized, /手机测试|custom-1|88000/);
  assert.match(serialized, /请保留本页并勿清空站点数据/);
  assert.equal(report.disclaimer, QUOTA_DISCLAIMER);
});

test("evaluateQuotaGuard never mutates deeply frozen input objects", () => {
  const frozenInput = deepFreeze<QuotaGuardInput>({
    confirmed: true,
    storage: {
      books: [
        { id: "daily", name: "日常核心", bytes: 10_000 },
        { id: "cet4", name: "大学英语四级", bytes: 30_000 },
      ],
      pendingCount: 1,
      pendingBytes: 800,
      cacheBytes: 4_000,
      otherAccountKeyCount: 1,
    },
    storageWarning: "",
    storageError: "",
    syncMessage: "",
    inMemoryPending: 1,
  });

  const report = evaluateQuotaGuard(frozenInput);
  assert.deepEqual(frozenInput.storage?.books.map((book) => book.id), ["daily", "cet4"]);
  assert.deepEqual(report.books.map((book) => book.id), ["cet4", "daily"]);
  assert.equal(report.totalBytes, 44_800);
});
