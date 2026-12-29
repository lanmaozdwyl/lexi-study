"use client";

import { usePathname } from "next/navigation";
import { guestPreview } from "@/lib/guest-preview";
import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccountSync } from "@/lib/account-sync";
import { dismissInstallBanner, isInstallDismissed, shouldShowInstallBanner } from "@/lib/install-banner";
import { useStorageWarning } from "@/lib/study-progress";
import styles from "./pwa-register.module.css";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function PwaRegister() {
  return (
    <Suspense fallback={null}>
      <PwaRegisterInner />
    </Suspense>
  );
}

function PwaRegisterInner() {
  const pathname = usePathname();
  const sync = useAccountSync();
  const storageWarning = useStorageWarning();
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const prompting = useRef(false);
  // Keep notices in document flow, ahead of the app, without obscuring controls
  // in short landscape viewports or moving focus away from an active form.
  const [host] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));
  const [reconnected, setReconnected] = useState(false);
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [activated, setActivated] = useState(false);
  const [activating, setActivating] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!host) return;
    document.body.prepend(host);
    let disposed = false;
    let watched: ServiceWorker | null = null;
    let activatingWorker: ServiceWorker | null = null;
    let controlled = Boolean(navigator.serviceWorker?.controller);
    let disconnected = !navigator.onLine;
    const network = () => {
      if (disconnected && navigator.onLine) setReconnected(true);
      disconnected = !navigator.onLine;
      setOffline(!navigator.onLine);
      if (navigator.onLine) void registration.current?.update().catch(() => {});
    };
    const activationFinished = () => {
      if (disposed || activatingWorker?.state !== "activated") return;
      activatingWorker.removeEventListener("statechange", activationFinished);
      setWaiting(false);
      setActivating(false);
      setActivated(true);
      setMessage("");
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
        setWaiting(Boolean(registration.current?.waiting));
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
      event.preventDefault();
      if (isInstallDismissed()) setDismissed(true);
      setInstall(event as InstallEvent);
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
      host.remove();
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
  }, [host]);

  function activate() {
    if (!navigator.onLine) { setMessage("请先恢复连接，再启用新版。"); return; }
    const worker = registration.current?.waiting;
    if (!worker) { setMessage("新版状态已变化，请稍后重试。"); return; }
    setActivating(true); setMessage("");
    try { worker.postMessage({ type: "ACTIVATE_UPDATE" }); }
    catch { setActivating(false); setMessage("新版未能启用，请联网后重试。"); }
  }

  function canRefresh() {
    // Check every durable outbox, including ones from another account or tab.
    try {
      const hasPending = Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:"));
      if (hasPending || sync.pending || sync.phase === "syncing" || storageWarning || sync.message) {
        setMessage("请先在账号页确认记录同步成功，再刷新。当前页面会继续保留。");
        return false;
      }
    } catch {
      setMessage("无法确认浏览器暂存状态，请保留当前页面，确认记录同步后再手动刷新。");
      return false;
    }
    if (!navigator.onLine) {
      setMessage("请先恢复连接，刷新需要从服务器重新打开学习空间。");
      return false;
    }
    // A selected import file or an unfinished text form cannot survive reload.
    const draft = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'textarea, form input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="submit"]), input[type="file"]',
    )).some((field) => field.value !== field.defaultValue);
    // Controlled fields can equal defaultValue, and the importer resets its
    // file input so a user can pick the same file again. Ask the form as well.
    if (draft || document.querySelector('form[data-unsaved-draft="true"]')) {
      setMessage("本页还有已填写的内容。请先保存或清空草稿，再刷新。");
      return false;
    }
    return true;
  }

  function refresh() {
    if (canRefresh() && window.confirm("刷新会结束当前练习轮次，并丢弃尚未保存的表单或草稿。请确认记录已同步、草稿已保存。现在刷新吗？") && canRefresh()) {
      window.location.reload();
    }
  }

  async function handleInstall() {
    if (!install || prompting.current) return;
    prompting.current = true;
    try {
      await install.prompt();
      await install.userChoice;
    } catch {
      /* The browser may withdraw an install prompt. */
    } finally {
      prompting.current = false;
      setInstall(null);
    }
  }

  function handleDismissInstall() {
    dismissInstallBanner();
    setDismissed(true);
  }

  const update = waiting || activated;
  // Keep the browser's prompt for later without moving an active question
  // or competing with a storage/sync warning. Network and update notices stay visible.
  const studying = pathname === "/study" || pathname.startsWith("/study/");
  const showInstall = !studying && !storageWarning && !sync.message && shouldShowInstallBanner({
    hasPrompt: Boolean(install),
    dismissed,
    update,
    offline,
    reconnected,
  });
  if (!host || (!offline && !reconnected && !update && !showInstall)) return null;
  return createPortal(<aside className={showInstall ? `${styles.panel} ${styles.installPanel}` : styles.panel} aria-label="安装、网络与版本提示">
    {offline ? <section>
      <div role="status">
        <strong>当前处于离线状态</strong>
        <p>{sync.account ? `本账号 ${sync.pending} 条待同步。请保留本页，联网后自动重试。` : "请保留本页练习和草稿。游客记录仅保存在本机。"}
          {(storageWarning || sync.message.includes("无法暂存")) && "暂存异常，请勿关闭或刷新。"}</p>
      </div>
      {sync.account && sync.phase !== "expired" && <a href="/offline.html" target="_blank" rel="noopener">另开已准备的离线练习 →</a>}
    </section> : reconnected && <section>
      <div role="status">
        <strong>浏览器已联网</strong>
        {sync.account && <p>{sync.pending} 条待同步。{sync.phase === "expired" ? "请重新登录原账号。" :
          sync.phase === "syncing" ? "正在补传，请保留本页。" : "请在“账号与同步”确认服务器已收到记录。"}</p>}
      </div>
      <button type="button" onClick={() => setReconnected(false)}>知道了</button>
    </section>}
    {update && (deferred ? <section>
      <span>{activated ? "新版已启用，当前页面继续保留" : "新版已下载，稍后可启用"}</span>
      <button type="button" onClick={() => setDeferred(false)}>查看更新</button>
    </section> : <section>
      <div role="status"><strong>{activated ? "新版已就绪，当前页面已保留" : "词舟有新版本"}</strong>
        <p>{activated ? "完成本轮、保存草稿并确认同步后，可刷新此页。其他标签页会保留当前内容。" :
          "启用后不会刷新页面。可稍后处理，关闭所有词舟页面后新版也可能自动生效。"}</p></div>
      <div className={styles.actions}>
        {activated ? <button type="button" className={styles.primary} onClick={refresh}>确认并刷新</button>
          : <button type="button" className={styles.primary} onClick={activate} disabled={activating || offline}>{activating ? "正在启用…" : "启用新版"}</button>}
        <button type="button" onClick={() => { setDeferred(true); setMessage(""); }}>稍后处理</button>
      </div>
      {message && <small role="status">{message}</small>}
    </section>)}
    {showInstall && <section className={styles.install} data-install-prompt="">
      <div className={styles.installText}>
        <strong>将词舟添加到设备</strong>
        <p className={styles.installDesc}>{guestPreview ? "从桌面打开词舟。访客记录只保存在当前浏览器，开始新练习时请保持联网。" : "从桌面打开词舟。登录后可在账号页的“离线学习”中准备词书。"}</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={handleInstall}>安装词舟</button>
        <button type="button" onClick={handleDismissInstall}>暂不安装</button>
      </div>
    </section>}
  </aside>, host);
}
