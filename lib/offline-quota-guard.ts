export const BOOK_KEY_PREFIX = "lexi-offline-book-v1:";
export const PENDING_KEY_PREFIX = "lexi-pending-v1:";
export const CACHE_KEY_PREFIX = "lexi-account-cache-v1:";

export const ELEVATED_QUOTA_BYTES = 2.5 * 1024 * 1024;
export const HIGH_QUOTA_BYTES = 4 * 1024 * 1024;

export const QUOTA_DISCLAIMER =
  "仅估算当前源 localStorage 键级可见数据，不代表真实磁盘剩余空间或持久化承诺。";

export type QuotaLevel = "normal" | "elevated" | "high" | "restricted";

export type QuotaBookEntry = {
  id: string;
  name: string;
  bytes: number;
  unavailable?: string;
};

export type QuotaStorageSummary = {
  books: readonly QuotaBookEntry[];
  pendingCount: number;
  pendingBytes: number;
  cacheBytes: number;
  otherAccountKeyCount: number;
};

export type QuotaGuardStep = {
  id: string;
  title: string;
  detail: string;
  highlight: boolean;
};

export type QuotaGuardInput = {
  confirmed: boolean;
  storage: QuotaStorageSummary | null;
  storageWarning: string;
  storageError: string;
  syncMessage?: string;
  inMemoryPending?: number;
};

export type QuotaGuardReport = {
  known: boolean;
  level: QuotaLevel;
  levelLabel: string;
  headline: string;
  totalBytes: number | null;
  booksBytes: number | null;
  pendingCount: number | null;
  pendingBytes: number | null;
  cacheBytes: number | null;
  otherAccountKeyCount: number | null;
  books: QuotaBookEntry[];
  pendingProtected: boolean;
  steps: QuotaGuardStep[];
  disclaimer: string;
};

/** Approximate UTF-16 byte footprint for a serialized localStorage value. */
export function estimateUtf16Bytes(raw: string): number {
  return typeof raw === "string" ? raw.length * 2 : 0;
}

/** Format an estimated byte count with binary units for storage breakdown UI. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "未知";
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

/**
 * Identify whether a key name belongs to another account namespace without
 * ever reading the stored value or exposing account identifiers.
 */
export function isOtherAccountStorageKey(key: string, currentAccountId: string): boolean {
  if (typeof key !== "string") return false;
  if (key.startsWith(BOOK_KEY_PREFIX)) {
    return !currentAccountId || !key.startsWith(`${BOOK_KEY_PREFIX}${currentAccountId}:`);
  }
  if (key.startsWith(PENDING_KEY_PREFIX)) {
    return !currentAccountId || !key.startsWith(`${PENDING_KEY_PREFIX}${currentAccountId}:`);
  }
  if (key.startsWith(CACHE_KEY_PREFIX)) {
    return !currentAccountId || key !== `${CACHE_KEY_PREFIX}${currentAccountId}`;
  }
  return false;
}

function sanitizeCount(value: number): number {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function sanitizeBytes(value: number): number {
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function isRestrictedSignal(input: QuotaGuardInput): boolean {
  return Boolean(
    input.storageWarning ||
      input.storageError === "QuotaExceededError" ||
      input.storageError === "SecurityError" ||
      (input.syncMessage && /无法暂存|位置未能保存/.test(input.syncMessage)),
  );
}

const LEVEL_LABELS: Record<QuotaLevel, string> = {
  normal: "正常",
  elevated: "建议关注",
  high: "空间偏高",
  restricted: "存储受限",
};

function restrictedHeadline(storageError: string): string {
  if (storageError === "QuotaExceededError") {
    return "存储写入已达到浏览器上限（QuotaExceededError），请勿清除站点数据，先按下方步骤安全释放空间。";
  }
  if (storageError === "SecurityError") {
    return "浏览器存储权限或写入受限（SecurityError），请勿清除站点数据，先检查存储权限与同步状态。";
  }
  return "检测到浏览器存储受限警告，请勿清除站点数据，先按下方步骤保护待同步记录。";
}

function confirmedHeadline(level: QuotaLevel, storageError: string): string {
  switch (level) {
    case "restricted":
      return restrictedHeadline(storageError);
    case "high":
      return "当前账号的本机离线存储占用偏高，建议先核对同步状态，再逐本移除暂不用的词书副本。";
    case "elevated":
      return "当前账号的本机离线存储占用已进入提醒区间，可按需逐本移除暂不用的词书副本。";
    case "normal":
      return "当前账号的本机离线存储占用处于正常范围。";
  }
}

/**
 * Derive storage breakdown, warning severity, and step-by-step recovery
 * guidance without mutating inputs or disclosing unconfirmed account details.
 */
export function evaluateQuotaGuard(input: QuotaGuardInput): QuotaGuardReport {
  const restricted = isRestrictedSignal(input);

  if (!input.confirmed || !input.storage) {
    const level: QuotaLevel = restricted ? "restricted" : "normal";
    return {
      known: false,
      level,
      levelLabel: restricted ? LEVEL_LABELS.restricted : "未确认",
      headline: restricted
        ? "浏览器存储空间或写入权限受限，当前无法核实本机副本与待同步记录。"
        : "当前无法核实本机离线副本与待同步记录。",
      totalBytes: null,
      booksBytes: null,
      pendingCount: null,
      pendingBytes: null,
      cacheBytes: null,
      otherAccountKeyCount: null,
      books: [],
      pendingProtected: true,
      steps: [
        {
          id: "preserve-site-data",
          title: "第 1 步 · 保护本机记录",
          detail: "请保留本页并勿清空站点数据，以免丢失尚未同步的学习记录。",
          highlight: true,
        },
        {
          id: "confirm-account",
          title: "第 2 步 · 联网核实账号状态",
          detail: "如需查看或清理当前账号的本机离线副本，请先联网确认原账号登录与同步状态。",
          highlight: false,
        },
      ],
      disclaimer: QUOTA_DISCLAIMER,
    };
  }

  const books: QuotaBookEntry[] = input.storage.books
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      bytes: sanitizeBytes(entry.bytes),
      ...(entry.unavailable ? { unavailable: entry.unavailable } : {}),
    }))
    .sort((a, b) => b.bytes - a.bytes || a.id.localeCompare(b.id));

  const booksBytes = books.reduce((sum, entry) => sum + entry.bytes, 0);
  const pendingCount = sanitizeCount(input.storage.pendingCount);
  const pendingBytes = sanitizeBytes(input.storage.pendingBytes);
  const cacheBytes = sanitizeBytes(input.storage.cacheBytes);
  const otherAccountKeyCount = sanitizeCount(input.storage.otherAccountKeyCount);
  const totalBytes = booksBytes + pendingBytes + cacheBytes;
  const effectivePendingCount = Math.max(pendingCount, sanitizeCount(input.inMemoryPending ?? 0));
  const pendingProtected = effectivePendingCount > 0;

  const level: QuotaLevel = restricted
    ? "restricted"
    : totalBytes >= HIGH_QUOTA_BYTES
      ? "high"
      : totalBytes >= ELEVATED_QUOTA_BYTES
        ? "elevated"
        : "normal";

  const steps: QuotaGuardStep[] = [];
  if (pendingProtected) {
    steps.push({
      id: "protect-pending",
      title: "第 1 步 · 优先保护待同步记录",
      detail:
        pendingCount > 0
          ? `请勿清除站点数据，先联网确认待同步记录归零（当前本机已有 ${pendingCount} 条待同步，约 ${formatBytes(pendingBytes)}）。`
          : "请勿清除站点数据，先联网确认待同步记录归零（当前页面仍有待确认记录）。",
      highlight: true,
    });
    steps.push({
      id: "remove-books",
      title: "第 2 步 · 逐本安全移除暂不用的已准备词书副本",
      detail:
        books.length > 0
          ? "若仍需释放空间，可保持待同步队列不动，在下方逐本安全移除暂不用的已准备词书副本（移除只清除本机副本与本轮位置，原词书与待同步答案均会保留）。"
          : "当前账号没有已准备的词书副本可移除；请保持本页打开，联网完成同步以清空待同步队列。",
      highlight: level !== "normal",
    });
  } else {
    steps.push({
      id: "protect-site-data",
      title: "第 1 步 · 避免整站清空",
      detail: "请勿直接清除站点数据，以免同时抹掉账号缓存与未核对的本地状态。",
      highlight: level === "restricted" || level === "high",
    });
    steps.push({
      id: "remove-books",
      title: "第 2 步 · 逐本安全移除暂不用的已准备词书副本",
      detail:
        books.length > 0
          ? "如需释放存储空间，可在下方逐本安全移除暂不用的已准备词书副本；联网后可随时重新准备。"
          : "当前账号暂未在本机保存词书副本，已统计占用主要来自账号同步缓存。",
      highlight: level !== "normal",
    });
  }

  if (otherAccountKeyCount > 0) {
    steps.push({
      id: "other-account-keys",
      title: "补充说明 · 检测到其他账号留存键",
      detail: `当前源下还有其他账号留存的键值共 ${otherAccountKeyCount} 项（仅按前缀计数，未读取内容）。本面板不会也不会自动清理它们；如需清理请切换回原账号后再逐本处理。`,
      highlight: false,
    });
  }

  return {
    known: true,
    level,
    levelLabel: LEVEL_LABELS[level],
    headline: confirmedHeadline(level, input.storageError),
    totalBytes,
    booksBytes,
    pendingCount,
    pendingBytes,
    cacheBytes,
    otherAccountKeyCount,
    books,
    pendingProtected,
    steps,
    disclaimer: QUOTA_DISCLAIMER,
  };
}
