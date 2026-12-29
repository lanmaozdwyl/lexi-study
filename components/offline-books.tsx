"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CloudDownload } from "lucide-react";
import { useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { isOfficialBookId } from "@/lib/official-catalog";
import { loadOfficialBook } from "@/lib/official-books-client";
import { bookTotalCount, catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";
import {
  BOOK_PREFIX, CACHE_PREFIX, offlineBooks, offlineOwner, operationPrefix, prepareBook, removeBook, syncRequest,
} from "@/public/offline-store.js";
import { checkOfflinePage, connectionHint, type OfflinePage } from "@/lib/device-readiness";
import { canShowQueue, countOperations, queueRows, type QueueCounts } from "@/lib/queue-observer";
import {
  estimateUtf16Bytes,
  isOtherAccountStorageKey,
  type QuotaStorageSummary,
} from "@/lib/offline-quota-guard";
import { QueueDetails } from "./queue-observer/queue-details";
import { DeviceCheck } from "./device-readiness/device-check";
import { OfflineQuotaGuard } from "./offline-quota-guard";
import styles from "./offline-books.module.css";

function subscribe(update: () => void) {
  const events = ["online", "offline", "storage", "focus", "pageshow", "lexi-progress-change", "lexi-offline-change"];
  events.forEach((event) => window.addEventListener(event, update));
  return () => events.forEach((event) => window.removeEventListener(event, update));
}

type Copy = { id: string; name: string; unavailable?: string; count: number; done: number; bytes: number };
type Summary = {
  list: Copy[];
  total: number;
  pending: number;
  keys: string[];
  counts: QueueCounts;
  storage: QuotaStorageSummary;
};

function snapshot(id: string) {
  try {
    if (offlineOwner() !== id) return "";
    const words = new Set<string>();
    const list: Copy[] = offlineBooks(id).map(({ id: bookId, name, unavailable, words: items }) => {
      let done = 0;
      for (const item of items ?? []) {
        words.add(item.id);
        if (item.pick !== null) done++;
      }
      if (offlineOwner() !== id) throw new Error("owner changed");
      const raw = localStorage.getItem(BOOK_PREFIX + id + ":" + bookId);
      if (raw === null) throw new Error("missing book copy");
      return { id: bookId, name, unavailable, count: items?.length ?? 0, done, bytes: estimateUtf16Bytes(raw) };
    });
    const cacheRaw = localStorage.getItem(CACHE_PREFIX + id);
    if (cacheRaw === null || offlineOwner() !== id) return "";
    const cacheBytes = estimateUtf16Bytes(cacheRaw);
    // A plan change or a bookmark is a pending operation too, but not an answer.
    const prefix = operationPrefix(id);
    const keys: string[] = [];
    let otherAccountKeyCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === null) return "";
      if (key.startsWith(prefix)) keys.push(key);
      else if (isOtherAccountStorageKey(key, id)) otherAccountKeyCount++;
    }
    let pendingBytes = 0;
    const counts = countOperations(prefix, keys, key => {
      if (offlineOwner() !== id) return null;
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      pendingBytes += estimateUtf16Bytes(raw);
      return JSON.parse(raw);
    });
    if (!counts || offlineOwner() !== id) return "";
    const storage: QuotaStorageSummary = {
      books: list.map(({ id: bookId, name, bytes, unavailable }) => ({ id: bookId, name, bytes, unavailable })),
      pendingCount: keys.length,
      pendingBytes,
      cacheBytes,
      otherAccountKeyCount,
    };
    return JSON.stringify({ list, total: words.size, pending: keys.length, keys, counts, storage });
  } catch { return ""; }
}

export function OfflineBooks() {
  const sync = useAccountSync();
  if (sync.phase === "loading") return <section id="offline" className={styles.panel} aria-label="离线学习">
    <p role="status">正在确认本机离线状态，待同步数量未知…</p>
  </section>;
  if (!sync.account || sync.phase === "expired" || sync.phase === "guest") return <OfflinePanel />;
  return <AccountBooks key={sync.account.id} id={sync.account.id} />;
}

type Option = { id: string; name: string; count: number };

function AccountBooks({ id }: { id: string }) {
  // Keep the existing copy scan outside the interactive check. Opening the
  // disclosure only needs the counts, never the words or another account.
  const saved = useSyncExternalStore(subscribe, () => snapshot(id), () => "");
  const progress = useStoredProgress();
  const books = saved
    ? catalogBooks(progress)
        .filter((book) => bookTotalCount(book.id, progress) > 0)
        .map((book) => ({ id: book.id, name: book.name, count: Math.min(100, bookTotalCount(book.id, progress)) }))
    : [];
  return <OfflinePanel id={id} summary={saved ? JSON.parse(saved) : null} books={books} current={progress.activeWordbook} />;
}

// No storage event is sent to a document for its own changes. Compare
// key names only, without reopening an account cache, a book or a queued op.
function matchesSummary(id: string, summary: Summary) {
  try {
    if (offlineOwner() !== id || !(CACHE_PREFIX + id in localStorage)) return false;
    const prefix = BOOK_PREFIX + id + ":";
    const copies = new Set(summary.list.map(book => prefix + book.id));
    const outbox = operationPrefix(id);
    // Even a same-size replacement invalidates a previous breakdown.
    const pending = new Set(summary.keys);
    if (pending.size !== summary.pending) return false;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === null || (key.startsWith(prefix) && !copies.delete(key))) return false;
      if (key.startsWith(outbox) && !pending.delete(key)) return false;
    }
    return copies.size === 0 && pending.size === 0 && offlineOwner() === id;
  } catch { return false; }
}

type PanelProps = { id?: string; summary?: Summary | null; books?: Option[]; current?: string };

function OfflinePanel({ id, summary, books = [], current }: PanelProps) {
  const sync = useAccountSync();
  const warning = useStorageWarning();
  const online = useSyncExternalStore(subscribe, connectionHint, () => null);
  const [page, setPage] = useState<OfflinePage>("checking");
  // Toggle here so each open revalidates key names and access, without
  // rendering AccountBooks again or starting a worker/device check.
  const [expanded, setExpanded] = useState(false);
  const [checking, setChecking] = useState(false);
  const [quotaExpanded, setQuotaExpanded] = useState(false);
  const [quotaAutoOpened, setQuotaAutoOpened] = useState(false);
  const [storageError, setStorageError] = useState("");
  const request = useRef<Promise<OfflinePage> | null>(null);

  function handleStorageFailure(errorName: string) {
    setStorageError(errorName);
    if (!quotaExpanded) {
      setQuotaExpanded(true);
      setQuotaAutoOpened(true);
    }
  }

  function handlePrepareSuccess() {
    setStorageError("");
    if (quotaAutoOpened) {
      setQuotaExpanded(false);
      setQuotaAutoOpened(false);
    }
  }

  const check = useCallback(async () => {
    const ticket = checkOfflinePage();
    request.current = ticket;
    const result = await ticket;
    if (request.current === ticket) {
      setPage(result);
      setChecking(false);
    }
    return result;
  }, []);

  useEffect(() => {
    if (id) void check();
    const workers = navigator.serviceWorker;
    workers?.addEventListener("controllerchange", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", check);
    return () => {
      request.current = null;
      workers?.removeEventListener("controllerchange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      window.removeEventListener("pageshow", check);
    };
  }, [check, id]);

  // A cross-tab lock can precede the sync status update. Never store a
  // personal result in the asynchronous worker callback.
  const active = sync.phase === "ready" || sync.phase === "syncing" || sync.phase === "offline";
  const allowed = active && id && sync.account?.id === id && summary && matchesSummary(id, summary);
  const confirmed = allowed && !warning && !/无法暂存|位置未能保存/.test(sync.message);
  const consistent = !!confirmed && sync.pending === summary.pending;
  const waiting = consistent && !canShowQueue(sync.phase, summary.pending, online);
  const rows = expanded && consistent && !waiting ? queueRows(summary.counts, summary.pending, sync.pending) : null;
  const account = sync.phase === "expired" ? "expired" : sync.phase === "guest" ? "guest"
    : confirmed ? "confirmed" : "unknown";

  return <section id="offline" className={styles.panel} aria-label="离线学习">
    <h2><CloudDownload aria-hidden size={20} />离线学习</h2>
    {!sync.account ? <p>游客可以在已打开的页面练习，记录只保留在本机。<Link href="/account">登录</Link>后可准备词书，断网也能重新打开。</p>
      : sync.phase === "expired" ? <p>登录已过期，离线副本已锁定。请<Link href="/account">重新登录原账号</Link>后继续。</p>
      : allowed ? <Preparation id={id} summary={summary} books={books} active={current} online={online} ready={page === "ready"} verify={check} showPending={consistent && !waiting} onStorageFailure={handleStorageFailure} onPrepareSuccess={handlePrepareSuccess} />
      : <p role="alert">无法确认本机副本和待同步数量。请保留本页，检查登录、空间与存储权限，切勿清除站点数据。
        <button type="button" onClick={() => void refreshAndSync()}>重新确认并同步</button></p>}
    {id && page !== "ready" && allowed && <p>{page === "checking" ? "正在检查离线页面…" :
      page === "unknown" ? "离线页面状态未知。请确认浏览器支持离线功能，再重新检查。" :
        "离线页面尚未就绪。请在支持离线功能的浏览器中通过 HTTPS 或本机生产版访问。如有新版，请先启用。"}</p>}
    <QueueDetails expanded={expanded} toggle={() => setExpanded(!expanded)} rows={rows} waiting={waiting} />
    <DeviceCheck account={account} online={online} page={checking ? "checking" : page}
      books={confirmed ? summary.list.filter(item => !item.unavailable).length : null}
      unavailable={confirmed ? summary.list.filter(item => item.unavailable).length : 0}
      pending={consistent ? summary.pending : null}
      recheck={() => { setChecking(true); void check(); }} />
    <OfflineQuotaGuard
      accountId={confirmed ? id : undefined}
      confirmed={Boolean(confirmed)}
      consistent={consistent}
      inMemoryPending={sync.pending}
      storage={confirmed ? summary.storage : null}
      storageWarning={warning}
      storageError={storageError}
      syncMessage={sync.message}
      expanded={quotaExpanded}
      toggle={() => {
        setQuotaExpanded(!quotaExpanded);
        setQuotaAutoOpened(false);
      }}
      onStorageFailure={handleStorageFailure}
    />
  </section>;
}

type PreparationProps = {
  id: string;
  summary: Summary;
  books: Option[];
  active?: string;
  online: boolean | null;
  ready: boolean;
  showPending: boolean;
  verify: () => Promise<OfflinePage>;
  onStorageFailure: (errorName: string) => void;
  onPrepareSuccess: () => void;
};

function Preparation({ id, summary, books, active, online, ready, verify, showPending, onStorageFailure, onPrepareSuccess }: PreparationProps) {
  const sync = useAccountSync();
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const { list, total, pending, counts } = summary;
  const available = list.filter((item) => !item.unavailable);
  const options = [...books];
  for (const copy of list) {
    if (!options.some((item) => item.id === copy.id)) options.push(copy);
  }
  const current = options.find((book) => book.id === selected) ??
    options.find((book) => book.id === active) ?? options[0];
  const copy = list.find((entry) => entry.id === current.id);
  const needsSync = pending > 0 || sync.pending > 0 || sync.phase !== "ready";
  const canPrepare = ready && online && !needsSync;

  async function changeCopy(repair = false) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (copy && !repair) {
        if (!window.confirm(`移除《${copy.name}》的本机副本和本轮位置？原词书、学习记录和待同步答案都会保留。`)) return;
        removeBook(id, copy.id);
        setMessage("已移除本机副本和本轮位置，待同步答案仍保留。");
      } else {
        if (!navigator.onLine || await verify() !== "ready") {
          setMessage("离线页面未就绪，请联网重试。");
          return;
        }
        // Download the confirmed server version. Never overwrite a round prepared by another tab.
        const data = await syncRequest("/api/account");
        const book = data.account?.id === id && catalogBooks(data.progress).find((entry) => entry.id === current.id);
        if (!book || offlineOwner() !== id) {
          void refreshAndSync();
          setMessage("请确认登录和词书同步状态后重试。");
          return;
        }
        const { prepareMaterials } = await import("@/lib/offline-material");
        await prepareMaterials((done, total) => setMessage(`正在核对离线资料 · ${done} / ${total}`));
        if (offlineOwner() !== id || !navigator.onLine) {
          setMessage("请确认登录和网络状态后重试。");
          return;
        }
        if (repair) {
          setMessage("离线资料已补齐，词书位置和待同步记录保留。");
        } else if (offlineBooks(id).some((entry) => entry.id === current.id)) {
          setMessage("另一页已保存这本词书，本轮位置已保留。");
        } else if (isOfficialBookId(book.id)) {
          const allWords = await loadOfficialBook(book.id);
          if (offlineBooks(id).some(entry => entry.id === current.id)) {
            setMessage("另一页已保存这本词书，本轮位置已保留。");
            return;
          }
          const nowMs = Date.now();
          const dueSlice = allWords.filter((w) => {
            const rec = data.progress.words?.[w.id];
            return rec && Date.parse(rec.dueAt) <= nowMs;
          });
          const freshSlice = allWords.filter((w) => !data.progress.words?.[w.id]);
          const seenIds = new Set([...dueSlice, ...freshSlice].map((w) => w.id));
          const rest = allWords.filter((w) => !seenIds.has(w.id));
          const pack = [...dueSlice, ...freshSlice, ...rest].slice(0, 100);
          prepareBook(id, { ...book, wordIds: pack.map((w) => w.id) }, pack);
          setMessage(`已将《${book.name}》优先待练 100 词保存到此浏览器。`);
        } else {
          prepareBook(id, book, catalogBookWords(book.id, data.progress));
          setMessage("已保存到此浏览器。可从下方打开练习。");
        }
        onPrepareSuccess();
      }
      window.dispatchEvent(new Event("lexi-offline-change"));
    } catch (error) {
      const storageFailure = error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)
        ? error.name : "";
      if (storageFailure) onStorageFailure(storageFailure);
      setMessage(storageFailure
        ? "存储失败，请检查浏览器空间和权限后重试。请勿清除待同步记录。"
        : "操作未完成，请检查网络、登录和浏览器存储后重试。");
    } finally { setBusy(false); }
  }

  return <>
    <div className={styles.summary} role="status">
      <strong>{ready ? `已准备 ${available.length} 本 · 离线可练 ${total} 词` : `本机已存 ${available.length} 本 · ${total} 词`}</strong>
      <span>{online === null ? "连接未知" : online ? "在线" : "离线"} · {showPending
        ? `本机 ${pending} 条待同步（答案 ${counts.answer} 条）` : "本机待同步数量未知"}</span>
    </div>
    {sync.pending > pending && <p role="alert">本页还有未确认的记录，请勿关闭或刷新。</p>}
    {!online ? <p>联网后请保持词舟打开，在“账号与同步”确认记录已同步。</p>
      : needsSync && <p>{sync.phase === "syncing" ? "正在同步…" : "请先完成同步再准备词书。"}
        <button type="button" disabled={sync.phase === "syncing"} onClick={() => void refreshAndSync()}>重试同步</button></p>}
    <div className={styles.controls} aria-busy={busy}>
      <select aria-label="离线词书" value={current.id} disabled={busy} onChange={(e) => { setSelected(e.target.value); setMessage(""); }}>
        {options.map((book) => <option key={book.id} value={book.id}>{book.name} · {book.count} 词{list.some((item) => item.id === book.id) ? " · 已保存" : ""}</option>)}
      </select>
      <button type="button" className={copy ? undefined : styles.primary} disabled={busy || (!copy && !canPrepare)} onClick={() => void changeCopy()}>
        {copy ? "移除离线副本" : busy ? "正在下载词书…" : "准备离线学习"}
      </button>
      {copy && !copy.unavailable && <button type="button" disabled={busy || !canPrepare} onClick={() => void changeCopy(true)}>补齐离线资料</button>}
    </div>
    <div role="status">{message || (busy ? "正在检查并保存本机副本…" : "")}</div>
    <p>首次准备会额外保存约 58 MB 公共资料，供所有词书离线查词、小舟问答、深潜研习和巩固例句使用。建议连接 Wi-Fi。</p>
    {list.length > 0 && <ul aria-label="本机副本">
      {list.map((entry) => <li key={entry.id}>
        <div><strong>{entry.name}</strong><span>{entry.unavailable ?? `${entry.count} 词 · 已答 ${entry.done} 题`}</span></div>
        {!entry.unavailable && ready && <a href={`/offline.html#${encodeURIComponent(entry.id)}`} aria-label={`打开离线练习 · ${entry.name}`}>打开离线练习 →</a>}
      </li>)}
    </ul>}
    <p>仅在私人设备准备。{ready && <>断网后用此浏览器重开 <b>/app</b>，选书续练。</>}{available.length > 1 && "共用词条只计一次。"}</p>
    {list.length > 0 && <p>退出会锁定副本。移除只清除本机副本和本轮位置，原词书与待同步答案保留。</p>}
  </>;
}
