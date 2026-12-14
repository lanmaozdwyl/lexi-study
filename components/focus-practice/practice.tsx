"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, BookOpenCheck, Check, Headphones, Languages, Shuffle } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { useStoredProgress } from "@/lib/study-progress";
import {
  MAX_ROUND_SIZE, practiceCatalog, prepareCards, roundSize, scopeLabels, startRound,
  type PracticeMode, type PracticeRound, type PracticeScope,
} from "@/lib/focus-practice";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { Training } from "./training";
import styles from "./practice.module.css";

const modes = [
  { id: "text", title: "看中文选英文", icon: Languages },
  { id: "listen", title: "听发音选释义", icon: Headphones },
  { id: "mixed", title: "混合练习", icon: Shuffle },
] as const;
const scopes = Object.keys(scopeLabels) as PracticeScope[];

// The offline page can revoke access before the next account refresh.
function subscribe(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
}

function readableOwner() {
  try { return localStorage.getItem(ACTIVE_KEY) ? offlineOwner() : "guest"; }
  catch { return "guest"; }
}

export function FocusPractice() {
  const sync = useAccountSync();
  const query = useSearchParams();
  const initialScope = scopes.find(scope => scope === query.get("scope")) ?? "favorite";
  const initialBook = query.get("book") ?? "";
  const owner = useSyncExternalStore(subscribe, readableOwner, () => null);
  if (sync.phase === "loading") return <p role="status">正在打开专项练习…</p>;
  const ownerId = sync.account?.id ?? null;
  if (sync.phase === "expired" || owner !== (ownerId ?? "guest")) {
    return <section className="empty-state">
      <h1>请重新确认账号</h1>
      <p>登录状态已变化，本轮练习已结束。请重新登录后再选词。</p>
      <Link href="/account" className="button button-primary">前往账号与同步</Link>
    </section>;
  }
  return <Practice key={JSON.stringify([owner, initialScope, initialBook])}
    ownerId={ownerId} initialScope={initialScope} initialBook={initialBook} />;
}

type Session = { initial: PracticeRound; books: string[] };

function Practice({ ownerId, initialScope, initialBook }: {
  ownerId: string | null; initialScope: PracticeScope; initialBook: string;
}) {
  const progress = useStoredProgress();
  const [bookId, setBookId] = useState(initialBook);
  const [scope, setScope] = useState<PracticeScope>(initialScope);
  const [mode, setMode] = useState<PracticeMode>("text");
  const [count, setCount] = useState("10");
  const [session, setSession] = useState<Session | null>(null);
  const [archived, setArchived] = useState(false);
  const catalog = practiceCatalog(progress, bookId);
  const bookIds = catalog.books.map(book => book.id);

  // Cache Components hides routes instead of unmounting them. Never restore an
  // old exercise after navigation, even if the same account comes back.
  useLayoutEffect(() => {
    const clear = () => setSession(null);
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  // Reset during render so neither options nor revealed results can flash
  // after an archive. Changing a favorite or rating does not change the round.
  if (session && session.books.some(id => !bookIds.includes(id))) {
    setSession(null);
    setArchived(true);
    if (!bookIds.includes(bookId)) setBookId("");
    return null;
  }
  if (session) return <Training initial={session.initial} bookId={bookId} progress={progress}
    ownerId={ownerId} onExit={() => setSession(null)} />;

  const targets = catalog.scopes[scope];
  const available = prepareCards(catalog.visible, targets).length;
  const requested = Number(count);
  const actual = roundSize(available, requested);
  const invalid = !roundSize(1, requested);
  const missingBook = bookId && !bookIds.includes(bookId);
  const skipped = targets.length - available;
  const allArchived = !!progress.customBooks?.length && progress.customBooks.every(book => !bookIds.includes(book.id));

  function begin() {
    if (!actual) return;
    const cards = prepareCards(catalog.visible, targets, Math.random);
    setArchived(false);
    setSession({ books: bookIds, initial: startRound(cards, mode, actual) });
  }

  return <div className={styles.page}>
    <div className={styles.intro}>
      <div>
        <span className="section-kicker">{ownerId ? "账号学习空间" : "本机体验"}</span>
        <h1>专项练习</h1>
      </div>
      <Link href="/collection"><ArrowLeft size={16} aria-hidden />生词本</Link>
    </div>
    {archived && <p role="status" className={styles.notice}>词书已归档或移除，本轮已结束。请重新选词。</p>}
    <div className={styles.setup}>
      <section className={styles.settings} aria-label="练习设置">
        <label className={styles.field}>词书
          <select value={bookId} onChange={event => setBookId(event.target.value)}>
            <option value="">全部在用词书</option>
            {missingBook && <option disabled value={bookId}>所选词书已不可用</option>}
            {catalog.books.map(book => <option key={book.id} value={book.id}>{book.name}</option>)}
          </select>
        </label>
        {(allArchived || missingBook) && <p className={styles.hint}>
          {allArchived ? "自定义词书已全部归档，仍可选择体验词书。" : "请重新选择在用词书。"}
          <Link href="/wordbooks">管理词书</Link>
        </p>}
        <fieldset>
          <legend>学习范围</legend>
          <div className={styles.scopes}>
            {scopes.map(value => <button key={value} aria-pressed={scope === value}
              onClick={() => setScope(value)}>
              {scopeLabels[value]}<span>{catalog.scopes[value].length}</span>
            </button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>练习题型</legend>
          <div className={styles.modes}>
            {modes.map(({ id, title, icon: Icon }) => <button key={id} aria-pressed={mode === id}
              onClick={() => setMode(id)}>
              <Icon size={21} aria-hidden />{title}{mode === id && <Check size={15} aria-hidden />}
            </button>)}
          </div>
          {mode !== "text" && <p className={styles.hint}>
            {mode === "mixed" && "从文字题开始，两种题型交替出现。"}听力题需主动点播，可随时改用文字。
          </p>}
        </fieldset>
        <fieldset>
          <legend>每轮题量</legend>
          <div className={styles.quantity}>
            {[5, 10, 20].map(n => <button key={n} aria-pressed={requested === n} onClick={() => setCount(String(n))}>{n} 题</button>)}
            <label>自定义<input type="number" inputMode="numeric" min={1} max={MAX_ROUND_SIZE}
              value={count} aria-invalid={invalid} onChange={event => setCount(event.target.value)} /></label>
          </div>
          {invalid && <p role="alert" className={styles.hint}>请输入 1 到 {MAX_ROUND_SIZE} 之间的整数。</p>}
        </fieldset>
      </section>
      <aside className={styles.preview} aria-label="本轮预览">
        <div className={styles.forecast}>
          <div>
            <h2>本轮练习</h2>
            <p aria-live="polite"><strong>{actual}</strong> 题</p>
          </div>
          <BookOpenCheck size={76} strokeWidth={1.15} aria-hidden />
        </div>
        <div className={styles.details} role="status">
          {!targets.length ? <>
            <p>当前范围还没有可练习的词。</p>
            {catalog.scopes.all.length > 0 && <button onClick={() => setScope("all")}>
              <BookOpen size={16} aria-hidden />改练全部词条
            </button>}
          </> : <>
            <p>{scopeLabels[scope]} · 可练 {available} 个词条</p>
            {requested > available && !invalid && available > 0 && <p>按可用词量出题，每词一次。</p>}
            {skipped > 0 && <p>跳过 {skipped} 个词条，中文提示或干扰项不足。</p>}
          </>}
        </div>
        <button className={styles.start} disabled={!actual} onClick={begin}>开始练习<ArrowRight size={18} aria-hidden /></button>
        <p className={styles.finePrint}>成绩仅本轮可见，不计入每日目标、正式答题或拼写统计，不改变复习安排。</p>
      </aside>
    </div>
    <p className={styles.note}>完成后可按结果筛选，勾选词条换个题型再练。选项来自全部在用词书，同形词的不同语境可分别练习。</p>
  </div>;
}
