"use client";

import { useEffect, useRef, useState } from "react";
import { useAccountSync } from "@/lib/account-sync";
import { useStorageWarning } from "@/lib/study-progress";
import styles from "./pwa-register.module.css";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function PwaRegister() {
  const sync = useAccountSync();
  const storageWarning = useStorageWarning();
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [activated, setActivated] = useState(false);
  const [activating, setActivating] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let disposed = false;
    let watched: ServiceWorker | null = null;
    let activatingWorker: ServiceWorker | null = null;
    let controlled = Boolean(navigator.serviceWorker?.controller);
    const network = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) void registration.current?.update().catch(() => {});
    };
    const activationFinished = () => {
      if (disposed || activatingWorker?.state !== "activated") return;
      activatingWorker.removeEventListener("statechange", activationFinished);
      setWaiting(false);
      setActivating(false);
      setActivated(true);
      setDeferred(false);
    };
    const controllerChanged = () => {
      // A controller change (also from another tab) NEVER reloads a document.
      if (!registration.current?.active) return;
      if (!controlled) { controlled = true; return; }
      activatingWorker?.removeEventListener("statechange", activationFinished);
      activatingWorker = registration.current.active;
      activatingWorker.addEventListener("statechange", activationFinished);
      activationFinished();
    };
    const stateChanged = () => {
      if (watched?.state === "installed" && registration.current?.waiting && navigator.serviceWorker.controller) {
        setWaiting(true); setActivated(false); setDeferred(false); setMessage("");
      }
      if (watched?.state === "redundant") {
        setActivating(false); setMessage("新版未能启用，请联网后重试。");
      }
    };
    const updateFound = () => {
      watched?.removeEventListener("statechange", stateChanged);
      watched = registration.current?.installing ?? null;
      watched?.addEventListener("statechange", stateChanged);
    };
    const beforeInstall = (event: Event) => {
      if (window.matchMedia("(display-mode: standalone)").matches) return;
      event.preventDefault(); setInstall(event as InstallEvent);
    };
    const installed = () => setInstall(null);
    const checkUpdate = () => { if (navigator.onLine) void registration.current?.update().catch(() => {}); };
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    window.addEventListener("focus", checkUpdate);
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", installed);
    network();

    // Production only: avoid experimental SWs and stale caches during next dev.
    if (process.env.NODE_ENV === "production" && window.isSecureContext && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", controllerChanged);
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((value) => {
        if (disposed) return;
        registration.current = value;
        setWaiting(Boolean(value.waiting));
        value.addEventListener("updatefound", updateFound);
        updateFound();
        checkUpdate();
      }).catch(() => { /* Online learning is usable without PWA support. Retry on next visit. */ });
    }
    return () => {
      disposed = true;
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("focus", checkUpdate);
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", installed);
      navigator.serviceWorker?.removeEventListener("controllerchange", controllerChanged);
      registration.current?.removeEventListener("updatefound", updateFound);
      watched?.removeEventListener("statechange", stateChanged);
      activatingWorker?.removeEventListener("statechange", activationFinished);
    };
  }, []);

  function activate() {
    if (!navigator.onLine) { setMessage("请先恢复连接，再启用新版。"); return; }
    const worker = registration.current?.waiting;
    if (!worker) { setMessage("新版状态已变化，请稍后重试。"); return; }
    setActivating(true); setMessage("");
    worker.postMessage({ type: "ACTIVATE_UPDATE" });
  }

  function refresh() {
    // Check persistent queues again at click time, including other accounts/tabs.
    // If storage is blocked, avoid reloading records held only in memory.
    try {
      const hasPending = Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:"));
      if (hasPending || sync.pending || sync.phase === "syncing" || storageWarning || sync.message) {
        setMessage("请先在账号页确认记录同步成功，再刷新。当前页面会继续保留。"); return;
      }
    } catch {
      setMessage("无法确认浏览器暂存状态，请保留当前页面，确认记录同步后再手动刷新。"); return;
    }
    if (!navigator.onLine) { setMessage("请先恢复连接，刷新需要从服务器重新打开学习空间。"); return; }
    if (window.confirm("刷新会结束当前练习轮次，并丢弃尚未保存的表单或草稿。请确认记录已同步、草稿已保存。现在刷新吗？")) window.location.reload();
  }

  if (!offline && ((!waiting && !activated) || deferred) && !install) return null;
  return <aside className={styles.panel} aria-label="安装、网络与版本提示">
    {offline && <section role="status"><strong>当前处于离线状态</strong><p>{sync.account ? `本账号 ${sync.pending} 条待同步，恢复连接后自动补传。` : "体验记录仅保存在本机。"}请保留本页练习和草稿。暂存失败时请先恢复连接。{sync.account && <a href="/offline.html" target="_blank" rel="noopener">另开已准备的离线练习 →</a>}</p></section>}
    {!deferred && (waiting || activated) && <section>
      <div role="status"><strong>{activated ? "新版已就绪，当前页面已保留" : "词舟有新版本"}</strong>
        <p>{activated ? "完成本轮、保存草稿并确认同步成功后，可主动刷新。其他标签页也会继续保留当前内容。" : "启用新版不会刷新页面。你可以继续本轮，之后再更新。"}</p></div>
      <div className={styles.actions}>
        {activated ? <button className={styles.primary} onClick={refresh}>确认并刷新</button> : <button className={styles.primary} onClick={activate} disabled={activating || offline}>{activating ? "正在启用…" : "启用新版"}</button>}
        <button onClick={() => { setDeferred(true); setMessage(""); }}>稍后处理</button>
      </div>
      {message && <small role="status">{message}</small>}
    </section>}
    {install && <section><strong>将词舟添加到设备</strong><p>从桌面打开词舟。登录后可在“我的词书”准备离线练习。</p><div className={styles.actions}>
      <button onClick={async () => { try { await install.prompt(); await install.userChoice; } catch { /* The browser may withdraw an install prompt. */ } finally { setInstall(null); } }}>安装词舟</button>
      <button onClick={() => setInstall(null)}>暂不安装</button>
    </div></section>}
  </aside>;
}
