"use client";

import Link from "next/link";
import { guestPreview } from "@/lib/guest-preview";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMotionDialog } from "./use-motion-dialog";
import { BookOpen, ChartNoAxesColumn, Ellipsis, House, LayoutGrid, Sparkles, UserRound, X } from "lucide-react";
import { VocabularySearch } from "./vocabulary-search";
import { ThemeToggle } from "./theme-toggle";
import { BoatMark } from "./boat-mark";
import { HomeSlotContext, StudySlotContext, type StudySlot } from "./companion-slot";
import { FloatingCompanion } from "./floating-companion";
import { version } from "@/package.json";
import { useHydrateProgressCatalog } from "@/lib/official-books-client";
import { catalogWords } from "@/lib/study-catalog";
import { startAccountSync, useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";
import { primaryNavItems, workspaceNavigation } from "@/lib/study-shortcuts-mobile";
import { setFocusMode } from "@/lib/focus-mode";
import styles from "./study-shortcuts-mobile.module.css";

const navIcons = {
  "/app": House,
  "/study": Sparkles,
  "/wordbooks": BookOpen,
  "/stats": ChartNoAxesColumn,
  "/tools": LayoutGrid,
};

function subscribeNetwork(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

const MOBILE_QUERY = "(max-width: 820px)";
const WIDE_QUERY = "(min-width: 1200px)";

function subscribeLayout(notify: () => void) {
  const queries = [window.matchMedia(MOBILE_QUERY), window.matchMedia(WIDE_QUERY)];
  for (const query of queries) query.addEventListener("change", notify);
  return () => {
    for (const query of queries) query.removeEventListener("change", notify);
  };
}

function readLayout(): "mobile" | "compact" | "wide" {
  if (window.matchMedia(MOBILE_QUERY).matches) return "mobile";
  return window.matchMedia(WIDE_QUERY).matches ? "wide" : "compact";
}

const noSubscription = () => () => {};

// Keep the answer buttons inert while the search and account panel is open.
function StudyTools({ words, children }: { words: ReturnType<typeof catalogWords>; children: ReactNode }) {
  const [target, setTarget] = useState<"menu" | "search" | null>(null);
  const { dialogProps, dismiss } = useMotionDialog(Boolean(target), () => setTarget(null));
  const dialog = dialogProps.ref;
  useLayoutEffect(() => {
    const panel = dialog.current;
    const viewport = window.visualViewport;
    if (!target || !panel || !viewport) return;
    const fit = () => {
      if (Math.abs(viewport.scale - 1) > 0.02) return;
      panel.style.setProperty("--visible-height", Math.floor(viewport.height) + "px");
      panel.style.setProperty("--visible-top", Math.round(viewport.offsetTop) + "px");
      panel.toggleAttribute("data-tight", viewport.height < 290);
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [target, dialog]);
  useLayoutEffect(() => {
    if (target !== "search") return;
    const input = dialog.current?.querySelector("input");
    input?.focus({ preventScroll: true });
    input?.select();
  }, [target, dialog]);
  return (
    <>
      <button type="button" className={styles.openTools} aria-label="更多工具，查词、主题和账号"
        aria-haspopup="dialog" aria-expanded={Boolean(target)} onClick={() => setTarget("menu")}>
        <Ellipsis size={20} aria-hidden />
      </button>
      <dialog {...dialogProps} className={styles.tools} aria-label="更多工具">
        <div className={styles.toolRow}>
          <button className={styles.closeTools} type="button" aria-label="关闭更多工具" onClick={dismiss}>
            <X size={19} aria-hidden />
          </button>
          {children}
        </div>
        <VocabularySearch words={words} onShortcut={() => setTarget("search")} />
      </dialog>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const layout = useSyncExternalStore(subscribeLayout, readLayout, () => undefined);
  const [studySlot, setStudySlot] = useState<StudySlot | null>(null);
  const [homeSlot, setHomeSlot] = useState<HTMLSpanElement | null>(null);
  const [mobileSlot, setMobileSlot] = useState<HTMLDivElement | null>(null);
  // Keep a single search box and theme control when the study toolbar folds up.
  const compactTools = studySlot && layout === "mobile" &&
    typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function";
  const sync = useAccountSync();
  useEffect(startAccountSync, []);
  const progress = useStoredProgress();
  const path = usePathname();
  const segment = useSelectedLayoutSegment();
  const pathname = useSyncExternalStore(noSubscription, () => path, () => (segment === "cloud-item" ? "/cloud-item" : path));
  // The shelf uses its small membership index. The book and study screens
  // request exactly the catalog they need, which can differ from the active one.
  const managesCatalog = pathname === "/tools" || pathname === "/wordbooks" || pathname.startsWith("/wordbooks/official-")
    || pathname === "/study" || pathname === "/confusables" || pathname === "/listen";
  useHydrateProgressCatalog(progress, !managesCatalog);
  useEffect(() => {
    if (!pathname.startsWith("/study")) {
      setFocusMode(false);
    }
  }, [pathname]);
  const { current, title } = workspaceNavigation(pathname);
  const words = catalogWords(progress, false);
  const warning = useStorageWarning();
  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => false);
  const badge = !sync.account
    ? guestPreview ? "访客学习" : "登录 / 注册"
    : sync.phase === "expired"
      ? "需重新登录"
      : !online
        ? sync.pending
          ? `离线 · 待传 ${sync.pending}`
          : "已离线"
        : sync.phase === "syncing"
          ? "同步中"
          : sync.pending
            ? `${sync.pending} 条待同步`
            : sync.phase === "ready"
              ? "已同步"
              : "查看同步";

  const accountTools = (
    <>
      <ThemeToggle />
      <Link prefetch={false} href="/account" className="sync-badge" aria-label={badge} data-guest={sync.account ? undefined : ""} title={guestPreview ? "记录只保存在当前浏览器" : "账号、离线准备与导出管理"}><UserRound size={14} />{badge}</Link>
    </>
  );
  const searchKey = pathname + ":" + (sync.account?.id ?? "guest");
  return (
    <div className={`app-frame ${styles.mobileShell}`}>
      <aside className="sidebar">
        <Link prefetch={false} className="brand" href="/">
          <BoatMark />
          <span className="brand-copy">
            <strong>词舟</strong>
            <small>LEXI STUDY</small>
          </span>
        </Link>

        <nav className="side-nav" aria-label="主导航">
          {primaryNavItems.map(({ href, label }) => {
            const Icon = navIcons[href];
            const active = current?.href === href;
            return (
              <Link
                className={active ? "nav-link active" : "nav-link"}
                prefetch={false}
                href={href}
                key={href}
                title={href === "/tools" ? "阅读、听力、测词、生词本、错题与 AI 私教" : undefined}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={active ? 2.25 : 1.8} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />
        <Link prefetch={false} href="/account" className="profile-card" aria-current={pathname.startsWith("/account") ? "page" : undefined}>
          <div className="avatar">舟</div>
          <div className="profile-copy">
            <strong>{sync.account?.displayName ?? "学习者"}</strong>
            <span>{guestPreview ? "进度仅存于当前浏览器" : sync.account ? "同步、离线与数据管理" : "登录以同步进度"}</span>
          </div>
          <UserRound size={16} className="profile-menu" />
        </Link>
      </aside>

      <div className="main-column" data-studying={studySlot ? "" : undefined}>
        {compactTools ? createPortal(
          <StudyTools key={searchKey} words={words}>{accountTools}</StudyTools>, studySlot.tools,
        ) : (
          <header className="topbar">
            <Link prefetch={false} className="mobile-brand" href="/app">
              <BoatMark />
              <strong>词舟</strong>
            </Link>
            <div className="breadcrumb"><strong>{title}</strong></div>
            <div className="topbar-actions">
              <VocabularySearch key={searchKey} words={words} />
              {accountTools}
            </div>
          </header>
        )}
        <main className="page-content">
          {sync.message && (
            <div className="storage-warning" role="status">
              {sync.message}
              <button type="button" onClick={() => { void refreshAndSync(); }}>重新连接</button>
            </div>
          )}
          {warning && <div className="storage-warning" role="alert">{warning}</div>}
          <HomeSlotContext.Provider value={setHomeSlot}>
            <StudySlotContext.Provider value={setStudySlot}>{children}</StudySlotContext.Provider>
          </HomeSlotContext.Provider>
        </main>
        <footer className="app-footer">
          <span>词舟 · 语境记忆与智能词典 · <Link href="/privacy" prefetch={false}>隐私与许可说明</Link></span>
          <span>{`版本 ${version}`}</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {primaryNavItems.map(({ href, shortLabel }) => {
          const Icon = navIcons[href];
          const active = current?.href === href;
          return (
            <Link className={active ? "mobile-nav-link active" : "mobile-nav-link"} href={href} key={href} prefetch={false} aria-current={active ? "page" : undefined}>
              <Icon size={19} />
              <span>{shortLabel}</span>
            </Link>
          );
        })}
        <div ref={setMobileSlot} data-companion-slot="mobile" />
      </nav>
      <FloatingCompanion key={sync.account?.id ?? "guest"} layout={layout} studySlot={studySlot} mobileSlot={mobileSlot} homeSlot={homeSlot} />
    </div>
  );
}
