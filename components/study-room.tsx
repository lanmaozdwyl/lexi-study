"use client";

import Link from "next/link";
import { choiceOrder } from "@/public/offline-store.js";
import { InteractiveSentence } from "./inline-word-lookup";
import { StudyWordTools } from "./word-tools";
import { RecallPractice } from "./recall-practice";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { useEnsureOfficialWords, useOfficialBook } from "@/lib/official-books-client";
import { catalogWords, catalogBooks, catalogBookWords, getLoadedOfficialWord, getLoadedOfficialWords } from "@/lib/study-catalog";
import { dueWords } from "@/lib/study-planner";
import { getStudyQueue, type ReviewRating, type StudyMode, type StudyProgress } from "@/lib/study-engine";
import { recordAnswer, useStoredProgress } from "@/lib/study-progress";
import { localEnglish, selectVoice, speakLocal, type Accent } from "@/lib/word-audio";
import { useAccountSync } from "@/lib/account-sync";

const subscribe = () => () => {};
const AUTO_SPEAK_KEY = "lexi-auto-speak-v1";
const ACCENT_KEY = "lexi-study-accent-v1";
const modeLabels = { learn: "今日学习", review: "到期复习", "review-all": "到期复习", extra: "新词加练", mistakes: "错题巩固" };

function playStudyWord(text: string, accent: Accent) {
  try {
    const engine = window.speechSynthesis;
    if (typeof window.SpeechSynthesisUtterance !== "function" || typeof engine?.speak !== "function") return;
    const voice = selectVoice(localEnglish(engine.getVoices()), accent);
    if (voice) {
      speakLocal(text, voice, 1, () => {});
    } else {
      engine.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = accent;
      engine.speak(u);
    }
  } catch {
    // Browser may block speech synthesis
  }
}

export function StudyRoom({ initialWordId, mode = "learn" }: { initialWordId?: string; mode?: StudyMode }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);

  const bookToLoad = !initialWordId && isOfficialBookId(progress.activeWordbook) ? progress.activeWordbook : undefined;
  const bookState = useOfficialBook(bookToLoad);
  const idsToEnsure = initialWordId
    ? [initialWordId]
    : mode === "mistakes" || mode === "review-all" || mode === "review"
      ? Object.keys(progress.words)
      : [];
  const wordsLoading = useEnsureOfficialWords(idsToEnsure);

  if (!ready || sync.phase === "loading") {
    return <div className="empty-state" role="status">正在准备你的学习计划…</div>;
  }

  if (initialWordId) {
    const hasWord = catalogWords(progress, false).some((w) => w.id === initialWordId) || !!getLoadedOfficialWord(initialWordId);
    if (!hasWord && wordsLoading) {
      return <div className="empty-state" role="status">正在从总词库加载该单词…</div>;
    }
    if (!hasWord) {
      return (
        <section className="empty-state">
          <h2>这个单词暂时不可用</h2>
          <p>词书可能已归档。请在我的词书中恢复，或确认已登录收录它的账号。</p>
          <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
        </section>
      );
    }
  } else {
    const activeNeedsLoad = isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook) && bookState.loading;
    const progressNeedsLoad = (mode === "mistakes" || mode === "review-all")
      && Object.keys(progress.words).some((id) => isOfficialWordId(id) && !getLoadedOfficialWord(id))
      && wordsLoading;
    if (activeNeedsLoad || progressNeedsLoad) {
      return <div className="empty-state" role="status">正在加载词书词汇…</div>;
    }
    if (bookState.error && isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook)) {
      return (
        <section className="empty-state">
          <h2>词书加载失败</h2>
          <p>{bookState.error}</p>
          <Link href="/wordbooks" className="button button-primary">返回词书列表</Link>
        </section>
      );
    }
  }

  return (
    <StudySession
      key={`${round}-${bfcacheId}-${sync.account?.id ?? "guest"}-${mode}-${initialWordId ?? progress.activeWordbook}`}
      initialProgress={progress}
      initialWordId={initialWordId}
      mode={mode}
      signedIn={Boolean(sync.account)}
      onNextRound={() => setRound((value) => value + 1)}
    />
  );
}

function StudySession({
  initialProgress,
  initialWordId,
  mode,
  signedIn,
  onNextRound,
}: {
  initialProgress: StudyProgress;
  initialWordId?: string;
  mode: StudyMode;
  signedIn: boolean;
  onNextRound: () => void;
}) {
  // Freeze this round's queue: saving an answer must not remove the current card.
  const [queue] = useState<WordItem[]>(() =>
    initialWordId
      ? catalogWords(initialProgress, false).filter((word) => word.id === initialWordId)
      : getStudyQueue(initialProgress, mode),
  );
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [ratingUsed, setRatingUsed] = useState<ReviewRating | null>(null);
  const [recalling, setRecalling] = useState(false);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState<{ word: WordItem; correct: boolean }[]>([]);
  const [dueAt, setDueAt] = useState("");
  const [stability, setStability] = useState<number | undefined>(undefined);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AUTO_SPEAK_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [accent, setAccent] = useState<Accent>(() => {
    try {
      return window.localStorage.getItem(ACCENT_KEY) === "en-GB" ? "en-GB" : "en-US";
    } catch {
      return "en-US";
    }
  });

  const locked = useRef(false);
  const word = queue[index];
  const resolved = selected !== null;
  const correct = selected === word?.answerIndex;
  const books = catalogBooks(initialProgress);
  const book = books.find((item) => item.id === initialProgress.activeWordbook) ?? books[0];
  const source = word && book && !book.wordIds.includes(word.id)
    ? books.find((item) => item.wordIds.includes(word.id)) ?? null
    : book ?? null;
  const correctCount = answers.filter((answer) => answer.correct).length;
  const wrongAnswers = answers.filter((answer) => !answer.correct);

  const unavailable = !!word && !catalogWords(initialProgress, false).some((item) => item.id === word.id);

  useEffect(() => {
    if (!word || !autoSpeak || finished || resolved) return;
    playStudyWord(word.word, accent);
  }, [word, autoSpeak, accent, finished, resolved]);

  const toggleAutoSpeak = () => {
    const nextVal = !autoSpeak;
    setAutoSpeak(nextVal);
    try {
      window.localStorage.setItem(AUTO_SPEAK_KEY, nextVal ? "1" : "0");
    } catch {
      // Ignore private storage limitations
    }
    if (nextVal && word) playStudyWord(word.word, accent);
  };

  const toggleAccent = () => {
    const nextAcc: Accent = accent === "en-US" ? "en-GB" : "en-US";
    setAccent(nextAcc);
    try {
      window.localStorage.setItem(ACCENT_KEY, nextAcc);
    } catch {
      // Ignore
    }
    if (word) playStudyWord(word.word, nextAcc);
  };

  const choose = useCallback(
    (answerIndex: number, rating?: ReviewRating) => {
      if (locked.current || !word || finished || unavailable) return;
      locked.current = true;
      const isCorrect = answerIndex === word.answerIndex;
      const saved = recordAnswer(word.id, answerIndex, rating);
      setDueAt(saved?.dueAt ?? "");
      setStability(saved?.stability);
      setRatingUsed(rating ?? (isCorrect ? "good" : "again"));
      setSelected(answerIndex);
      setAnswers((current) => [...current, { word, correct: isCorrect }]);
    },
    [word, finished, unavailable],
  );

  const next = useCallback(() => {
    if (!locked.current) return;
    if (index + 1 >= queue.length) {
      setFinished(true);
      return;
    }
    locked.current = false;
    setIndex((current) => current + 1);
    setSelected(null);
    setRatingUsed(null);
    setDueAt("");
    setStability(undefined);
  }, [index, queue.length]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        finished ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.closest("input, textarea, select, [contenteditable=true], [data-word-tools], dialog, nav, header, aside")
      ) {
        return;
      }
      if (!resolved && /^[1-4]$/.test(event.key) && word) {
        event.preventDefault();
        choose(choiceOrder(word.id)[Number(event.key) - 1]);
      } else if (!resolved && event.key === "5" && word) {
        event.preventDefault();
        choose((word.answerIndex + 1) % 4, "again");
      } else if (!resolved && event.key.toLowerCase() === "e" && word) {
        event.preventDefault();
        choose(word.answerIndex, "easy");
      } else if (event.key.toLowerCase() === "r" && word) {
        event.preventDefault();
        playStudyWord(word.word, accent);
      } else if (resolved && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [choose, next, resolved, finished, word, accent]);

  if (unavailable || (initialWordId && !word)) {
    return (
      <section className="empty-state">
        <h2>这个单词暂时不可用</h2>
        <p>请确认已登录收录这个词的账号，或回到词书选择其他内容。</p>
        <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
      </section>
    );
  }

  if (!queue.length) {
    const freshCount = book ? catalogBookWords(book.id, initialProgress).filter((item) => !initialProgress.words[item.id]).length : 0;
    const extra = getStudyQueue(initialProgress, "extra").length;
    const canContinue = mode === "learn" && extra > 0;
    const capped = freshCount > 0 && !extra;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        <section className="empty-state">
          <div className="empty-state-icon"><Check size={24} /></div>
          <h2>
            {mode === "mistakes"
              ? "错题已经全部巩固"
              : mode === "review" || mode === "review-all"
                ? "现在没有到期的复习"
                : capped
                  ? "今天的新词额度已用完"
                  : freshCount
                    ? "今天的目标已完成"
                    : "这本词书已全部学过"}
          </h2>
          <p>{mode === "mistakes" ? "继续学习新词，或等下一次复习。" : "学过的词会在到期后自动出现在复习计划里。你也可以换一本词书继续积累。"}</p>
          <div className="finish-actions">
            <Link href="/stats" className="button button-soft">查看复习日历</Link>
            {capped ? (
              <Link href="/app" className="button button-primary">调整学习计划</Link>
            ) : canContinue ? (
              <Link href="/study?mode=extra" className="button button-primary">再学 {extra} 个新词<ArrowRight size={15} /></Link>
            ) : (
              <Link href="/wordbooks" className="button button-primary">挑选词书</Link>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (finished) {
    const visible = new Set(catalogWords(initialProgress, false).map((item) => item.id));
    const now = new Date();
    const remaining = dueWords(initialProgress, now, true).length;
    const nextMode = mode === "review" && dueWords(initialProgress, now).length ? "review" : "review-all";
    const batch = getStudyQueue(initialProgress, nextMode, now).length;
    const nextLabel = (nextMode === "review" ? "本书下一轮 " : "跨书下一轮 ") + batch + " 词 →";
    const items = answers.map((answer) => answer.word).filter((item) => visible.has(item.id));
    if (recalling && items.length) return <RecallPractice key={items.length} words={items} onExit={() => setRecalling(false)} />;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        <section className="finish-card">
          <div className="finish-icon"><Check size={28} /></div>
          <span className="section-kicker">这一轮完成</span>
          <h1>{wrongAnswers.length ? "找到要巩固的词，也是一种进步。" : "做得很好，今天又向前了一点。"}</h1>
          <p>本轮的答题记录和下次复习时间已经更新。{wrongAnswers.length ? "答错的词已加入错题本，可以单独再练。" : "下次到期时，再试着把这些词想起来。"}</p>
          {remaining > 0 && (
            <p>
              全部词书还有 {remaining} 词到期。
              {mode === nextMode ? (
                <button className="button button-soft" type="button" onClick={onNextRound}>{nextLabel}</button>
              ) : (
                <Link className="text-link" href="/study?mode=review-all">{nextLabel}</Link>
              )}
            </p>
          )}
          <div className="finish-stats">
            <span><strong>{answers.length}</strong>完成练习</span>
            <span><strong>{correctCount}</strong>回答正确</span>
            <span><strong>{Math.round((correctCount / answers.length) * 100)}%</strong>本轮正确率</span>
          </div>
          {wrongAnswers.length > 0 && (
            <div className="session-mistakes">
              <span>待巩固</span>
              {wrongAnswers.map(({ word }) => (
                <Link href={`/study/${word.id}`} key={word.id}>{word.word}<ArrowRight size={12} /></Link>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <p className="spelling-guide">
              填空自测不改变答题成绩或复习时间。开启记录后，可按最近的拼写结果重练。
              <Link href="/stats#spelling">查看拼写分组 <ArrowRight size={14} /></Link>
            </p>
          )}
          <p>专项练习结束后，可勾选想再练的词，换成听音或看中文选英文。重练不计入正式成绩。</p>
          <div className="finish-actions">
            {items.length > 0 && (
              <button type="button" className="button button-primary" onClick={() => setRecalling(true)}>
                语境填空自测<ArrowRight size={15} />
              </button>
            )}
            {wrongAnswers.length > 0 && <Link href="/study?mode=mistakes" className="button button-soft">巩固错题</Link>}
            <Link href={wrongAnswers.length ? "/practice?scope=mistaken" : "/practice?scope=all"} className="button button-soft">
              {wrongAnswers.length ? "待巩固词专项" : "换个题型练习"}
            </Link>
            {wrongAnswers.length > 0 && <Link href="/mistakes" prefetch={false} className="button button-quiet">筛选错题</Link>}
            <Link href="/stats#review" prefetch={false} className="button button-quiet">查看到期明细</Link>
            <Link href="/collection" className="button button-quiet">筛选生词练习</Link>
            <Link href="/reports" className="button button-quiet">每日回顾</Link>
            <Link href="/stats" className="button button-soft">学习统计</Link>
            <Link href="/app" className="button button-quiet">回到首页</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="study-page">
      <div className="study-top">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />退出本轮</Link>
        <div className="session-label">
          <Sparkles size={14} />
          {initialWordId ? "单词练习" : modeLabels[mode]}
          <span>·</span>
          {mode === "mistakes" || mode === "review-all" ? "全部词书" : initialWordId ? word.unit || "总词库" : book?.name}
        </div>
        <details className="study-help">
          <summary aria-label="查看练习提示"><CircleHelp size={18} /></summary>
          <p>读句子上下文，再选择最合适的含义。快捷键：1–4 作答，5 不认识，E 太简单，R 朗读单词，Enter 下一题。点句中任意英文词可即时查词。</p>
        </details>
      </div>

      <div className="study-progress-row">
        <span>第 {index + 1} 题</span>
        <div className="study-progress-track">
          <span style={{ width: ((index + Number(resolved)) / queue.length) * 100 + "%" }} />
        </div>
        <span>{index + 1} / {queue.length}</span>
      </div>

      <section className="question-card" aria-label={`练习 ${word.word}`}>
        <div className="question-kicker"><span className="question-dot" />语境猜词</div>
        <div className="word-display">
          <span className="word-label">目标词</span>
          <h1>{word.word}</h1>
          <div className="word-meta">
            <span>{word.phonetic || "暂无音标"}</span>
            <span>{word.partOfSpeech || "核心义"}</span>
          </div>
          <div className="study-audio-bar">
            <button
              type="button"
              className="study-audio-btn"
              onClick={() => playStudyWord(word.word, accent)}
              aria-label={`朗读 ${word.word}`}
            >
              <Volume2 size={15} aria-hidden />朗读发音 (R)
            </button>
            <button
              type="button"
              className="study-accent-pill"
              onClick={toggleAccent}
              aria-label="切换英美发音"
            >
              {accent === "en-GB" ? "英式" : "美式"}
            </button>
            <label className="study-autospeak">
              <input type="checkbox" checked={autoSpeak} onChange={toggleAutoSpeak} />
              <span>自动发音</span>
            </label>
          </div>
        </div>

        <StudyWordTools word={word} book={source} progress={initialProgress} resolved={resolved} />

        <div className="sentence-box">
          <span className="sentence-label">读句子，找线索</span>
          <InteractiveSentence text={word.context} targetWord={word.word} showHint />
        </div>

        <h2 className="question-title">{word.prompt}</h2>
        <div className="answer-list">
          {choiceOrder(word.id).map((choiceIndex, position) => {
            const choice = word.choices[choiceIndex];
            let state = "";
            if (resolved && choiceIndex === word.answerIndex) state = " answer-correct";
            else if (resolved && choiceIndex === selected) state = " answer-wrong";
            return (
              <button
                className={"answer-option" + state}
                type="button"
                key={choice}
                onClick={() => choose(choiceIndex)}
                disabled={resolved}
              >
                <span className="answer-letter">{String.fromCharCode(65 + position)}</span>
                <span>{choice}</span>
                {resolved && choiceIndex === word.answerIndex && <Check size={17} className="answer-check" />}
              </button>
            );
          })}
        </div>

        {!resolved && (
          <div className="quick-rating-row">
            <button
              type="button"
              className="quick-rating-btn"
              onClick={() => choose((word.answerIndex + 1) % 4, "again")}
            >
              不认识（看解析 · 5）
            </button>
            <button
              type="button"
              className="quick-rating-btn"
              onClick={() => choose(word.answerIndex, "easy")}
            >
              太简单（拉长间隔 · E）
            </button>
          </div>
        )}

        {resolved && (
          <div className={correct ? "feedback-box feedback-good" : "feedback-box feedback-review"} role="status">
            <span className="feedback-icon">{correct ? <Check size={17} /> : <RotateCcw size={16} />}</span>
            <div>
              <strong>
                {ratingUsed === "easy"
                  ? "已标记为“太简单”，已为你大幅拉长复习间隔。"
                  : correct
                    ? "回答正确，抓住了语境线索。"
                    : "这道题先记入错题复习。"}
              </strong>
              <p>{word.explanation}</p>
              <p>
                {correct && dueAt
                  ? `${stability ? `记忆稳定度 ${stability} 天 · ` : ""}下次复习：${new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(dueAt))}`
                  : "已安排 10 分钟后再复习，也可以从错题本立即重练。"}
              </p>
            </div>
          </div>
        )}

        <div className="question-footer">
          <span>{resolved ? "本题已记录" : "选中最符合语境的一项"}</span>
          {resolved ? (
            <button className="button button-primary" type="button" onClick={next}>
              {index + 1 === queue.length ? "查看本轮结果" : "下一题"}
              <ArrowRight size={15} />
            </button>
          ) : (
            <span className="muted">1–4 作答 · 5 不认识 · E 太简单 · R 朗读</span>
          )}
        </div>
      </section>
      <p className="study-disclaimer">语境练习 · {signedIn ? "进度自动同步到账号" : "进度保存在当前浏览器"} · 每日目标按当天练过的不同单词计数</p>
    </div>
  );
}
