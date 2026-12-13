"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudDownload } from "lucide-react";
import { useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { useStoredProgress } from "@/lib/study-progress";
import { offlineBooks, offlineOwner, operationPrefix, prepareBook, removeBook, syncRequest } from "@/public/offline-store.js";
import styles from "./offline-books.module.css";

function subscribe(update: () => void) {
  const events = ["online", "offline", "storage", "focus", "pageshow", "lexi-progress-change", "lexi-offline-change"];
  events.forEach((event) => window.addEventListener(event, update));
  return () => events.forEach((event) => window.removeEventListener(event, update));
}

type Copy = { id: string; name: string; unavailable?: string; count: number; done: number };
type Summary = { list: Copy[]; total: number; pending: number; answers: number };

function snapshot(id: string) {
  try {
    if (offlineOwner() !== id) return "";
    const words = new Set<string>();
    const list: Copy[] = offlineBooks(id).map(({ id, name, unavailable, words: items }) => {
      let done = 0;
      for (const item of items ?? []) {
        words.add(item.id);
        if (item.pick !== null) done++;
      }
      return { id, name, unavailable, count: items?.length ?? 0, done };
    });
    // A plan change or a bookmark is a pending operation too, but not an answer.
    const prefix = operationPrefix(id);
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix));
    const answers = keys.filter((key) => JSON.parse(localStorage.getItem(key)!).type === "answer").length;
    return JSON.stringify({ list, total: words.size, pending: keys.length, answers });
  } catch { return ""; }
}

// Registration alone isn't enough. Ask the controlling worker to check its shell.
function checkShell(): Promise<boolean> {
  const worker = navigator.serviceWorker?.controller;
  if (!worker || process.env.NODE_ENV !== "production") return Promise.resolve(false);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (ready: boolean) => {
      window.clearTimeout(timeout);
      channel.port1.close();
      resolve(ready);
    };
    const timeout = window.setTimeout(() => finish(false), 2500);
    channel.port1.onmessage = (event) => finish(event.data === true && navigator.serviceWorker.controller === worker);
    worker.postMessage({ type: "CHECK_OFFLINE_STUDY" }, [channel.port2]);
  });
}

export function OfflineBooks() {
  const sync = useAccountSync();
  if (sync.phase === "loading") return null;
  return <section id="offline" className={styles.panel} aria-label="离线学习">
    <h2><CloudDownload aria-hidden size={20} />离线学习</h2>
    {!sync.account ? <p>游客可以在已打开的页面练习，记录只保留在本机。<Link href="/account">登录</Link>后可准备词书，断网也能重新打开。</p>
      : sync.phase === "expired" ? <p>登录已过期，离线副本已锁定。请<Link href="/account">重新登录原账号</Link>后继续。</p>
      : <Preparation key={sync.account.id} id={sync.account.id} />}
  </section>;
}

function Preparation({ id }: { id: string }) {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => false);
  const saved = useSyncExternalStore(subscribe, () => snapshot(id), () => "");
  const [ready, setReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let disposed = false;
    let request = 0;
    function check() {
      const ticket = ++request;
      void checkShell().catch(() => false).then((value) => {
        if (!disposed && ticket === request) setReady(value);
      });
    }
    check();
    navigator.serviceWorker?.addEventListener("controllerchange", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      disposed = true;
      navigator.serviceWorker?.removeEventListener("controllerchange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, []);

  if (!saved) return <p role="alert">无法确认本机副本和待同步数量。请保留本页，检查登录、空间与存储权限，切勿清除站点数据。
    <button type="button" onClick={() => void refreshAndSync()}>重新检查</button></p>;

  const { list, total, pending, answers }: Summary = JSON.parse(saved);
  const available = list.filter((item) => !item.unavailable);
  const books = catalogBooks(progress).filter((book) => book.wordIds.length);
  const options = books.map(({ id, name, wordIds }) => ({ id, name, count: wordIds.length }));
  for (const copy of list) {
    if (!options.some((item) => item.id === copy.id)) options.push(copy);
  }
  const current = options.find((book) => book.id === selected) ??
    options.find((book) => book.id === progress.activeWordbook) ?? options[0];
  const copy = list.find((entry) => entry.id === current.id);
  const needsSync = pending > 0 || sync.pending > 0 || sync.phase !== "ready";
  const canPrepare = ready && online && !needsSync;

  async function changeCopy() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (copy) {
        if (!window.confirm(`移除《${copy.name}》的本机副本和本轮位置？原词书、学习记录和待同步答案都会保留。`)) return;
        removeBook(id, copy.id);
        setMessage("已移除本机副本和本轮位置，待同步答案仍保留。");
      } else {
        if (!navigator.onLine || !(await checkShell())) {
          setReady(false);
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
        if (offlineBooks(id).some((entry) => entry.id === current.id)) {
          setMessage("另一页已保存这本词书，本轮位置已保留。");
        } else {
          prepareBook(id, book, catalogBookWords(book.id, data.progress));
          setMessage("已保存到此浏览器。可从下方打开练习。");
        }
      }
      window.dispatchEvent(new Event("lexi-offline-change"));
    } catch (error) {
      setMessage(error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)
        ? "存储失败，请检查浏览器空间和权限后重试。请勿清除待同步记录。"
        : "操作未完成，请检查网络、登录和浏览器存储后重试。");
    } finally { setBusy(false); }
  }

  return <>
    <div className={styles.summary} role="status">
      <strong>{ready ? `已准备 ${available.length} 本 · 离线可练 ${total} 词` : `本机已存 ${available.length} 本 · ${total} 词`}</strong>
      <span>{online ? "在线" : "离线"} · 本机 {pending} 条待同步（答案 {answers} 条）</span>
    </div>
    {!ready && <p>{ready === null ? "正在检查离线页面…" : "离线页面尚未就绪。请在支持离线功能的浏览器中通过 HTTPS 或本机生产版访问。如有新版，请先启用。"}</p>}
    {sync.pending > pending && <p role="alert">本页还有未确认的记录，请勿关闭或刷新。</p>}
    {!online ? <p>联网后请保持词舟打开，在“账号与同步”确认记录已同步。</p>
      : needsSync && <p>{sync.phase === "syncing" ? "正在同步…" : "请先完成同步再准备词书。"}
        <button type="button" disabled={sync.phase === "syncing"} onClick={() => void refreshAndSync()}>重试同步</button></p>}
    <div className={styles.controls} aria-busy={busy}>
      <select aria-label="离线词书" value={current.id} disabled={busy} onChange={(e) => { setSelected(e.target.value); setMessage(""); }}>
        {options.map((book) => <option key={book.id} value={book.id}>{book.name} · {book.count} 词{list.some((item) => item.id === book.id) ? " · 已保存" : ""}</option>)}
      </select>
      <button type="button" className={copy ? undefined : styles.primary} disabled={busy || (!copy && !canPrepare)} onClick={changeCopy}>
        {busy ? copy ? "正在移除…" : "正在下载词书…" : copy ? "移除离线副本" : "准备离线学习"}
      </button>
    </div>
    <div role="status">{busy ? "正在检查并保存本机副本…" : message}</div>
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
