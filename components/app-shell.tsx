"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AlertCircle, ArrowUpRight, Bookmark, BookOpen, ChartNoAxesColumn, Compass, House, Languages, Sparkles, UserRound } from "lucide-react";
import { VocabularySearch } from "./vocabulary-search";
import { version } from "@/package.json";
import { catalogWords } from "@/lib/study-catalog";
import { startAccountSync, useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";

const navItems = [
  { href: "/app", label: "学习首页", shortLabel: "首页", icon: House },
  { href: "/study", label: "开始学习", shortLabel: "学习", icon: Sparkles },
  { href: "/wordbooks", label: "我的词书", shortLabel: "词书", icon: BookOpen },
  { href: "/collection", label: "生词本", shortLabel: "生词", icon: Bookmark },
  { href: "/mistakes", label: "错题复习", shortLabel: "错题", icon: AlertCircle },
  { href: "/stats", label: "学习统计", shortLabel: "统计", icon: ChartNoAxesColumn },
  { href: "/ai-practice", label: "AI 翻译", shortLabel: "翻译", icon: Languages },
];

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useAccountSync();
  useEffect(startAccountSync, []);
  const pathname = usePathname();
  const inWord = pathname.startsWith("/words/");
  const current = navItems.find(({ href }) => inWord ? href === "/wordbooks" : pathname === href || pathname.startsWith(href + "/"));
  const title = pathname.startsWith("/words/listen/") ? "听音默写" : inWord ? "单词详情" : pathname === "/wordbooks/import" ? "导入词书" : pathname.endsWith("/edit") ? "编辑词书" :
    pathname.startsWith("/wordbooks/starter/") ? "原创词书试读" : pathname.startsWith("/wordbooks/") ? "词书管理" : pathname.startsWith("/study/") ? "单词练习" :
    current?.label ?? "账号与同步";
  const progress = useStoredProgress();
  const words = catalogWords(progress, false);
  const mistakes = words.filter((word) => progress.words[word.id]?.mistaken).length;
  const savedCount = words.filter(word => progress.wordCollection?.[word.id]?.favorite?.value).length;
  const warning = useStorageWarning();

  return (
    <div className="app-frame">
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
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = current?.href === href;
            return (
              <Link className={active ? "nav-link active" : "nav-link"} href={href} key={href} aria-current={active ? "page" : undefined}>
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
          <p>每天一点点，词汇会慢慢长成自己的。</p>
          <Link href="/study">继续今天的学习 <ArrowUpRight size={14} /></Link>
        </div>
        <Link href="/account" className="profile-card">
          <div className="avatar">舟</div>
          <div className="profile-copy"><strong>{sync.account?.displayName ?? "学习者"}</strong><span>{sync.account ? "账号学习空间" : "登录以同步进度"}</span></div>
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
            <Link href="/account" className="sync-badge"><UserRound size={14} />{sync.account ? sync.phase === "syncing" ? "同步中" : sync.pending ? `${sync.pending} 条待同步` : sync.phase === "ready" ? "已同步" : "查看同步" : "登录 / 注册"}</Link>
          </div>
        </header>
        <main className="page-content">{sync.message && <div className="storage-warning" role="status">{sync.message}<button type="button" onClick={() => { void refreshAndSync(); }}>重新连接</button></div>}{warning && <div className="storage-warning" role="alert">{warning}</div>}{children}</main>
        <footer className="app-footer">词舟 · 让每一次回忆都更有把握 <span>{`体验版 ${version}`}</span></footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {navItems.map(({ href, shortLabel, icon: Icon }) => {
          const active = current?.href === href;
          return (
            <Link className={active ? "mobile-nav-link active" : "mobile-nav-link"} href={href} key={href} aria-current={active ? "page" : undefined}>
              <Icon size={19} />
              <span>{shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
