"use client";

import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  AudioLines,
  Bookmark,
  BookOpen,
  Bot,
  CalendarDays,
  ChartNoAxesColumn,
  Columns2,
  CloudDownload,
  Compass,
  Ellipsis,
  FileText,
  Headphones,
  House,
  Languages,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { VocabularySearch } from "./vocabulary-search";
import { ThemeToggle } from "./theme-toggle";
import { FloatingCompanion } from "./floating-companion";
import { version } from "@/package.json";
import { useHydrateProgressCatalog } from "@/lib/official-books-client";
import { catalogWords } from "@/lib/study-catalog";
import { startAccountSync, useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";
import { setFocusMode } from "@/lib/focus-mode";
import styles from "./study-shortcuts-mobile.module.css";

const navItems = [
  { href: "/app", label: "学习首页", shortLabel: "首页", icon: House },
  { href: "/study", label: "开始学习", shortLabel: "学习", icon: Sparkles },
  { href: "/wordbooks", label: "分阶段词书", shortLabel: "词书", icon: BookOpen },
  { href: "/vocab-test", label: "词汇量测试", shortLabel: "测词", icon: Compass },
  { href: "/read", label: "沉浸阅读", shortLabel: "阅读", icon: FileText },
  { href: "/listen", label: "磨耳朵", shortLabel: "磨耳", icon: AudioLines },
  { href: "/confusables", label: "易混词辨析", shortLabel: "辨析", icon: Columns2 },
  { href: "/collection", label: "生词本", shortLabel: "生词", icon: Bookmark },
  { href: "/mistakes", label: "错题复习", shortLabel: "错题", icon: AlertCircle },
  { href: "/stats", label: "学习统计", shortLabel: "统计", icon: ChartNoAxesColumn },
  { href: "/ai-coach", label: "AI 教练", shortLabel: "教练", icon: Bot },
  { href: "/ai-practice", label: "AI 翻译", shortLabel: "翻译", icon: Languages },
];

const more = new Set(["/read", "/listen", "/confusables", "/collection", "/mistakes", "/stats", "/ai-coach", "/ai-practice"]);
const essentials = navItems.filter((item) => !more.has(item.href));
const tools = [
  { href: "/read", label: "沉浸阅读", icon: FileText },
  { href: "/listen", label: "磨耳朵", icon: AudioLines },
  { href: "/confusables", label: "易混词辨析", icon: Columns2 },
  { href: "/collection", label: "生词本", icon: Bookmark },
  { href: "/mistakes", label: "错题复习", icon: AlertCircle },
  { href: "/practice", label: "专项练习", icon: Headphones },
  { href: "/stats", label: "学习统计与拼写", icon: ChartNoAxesColumn },
  { href: "/reports", label: "学习报告", icon: CalendarDays },
  { href: "/account#offline", label: "账号与离线准备", icon: CloudDownload },
  { href: "/ai-coach", label: "AI 教练", icon: Bot },
  { href: "/ai-practice", label: "AI 翻译", icon: Languages },
];

const toolHints: Record<string, string> = {
  "/read": "阅读分级或自贴短文，高亮词书生词并一键开练",
  "/listen": "单词与例句连播磨耳朵，支持盲听、跟读和后台播放",
  "/confusables": "选出适合语境的词，换个句子重练错题",
  "/wordbooks": "按中学、大学、考研、留学阶段挑词书",
  "/vocab-test": "2 分钟免登录估算词汇量与考纲覆盖率",
  "/mistakes": "筛选错题，巩固掌握薄弱词汇",
  "/stats": "查看掌握度、复习日历与拼写记录",
  "/collection": "按词书和熟悉程度筛选后练习",
  "/reports": "回看本周每日学习与两周对比",
  "/account#offline": "账号同步、数据导出与本机离线准备",
  "/ai-coach": "自带 API Key 浏览器直连私教：造句纠错、翻译点评与场景例句",
};

function subscribeNetwork(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

function MoreTools({ current, items }: { current?: string; items: typeof tools }) {
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 821px)");
    const close = () => menu.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  return (
    <>
      <button
        type="button"
        className={"mobile-nav-link" + (more.has(current ?? "") ? " active" : "")}
        aria-haspopup="dialog"
        aria-controls="study-tools"
        onClick={() => menu.current?.showModal()}
      >
        <Ellipsis size={19} />
        <span>更多</span>
      </button>
      <dialog
        id="study-tools"
        ref={menu}
        aria-labelledby="tools-title"
        className={`study-tools ${styles.mobileTools}`}
        role="dialog"
        onKeyDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2 id="tools-title">更多学习工具</h2>
          <button type="button" aria-label="关闭工具" onClick={() => menu.current?.close()}>
            <X size={20} />
          </button>
        </header>
        {items.map(({ href, label, icon: Icon }) => (
          <Link
            href={href}
            key={href}
            aria-current={current === href ? "page" : undefined}
            onClick={() => menu.current?.close()}
          >
            <Icon size={18} />
            <span>
              {label}
              {toolHints[href] && <small aria-hidden>{toolHints[href]}</small>}
            </span>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </dialog>
    </>
  );
}

const noSubscription = () => () => {};

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useAccountSync();
  useEffect(startAccountSync, []);
  const progress = useStoredProgress();
  const path = usePathname();
  const segment = useSelectedLayoutSegment();
  const pathname = useSyncExternalStore(noSubscription, () => path, () => (segment === "cloud-item" ? "/cloud-item" : path));
  // The shelf uses its small membership index. The book and study screens
  // request exactly the catalog they need, which can differ from the active one.
  const managesCatalog = pathname === "/wordbooks" || pathname.startsWith("/wordbooks/official-")
    || pathname === "/study" || pathname === "/confusables" || pathname === "/listen";
  useHydrateProgressCatalog(progress, !managesCatalog);
  useEffect(() => {
    if (!pathname.startsWith("/study")) {
      setFocusMode(false);
    }
  }, [pathname]);
  const inWord = pathname.startsWith("/words/");
  const current = navItems.find(({ href }) => (inWord ? href === "/wordbooks" : pathname === href || pathname.startsWith(href + "/")));
  const title = pathname.startsWith("/words/listen/")
    ? "听音默写"
    : inWord
      ? "单词详情"
      : pathname === "/vocab-test"
        ? "词汇量测试"
        : pathname === "/read"
          ? "沉浸阅读"
          : pathname === "/listen"
            ? "磨耳朵"
            : pathname === "/ai-coach"
              ? "AI 教练"
              : pathname === "/account/check-export"
          ? "检查导出文件"
          : pathname === "/wordbooks/import"
            ? "导入自建词表"
            : pathname.endsWith("/edit")
              ? "编辑词书"
              : pathname.startsWith("/wordbooks/starter/")
                ? "词书已升级"
                : pathname.startsWith("/wordbooks/")
                  ? "词书详情"
                  : pathname.startsWith("/study/")
                    ? "单词练习"
                    : pathname === "/cloud-item"
                      ? "学习内容"
                      : current?.label ?? "账号与同步";

  const visibleNavItems = sync.aiHidden ? navItems.filter((item) => item.href !== "/ai-practice") : navItems;
  const visibleTools = sync.aiHidden ? tools.filter((item) => item.href !== "/ai-practice") : tools;
  const words = catalogWords(progress, false);
  const mistakes = Object.values(progress.words).filter((w) => w.mistaken).length;
  const savedCount = Object.values(progress.wordCollection ?? {}).filter((c) => c.favorite?.value).length;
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

        <div className="sidebar-label">学习空间</div>
        <nav className="side-nav" aria-label="主导航">
          {visibleNavItems.map(({ href, label, icon: Icon }) => {
            const active = current?.href === href && pathname !== "/wordbooks/import";
            return (
              <Link
                className={active ? "nav-link active" : "nav-link"}
                prefetch={false}
                href={href}
                key={href}
                title={toolHints[href]}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={active ? 2.25 : 1.8} />
                <span>{label}</span>
                {href === "/collection" && savedCount > 0 && <span className="nav-count">{savedCount}</span>}
                {href === "/mistakes" && mistakes > 0 && <span className="nav-count">{mistakes}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <div className="note-icon"><Compass size={17} /></div>
          <p>不知道选哪本词书？先做个 2 分钟词汇量自测。</p>
          <Link href="/vocab-test">测一测词汇量 <ArrowUpRight size={14} /></Link>
        </div>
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
          <div className="breadcrumb"><span>学习空间</span><span className="crumb-divider">/</span><strong>{title}</strong></div>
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
          {children}
        </main>
        <footer className="app-footer">
          <span>词舟 · 语境记忆与智能词典 · <Link href="/privacy" prefetch={false}>隐私与许可说明</Link></span>
          <span>{`版本 ${version}`}</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {essentials.map(({ href, shortLabel, icon: Icon }) => {
          const active = current?.href === href;
          return (
            <Link className={active ? "mobile-nav-link active" : "mobile-nav-link"} href={href} key={href} title={toolHints[href]} aria-current={active ? "page" : undefined}>
              <Icon size={19} />
              <span>{shortLabel}</span>
            </Link>
          );
        })}
        <MoreTools key={pathname} current={current?.href} items={visibleTools} />
      </nav>
      <FloatingCompanion />
    </div>
  );
}
