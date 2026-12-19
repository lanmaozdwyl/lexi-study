"use client";

import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BookOpen, ChartNoAxesColumn, House, LayoutGrid, Sparkles, UserRound } from "lucide-react";
import { VocabularySearch } from "./vocabulary-search";
import { ThemeToggle } from "./theme-toggle";
import { StudySlotContext, type StudySlot } from "./companion-slot";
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

const noSubscription = () => () => {};

export function AppShell({ children }: { children: ReactNode }) {
  const [studySlot, setStudySlot] = useState<StudySlot | null>(null);
  const [mobileSlot, setMobileSlot] = useState<HTMLDivElement | null>(null);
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
    ? "登录 / 注册"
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

  return (
    <div className={`app-frame ${styles.mobileShell}`}>
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark"><Sparkles size={19} strokeWidth={2.4} /></span>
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
        <Link href="/account" className="profile-card" aria-current={pathname.startsWith("/account") ? "page" : undefined}>
          <div className="avatar">舟</div>
          <div className="profile-copy">
            <strong>{sync.account?.displayName ?? "学习者"}</strong>
            <span>{sync.account ? "同步、离线与数据管理" : "登录以同步进度"}</span>
          </div>
          <UserRound size={16} className="profile-menu" />
        </Link>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <Link className="mobile-brand" href="/app">
            <span className="brand-mark"><Sparkles size={17} /></span>
            <strong>词舟</strong>
          </Link>
          <div className="breadcrumb"><strong>{title}</strong></div>
          <div className="topbar-actions">
            <VocabularySearch key={pathname + ":" + (sync.account?.id ?? "guest")} words={words} />
            <ThemeToggle />
            <Link href="/account" className="sync-badge" title="账号、离线准备与导出管理"><UserRound size={14} />{badge}</Link>
          </div>
        </header>
        <main className="page-content">
          {sync.message && (
            <div className="storage-warning" role="status">
              {sync.message}
              <button type="button" onClick={() => { void refreshAndSync(); }}>重新连接</button>
            </div>
          )}
          {warning && <div className="storage-warning" role="alert">{warning}</div>}
          <StudySlotContext.Provider value={setStudySlot}>{children}</StudySlotContext.Provider>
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
      <FloatingCompanion key={sync.account?.id ?? "guest"} studySlot={studySlot} mobileSlot={mobileSlot} />
    </div>
  );
}
