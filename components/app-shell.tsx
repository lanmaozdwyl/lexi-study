"use client";

import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { AlertCircle, ArrowUpRight, Bookmark, BookOpen, ChartNoAxesColumn, Compass, House, Languages, Sparkles, UserRound, Ellipsis, Headphones, CalendarDays, CloudDownload, FileUp, PenLine, X } from "lucide-react";
import { VocabularySearch } from "./vocabulary-search";
import { version } from "@/package.json";
import { catalogWords } from "@/lib/study-catalog";
import { startAccountSync, useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";
import styles from "./study-shortcuts-mobile.module.css";

const navItems = [
  { href: "/app", label: "学习首页", shortLabel: "首页", icon: House },
  { href: "/study", label: "开始学习", shortLabel: "学习", icon: Sparkles },
  { href: "/wordbooks", label: "我的词书", shortLabel: "词书", icon: BookOpen },
  { href: "/collection", label: "生词本", shortLabel: "生词", icon: Bookmark },
  { href: "/practice", label: "专项练习", shortLabel: "专项", icon: Headphones },
  { href: "/mistakes", label: "错题复习", shortLabel: "错题", icon: AlertCircle },
  { href: "/stats", label: "学习统计", shortLabel: "统计", icon: ChartNoAxesColumn },
  { href: "/reports", label: "学习报告", shortLabel: "报告", icon: CalendarDays },
  { href: "/ai-practice", label: "AI 翻译", shortLabel: "翻译", icon: Languages },
];

const more = new Set(["/practice", "/mistakes", "/reports", "/ai-practice"]);
const essentials = navItems.filter(item => !more.has(item.href));
const tools = [
  ...navItems.filter(item => more.has(item.href)),
  { href: "/wordbooks#offline", label: "离线准备", icon: CloudDownload },
];

const toolHints: Record<string, string> = {
  "/wordbooks": "选择词书，在详情中按主题查词",
  "/wordbooks/import": "导入前对照已有同形词",
  "/mistakes": "筛选错题，选择正式巩固或不计分练习",
  "/stats": "查看各词书掌握度与到期明细",
  "/collection": "按词书和熟悉程度筛选后练习",
  "/reports": "按词书回看本周练习，对照两周词条",
  "/wordbooks#offline": "检查设备、兼容说明与待同步明细",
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
  return <>
    <button type="button" className={"mobile-nav-link" + (more.has(current ?? "") ? " active" : "")}
      aria-haspopup="dialog" aria-controls="study-tools" onClick={() => menu.current?.showModal()}>
      <Ellipsis size={19} /><span>更多</span>
    </button>
    <dialog id="study-tools" ref={menu} aria-labelledby="tools-title" className={`study-tools ${styles.mobileTools}`} role="dialog"
      onKeyDown={event => event.stopPropagation()}>
      <header><h2 id="tools-title">更多学习工具</h2>
        <button type="button" aria-label="关闭工具" onClick={() => menu.current?.close()}><X size={20} /></button>
      </header>
      {items.map(({ href, label, icon: Icon }) =>
        <Link href={href} key={href} aria-current={current === href ? "page" : undefined}
          onClick={() => menu.current?.close()}>
          <Icon size={18} /><span>{label}{toolHints[href] && <small aria-hidden>{toolHints[href]}</small>}</span>
          <ArrowUpRight size={16} />
        </Link>)}
    </dialog>
  </>;
}

const noSubscription = () => () => {};

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useAccountSync();
  useEffect(startAccountSync, []);
  const path = usePathname();
  const segment = useSelectedLayoutSegment();
  // All run-time word and book IDs share one prerendered Pages shell. Its
  // initial navigation must match that shell until the browser takes over.
  const pathname = useSyncExternalStore(noSubscription, () => path, () => segment === "cloud-item" ? "/cloud-item" : path);
  const inWord = pathname.startsWith("/words/");
  const current = navItems.find(({ href }) => inWord ? href === "/wordbooks" : pathname === href || pathname.startsWith(href + "/"));
  const title = pathname.startsWith("/words/listen/") ? "听音默写" : inWord ? "单词详情" : pathname === "/account/check-export" ? "检查导出文件" : pathname === "/wordbooks/import" ? "导入词书" : pathname.endsWith("/edit") ? "编辑词书" :
    pathname.startsWith("/wordbooks/starter/") ? "词书试读" : pathname.startsWith("/wordbooks/") ? "词书管理" : pathname.startsWith("/study/") ? "单词练习" :
    pathname === "/cloud-item" ? "学习内容" : current?.label ?? "账号与同步";
  const visibleNavItems = sync.aiHidden ? navItems.filter((item) => item.href !== "/ai-practice") : navItems;
  const visibleTools = sync.aiHidden ? tools.filter((item) => item.href !== "/ai-practice") : tools;
  const progress = useStoredProgress();
  const words = catalogWords(progress, false);
  const mistakes = words.filter((word) => progress.words[word.id]?.mistaken).length;
  const savedCount = words.filter(word => progress.wordCollection?.[word.id]?.favorite?.value).length;
  const warning = useStorageWarning();
  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => false);
  const badge = !sync.account ? "登录 / 注册" : sync.phase === "expired" ? "需重新登录"
    : !online ? (sync.pending ? `离线 · 待传 ${sync.pending}` : "已离线")
    : sync.phase === "syncing" ? "同步中" : sync.pending ? `${sync.pending} 条待同步`
    : sync.phase === "ready" ? "已同步" : "查看同步";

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
              <Link className={active ? "nav-link active" : "nav-link"} href={href} key={href} title={toolHints[href]} aria-current={active ? "page" : undefined}>
                <Icon size={18} strokeWidth={active ? 2.25 : 1.8} />
                <span>{label}</span>
                {href === "/collection" && savedCount > 0 && <span className="nav-count">{savedCount}</span>}
                {href === "/mistakes" && mistakes > 0 && <span className="nav-count">{mistakes}</span>}
              </Link>
            );
          })}
          <Link href="/wordbooks/import" prefetch={false} title={toolHints["/wordbooks/import"]}
            className={pathname === "/wordbooks/import" ? "nav-link active" : "nav-link"}
            aria-current={pathname === "/wordbooks/import" ? "page" : undefined}>
            <FileUp size={18} /><span>导入预览</span>
          </Link>
          <Link className="nav-link" href="/stats#spelling"><PenLine size={18} /><span>拼写重练</span></Link>
          <Link className="nav-link" href="/wordbooks#offline" title={toolHints["/wordbooks#offline"]}><CloudDownload size={18} /><span>离线准备</span></Link>
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <div className="note-icon"><Compass size={17} /></div>
          <p>每天一点点，词汇会慢慢长成自己的。</p>
          <Link href="/study">继续今天的学习 <ArrowUpRight size={14} /></Link>
        </div>
        <Link href="/account" className="profile-card" aria-current={pathname.startsWith("/account") ? "page" : undefined}>
          <div className="avatar">舟</div>
          <div className="profile-copy"><strong>{sync.account?.displayName ?? "学习者"}</strong><span>{sync.account ? "同步、导出与文件对照" : "登录以同步进度"}</span></div>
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
            <Link href="/account" className="sync-badge" title="账号与同步 · 导出、检查与对照"><UserRound size={14} />{badge}</Link>
          </div>
        </header>
        <main className="page-content">{sync.message && <div className="storage-warning" role="status">{sync.message}<button type="button" onClick={() => { void refreshAndSync(); }}>重新连接</button></div>}{warning && <div className="storage-warning" role="alert">{warning}</div>}{children}</main>
        <footer className="app-footer"><span>词舟 · 让每一次回忆都更有把握 · <Link href="/privacy" prefetch={false}>隐私与数据说明</Link></span><span>{`体验版 ${version}`}</span></footer>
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
    </div>
  );
}
