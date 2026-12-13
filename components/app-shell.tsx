"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, ArrowUpRight, BookOpen, Compass, House, Languages, Search, Sparkles, UserRound } from "lucide-react";
import { version } from "@/package.json";
import { catalogWords } from "@/lib/study-catalog";
import { startAccountSync, useAccountSync, refreshAndSync } from "@/lib/account-sync";
import { useStorageWarning, useStoredProgress } from "@/lib/study-progress";

const navItems = [
  { href: "/app", label: "学习首页", shortLabel: "首页", icon: House },
  { href: "/study", label: "开始学习", shortLabel: "学习", icon: Sparkles },
  { href: "/wordbooks", label: "我的词书", shortLabel: "词书", icon: BookOpen },
  { href: "/mistakes", label: "错题复习", shortLabel: "错题", icon: AlertCircle },
  { href: "/ai-practice", label: "AI 翻译", shortLabel: "AI 翻译", icon: Languages },
];

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useAccountSync();
  useEffect(startAccountSync, []);
  const pathname = usePathname();
  const router = useRouter();
  const progress = useStoredProgress();
  const mistakeIds = catalogWords(progress, false).filter((word) => progress.words[word.id]?.mistaken).map((word) => word.id);
  const warning = useStorageWarning();
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const results = query.trim()
    ? catalogWords(progress, false).filter((word) => (word.word + word.meaning).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5)
    : [];

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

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
            const active = pathname === href || ((href === "/study" || href === "/wordbooks") && pathname.startsWith(href + "/"));
            return (
              <Link className={active ? "nav-link active" : "nav-link"} href={href} key={href} aria-current={active ? "page" : undefined}>
                <Icon size={18} strokeWidth={active ? 2.25 : 1.8} />
                <span>{label}</span>
                {href === "/mistakes" && mistakeIds.length > 0 && <span className="nav-count">{mistakeIds.length}</span>}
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
          <div className="mobile-brand">
            <span className="brand-mark"><Sparkles size={17} /></span>
            <strong>词舟</strong>
          </div>
          <div className="breadcrumb"><span>学习空间</span><span className="crumb-divider">/</span><strong>{navItems.find((item) => item.href === pathname)?.label ?? (pathname === "/account" ? "账号与同步" : pathname.startsWith("/wordbooks/") ? "词书管理" : "语境练习")}</strong></div>
          <div className="topbar-actions">
            <div className="search-wrap">
              <label className="search-box">
                <Search size={16} />
                <input
                  ref={searchInput}
                  aria-label="搜索我的词汇"
                  placeholder="搜索我的词汇"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setSearchOpen(false);
                    if (event.key === "Enter" && results[0]) {
                      router.push("/study/" + results[0].id);
                      setQuery("");
                      setSearchOpen(false);
                    }
                  }}
                />
                <kbd>⌘ K</kbd>
              </label>
              {searchOpen && query.trim() && (
                <div className="search-results">
                  {results.length ? results.map((word) => (
                    <Link
                      href={"/study/" + word.id}
                      className="search-result"
                      key={word.id}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => { setQuery(""); setSearchOpen(false); }}
                    >
                      <span><strong>{word.word}</strong><small>{word.partOfSpeech}</small></span>
                      <em>{word.meaning}</em>
                    </Link>
                  )) : <span className="search-empty">没有匹配的词汇</span>}
                </div>
              )}
            </div>
            <Link href="/account" className="sync-badge"><UserRound size={14} />{sync.account ? sync.phase === "syncing" ? "同步中" : sync.pending ? `${sync.pending} 条待同步` : sync.phase === "ready" ? "已同步" : "查看同步" : "登录 / 注册"}</Link>
          </div>
        </header>
        <main className="page-content">{sync.message && <div className="storage-warning" role="status">{sync.message}<button type="button" onClick={() => { void refreshAndSync(); }}>重新连接</button></div>}{warning && <div className="storage-warning" role="alert">{warning}</div>}{children}</main>
        <footer className="app-footer">词舟 · 让每一次回忆都更有把握 <span>{`体验版 ${version}`}</span></footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {navItems.map(({ href, shortLabel, icon: Icon }) => {
          const active = pathname === href || ((href === "/study" || href === "/wordbooks") && pathname.startsWith(href + "/"));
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
