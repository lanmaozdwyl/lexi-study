"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudDownload } from "lucide-react";
import { useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { useStoredProgress } from "@/lib/study-progress";
import { offlineBooks, offlineOwner, prepareBook, removeBook, syncRequest } from "@/public/offline-store.js";
import styles from "./offline-books.module.css";

function subscribe(update: () => void) {
  const events = ["online", "offline", "storage", "focus", "lexi-progress-change", "lexi-offline-change"];
  events.forEach((event) => window.addEventListener(event, update));
  return () => events.forEach((event) => window.removeEventListener(event, update));
}

function copies(id?: string) {
  if (!id) return "[]";
  try {
    if (offlineOwner() !== id) return "";
    return JSON.stringify(offlineBooks(id).map(({ id, name, unavailable }) => ({ id, name, unavailable })));
  } catch { return ""; }
}

// Registration alone isn't enough. Check the controlling worker and all
// required assets, including when an old version is waiting for approval.
function checkShell(): Promise<boolean> {
  const worker = navigator.serviceWorker?.controller;
  if (!worker || process.env.NODE_ENV !== "production") return Promise.resolve(false);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (ready: boolean) => { channel.port1.close(); resolve(ready); };
    const timeout = window.setTimeout(() => finish(false), 2500);
    channel.port1.onmessage = (event) => {
      window.clearTimeout(timeout);
      finish(event.data === true && navigator.serviceWorker.controller === worker);
    };
    worker.postMessage({ type: "CHECK_OFFLINE_STUDY" }, [channel.port2]);
  });
}

export function OfflineBooks() {
  const sync = useAccountSync();
  const id = sync.account?.id;
  const progress = useStoredProgress();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => false);
  const saved = useSyncExternalStore(subscribe, () => copies(id), () => "[]");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const list: { id: string; name: string; unavailable?: string }[] = saved ? JSON.parse(saved) : [];
  const books = catalogBooks(progress, true).filter((book) => book.wordIds.length &&
    (!progress.bookMetadata?.[book.id]?.archived || list.some((entry) => entry.id === book.id)));
  const current = books.find((book) => book.id === selected) ?? books.find((book) => book.id === progress.activeWordbook);
  const copy = list.find((entry) => entry.id === current?.id);

  useEffect(() => {
    let disposed = false;
    function check() {
      void checkShell().catch(() => false).then((value) => { if (!disposed) setReady(value); });
    }
    check();
    navigator.serviceWorker?.addEventListener("controllerchange", check);
    window.addEventListener("focus", check);
    return () => {
      disposed = true;
      navigator.serviceWorker?.removeEventListener("controllerchange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  async function changeCopy() {
    if (!id || !current || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (copy) {
        if (!window.confirm("移除本机的离线副本和本轮位置？原词书、已答记录和待同步答案都会保留。")) return;
        removeBook(id, current.id);
        setMessage("已移除离线副本，答题记录仍保留。");
      } else {
        if (!navigator.onLine || !(await checkShell())) {
          setReady(false);
          setMessage("离线页面未就绪，请联网重试。");
          return;
        }
        // Only prepare content confirmed to be in this account's server catalog.
        const data = await syncRequest("/api/account");
        const book = data.account?.id === id && catalogBooks(data.progress).find((entry) => entry.id === current.id);
        if (!book || offlineOwner() !== id) {
          void refreshAndSync();
          setMessage("请确认登录和词书同步状态后重试。");
          return;
        }
        prepareBook(id, book, catalogBookWords(book.id, data.progress));
        setMessage("已准备好。断网后重新打开学习空间，选择这本词书继续。");
      }
      window.dispatchEvent(new Event("lexi-offline-change"));
    } catch (error) {
      setMessage(error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)
        ? "存储失败，请检查浏览器空间和权限后重试。请勿清除待同步记录。"
        : "操作未完成，请检查网络、登录和浏览器存储后重试。");
    } finally { setBusy(false); }
  }

  if (sync.phase === "loading") return null;
  return <section className={styles.panel} aria-label="离线学习">
    <div className={styles.heading}>
      <CloudDownload size={18} /><h2>离线学习</h2>
      <span role="status">{online ? "在线" : "离线"} · {id ? `${sync.pending} 条待同步` : "仅本机体验"}</span>
    </div>
    {!id ? <p>游客可以在已打开的页面练习，记录只保留在本机。<Link href="/account">登录</Link> 后可准备词书，断网也能重新打开。</p>
      : sync.phase === "expired" ? <p>登录已过期，离线副本已锁定。请<Link href="/account">重新登录原账号</Link> 后继续。</p>
      : !saved ? <p role="alert">无法访问本机副本，请检查账号、浏览器空间和存储权限。</p>
      : <>
        <div className={styles.controls}>
          <select aria-label="离线词书" value={current?.id} disabled={busy} onChange={(e) => { setSelected(e.target.value); setMessage(""); }}>
            {books.map((book) => <option key={book.id} value={book.id}>{book.name}{list.some((item) => item.id === book.id) ? " · 已保存" : ""}</option>)}
          </select>
          <span>{copy?.unavailable ?? (copy ? ready ? "已准备" : "副本已保存" : "未准备")}</span>
          <button type="button" disabled={busy || (!copy && (!online || !ready || sync.phase !== "ready" || sync.pending > 0))} onClick={changeCopy}>
            {busy ? "处理中…" : copy ? "移除离线副本" : "准备离线学习"}
          </button>
          {copy && !copy.unavailable && ready && <a href={`/offline.html#${encodeURIComponent(copy.id)}`}>打开离线练习 →</a>}
        </div>
        <p>{ready ? "每本词书单独练习，联网后自动补传。仅在私人设备准备，退出后副本留在本机，需原账号登录才能再用。"
          : "离线页面尚未就绪。请使用支持离线功能的浏览器和 HTTPS 或本机正式构建。如有新版，请先启用。"}</p>
        {message && <strong role="status">{message}</strong>}
      </>}
  </section>;
}
