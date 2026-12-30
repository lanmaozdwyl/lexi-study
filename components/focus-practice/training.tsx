import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Eye, RotateCcw, X } from "lucide-react";
import { currentAccount } from "@/lib/account-sync";
import { readProgress } from "@/lib/study-progress";
import type { StudyProgress } from "@/lib/study-engine";
import {
  advanceQuestion, answerQuestion, recapCards, retryRound, retrySelected, switchToText,
  type PracticeMode, type PracticeRound,
} from "@/lib/focus-practice";
import { PronunciationControls, useVoiceSettings } from "../word-audio/pronunciation-controls";
import { FavoriteButton, FamiliarityPicker } from "../word-collection/controls";
import styles from "./practice.module.css";

type ReviewProps = { bookId: string; ownerId: string | null; progress: StudyProgress };
type Props = ReviewProps & { initial: PracticeRound; onExit: () => void };
const outcomes = { right: "答对了", wrong: "答错了", revealed: "已揭晓" };
const filters = { all: "全部", wrong: "答错", revealed: "已揭晓", right: "答对" };
const sections = { wrong: "本轮错词", revealed: "已揭晓的词", right: "已答对的词" };
type Outcome = keyof typeof outcomes;

function optionText(question: PracticeRound["questions"][number], index: number) {
  const item = question.options[index];
  return question.mode === "text" ? item.word : item.meaning;
}

export function Training({ initial, onExit, ...review }: Props) {
  const [round, setRound] = useState(initial);
  const [leaving, setLeaving] = useState(false);
  const settings = useVoiceSettings();
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLHeadingElement>(null);
  const { answers, questions, index, retry } = round;
  const question = questions[index];
  const answer = answers[index];
  const listening = question?.mode === "listen";
  const total = questions.length;

  useLayoutEffect(() => {
    const target = feedback.current ?? heading.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: feedback.current ? "nearest" : "start" });
  }, [index, retry, leaving, answer, listening]);

  useEffect(() => {
    if (!question || leaving) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      if (answer && event.key === "Enter") {
        if (target instanceof Element && target.closest("button, a")) return;
        event.preventDefault();
        setRound(current => advanceQuestion(current, index));
      } else if (!answer && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        setRound(current => answerQuestion(current, index, Number(event.key) - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, question, answer, leaving]);

  if (!question) return <Results round={round} onExit={onExit} {...review}
    onRetry={setRound} />;

  if (leaving) return <section className={styles.sheet}>
    <h1 tabIndex={-1} ref={heading}>结束本轮练习？</h1>
    <p className={styles.note}>已完成 {answers.length} / {total} 题。退出后将清除本轮结果，保留你主动修改的收藏和自评。</p>
    <div className={styles.buttons}>
      <button className="button button-primary" onClick={() => setLeaving(false)}>继续练习</button>
      <button className="button button-quiet" onClick={onExit}>确认退出</button>
    </div>
  </section>;

  return <div className={styles.exercise} onClickCapture={event => {
    // A double-click on retry can land its second click on the new question.
    if (retry && index === 0 && !answer && event.detail > 1) {
      event.preventDefault();
      event.stopPropagation();
    }
  }}>
    <div className={styles.row}>
      <h1 tabIndex={-1} ref={heading}>
        {retry ? "重练 " + retry : "专项练习"}<span>第 {index + 1} / {total} 题</span>
      </h1>
      <button className={styles.exit} onClick={() => setLeaving(true)}><X size={16} aria-hidden />退出本轮</button>
    </div>
    <progress value={answers.length} max={total} aria-label="已完成题数" />
    <section className={styles.sheet} aria-label="练习题">
      <div className={styles.prompt}>
        <h2>{listening ? "听发音选释义" : "看中文选英文"}</h2>
        {!listening && <p>{question.word.meaning}</p>}
      </div>
      {listening && !answer && <div className={styles.listening}>
        <PronunciationControls key={index} word={question.word.word} settings={settings} />
        <button className={styles.fallback} onClick={() => setRound(switchToText(round))}>
          改用文字练习（本题及后续）
        </button>
      </div>}
      {question.options.length < 4 && <p className={styles.hint}>为避免歧义，本题仅提供 {question.options.length} 个选项。</p>}
      <div role="group" aria-label="答案选项" className={styles.options}>
        {question.options.map((item, i) => {
          const correct = !!answer && item.id === question.word.id;
          const wrong = answer?.choice === i && !correct;
          return <button key={i} disabled={!!answer} data-result={correct ? "right" : wrong ? "wrong" : undefined}
            onClick={() => setRound(current => answerQuestion(current, index, i))}>
            <span>{i + 1}</span>
            <b lang={listening ? "zh-CN" : "en"}>{optionText(question, i)}</b>
            {correct && <Check size={19} aria-label="正确答案" />}
            {wrong && <X size={19} aria-label="你的错选" />}
          </button>;
        })}
      </div>
      {answer ? <div className={styles.feedback}>
        <h2 tabIndex={-1} ref={feedback} data-result={answer.outcome}>{outcomes[answer.outcome]}</h2>
        <p><strong lang="en">{question.word.word}</strong> {question.word.meaning}</p>
        <p lang="en">{question.word.context}</p>
        <button className="button button-primary" onClick={() => setRound(current => advanceQuestion(current, index))}>
          {index + 1 === total ? "查看结果" : "下一题"}<ArrowRight size={17} aria-hidden />
        </button>
      </div> : <div className={styles.row}>
        <span className={styles.keys}>数字键 1–{question.options.length} 作答 · Enter 继续</span>
        <button className={styles.exit} onClick={() => setRound(current => answerQuestion(current, index, null))}>
          <Eye size={16} aria-hidden />揭晓答案
        </button>
      </div>}
    </section>
    <p className={styles.note}>仅记录本轮结果。直接揭晓的词可单独重练。</p>
  </div>;
}

function Results({ round, progress, bookId, ownerId, onExit, onRetry }: ReviewProps & {
  round: PracticeRound;
  onExit: () => void;
  onRetry: (next: PracticeRound) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);
  const prefix = useId();
  const [selected, setSelected] = useState(() => new Set<string>());
  const [filter, setFilter] = useState<keyof typeof filters>("all");
  const [mode, setMode] = useState<PracticeMode>("text");
  const available = recapCards(round, selected, progress, bookId).length;
  const groups: Record<Outcome, number[]> = { right: [], wrong: [], revealed: [] };
  round.answers.forEach(({ outcome }, i) => groups[outcome].push(i));

  function select(id: string, checked: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function practiceSelected() {
    // Another tab can alter the catalog before the next storage event.
    if ((currentAccount()?.id ?? null) !== ownerId) return onExit();
    const next = retrySelected(round, selected, readProgress(), bookId, mode);
    if (next) onRetry(next);
  }

  return <div className={styles.exercise}>
    <section className={styles.sheet}>
      <h1 tabIndex={-1} ref={heading}>{round.retry ? "第 " + round.retry + " 次重练结果" : "本轮结果"}</h1>
      <div className={styles.totals} role="group" aria-label="按本轮结果筛选词条">
        {(Object.keys(filters) as (keyof typeof filters)[]).map(key =>
          <button key={key} data-result={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {filters[key]} <strong>{key === "all" ? round.answers.length : groups[key].length}</strong>
          </button>
        )}
      </div>
      <div className={styles.buttons}>
        {!!groups.wrong.length && <button className="button button-primary" onClick={() => onRetry(retryRound(round, "wrong"))}>
          <RotateCcw size={16} aria-hidden />重练错词
        </button>}
        {!!groups.revealed.length && <button className="button button-soft" onClick={() => onRetry(retryRound(round, "revealed"))}>重练揭晓词</button>}
        <button className="button button-soft" onClick={() => onRetry(retryRound(round, "all"))}>整轮重练</button>
        <button className="button button-quiet" onClick={onExit}>重新选词</button>
      </div>
      <p className={styles.hint}>重练或离开将清除本轮结果。收藏与自评会单独保存。</p>
    </section>
    <section className={styles.recap} aria-label="自选重练">
      <div className={styles.row}>
        <div className={styles.selection}>
          <h2>自选重练</h2>
          <span aria-live="polite">已选 <strong>{selected.size}</strong> 词</span>
        </div>
        <button className={styles.exit} disabled={!selected.size} onClick={() => setSelected(new Set())}>全部清空</button>
        <select aria-label="重练题型" value={mode} onChange={event => setMode(event.target.value as PracticeMode)}>
          <option value="text">看中文选英文</option>
          <option value="listen">听发音选释义</option>
          <option value="mixed">混合练习</option>
        </select>
        <button className="button button-primary" disabled={!available} onClick={practiceSelected}>
          重练所选{available > 0 && ` · ${available} 题`}
        </button>
      </div>
      <p role="status" className={styles.hint}>
        {!selected.size ? "请先勾选词条。点上方数字可筛选结果。" : available < selected.size
          ? `可练 ${available} 题。部分词条已不可用，或缺少合适的提示和选项。` : "切换筛选会保留已选词条。"}
        {mode === "mixed" && "混合题从文字开始，交替出题。"}
      </p>
    </section>
    {filter !== "all" && !groups[filter].length &&
      <p className={styles.note}>本轮没有{filters[filter]}的词条。<button className={styles.exit} onClick={() => setFilter("all")}>查看全部</button></p>}
    {(Object.keys(sections) as Outcome[]).map(status => (filter === "all" || filter === status) && groups[status].length > 0 && (
      <section className={styles.group} key={status}>
        <h2>{sections[status]} · {groups[status].length}</h2>
        {groups[status].map(i => {
          const q = round.questions[i];
          const { word } = q;
          const { choice } = round.answers[i];
          const control = { word, ownerId, entry: progress.wordCollection?.[word.id] };
          const checked = selected.has(word.id);
          return <article key={word.id} className={styles.review} data-selected={checked}>
            <div className={styles.row}>
              <div className={styles.pick}>
                <label>
                  <input id={prefix + i} type="checkbox" checked={checked}
                    aria-label={`选择第 ${i + 1} 题 ${word.word}，${word.meaning}`}
                    onChange={event => select(word.id, event.target.checked)} />
                </label>
                <h3 lang="en"><label htmlFor={prefix + i}>{word.word}</label></h3>
              </div>
              <FavoriteButton {...control} />
            </div>
            <p>{word.meaning}</p>
            {status === "wrong" && choice !== null && <p className={styles.wrong}>你选了「{optionText(q, choice)}」</p>}
            <p className={styles.context} lang="en">{word.context}</p>
            <div className={styles.row}>
              <FamiliarityPicker {...control} />
              <Link href={"/words/" + word.id + (bookId ? "?from=" + bookId : "")} prefetch={false}>
                单词详情<ArrowUpRight size={16} aria-hidden />
              </Link>
            </div>
          </article>;
        })}
      </section>
    ))}
  </div>;
}
