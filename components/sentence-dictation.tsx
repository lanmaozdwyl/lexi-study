"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, Headphones, ListRestart, Square, Turtle, Volume2, X } from "lucide-react";
import {
  alignTranscript, dictationDeck, DICTATION_BATCH, dictationSummary, MAX_TRANSCRIPT,
  transcriptWords, type DictationAttempt, type DictationOutcome, type TranscriptEdit,
} from "@/lib/sentence-dictation";
import type { SentencePrompt } from "@/lib/sentence-practice";
import { selectVoice, speakLocal, type Accent, type PlaybackState } from "@/lib/word-audio";
import shared from "./sentence-practice.module.css";
import styles from "./sentence-dictation.module.css";

const outcomes = {
  independent: "独立听对", assisted: "提示后听对", missed: "需要重听", revealed: "看过原句",
};

type Props = {
  // Read the list only on open so a long playlist isn't rebuilt for every
  // timer tick. A running drill owns a snapshot independent of the cursor.
  sources: () => Iterable<SentencePrompt>;
  accent?: Accent;
  compact?: boolean;
  onStart?: () => void;
  onExit?: () => void;
};

export function SentenceDictation({ sources, accent = "en-US", compact, onStart, onExit }: Props) {
  const [cards, setCards] = useState<SentencePrompt[] | null>(null);

  function exit() {
    setCards(null);
    onExit?.();
  }
  function start() {
    onStart?.();
    setCards(dictationDeck(sources(), Infinity));
  }
  return <>
    <button type="button" className={compact ? shared.compact : "button button-soft " + shared.launch}
      aria-haspopup="dialog" data-word-tools="" onClick={start}>
      <Headphones size={16} aria-hidden />逐句听写
    </button>
    {cards && createPortal(<Drill cards={cards} accent={accent} exit={exit} />, document.body)}
  </>;
}

function Drill({ cards, accent, exit }: { cards: SentencePrompt[]; accent: Accent; exit: () => void }) {
  const title = useId();
  const modal = useRef<HTMLDialogElement>(null);
  const [start, setStart] = useState(0);
  const [deck, setDeck] = useState(() => cards.slice(0, DICTATION_BATCH));
  const [attempts, setAttempts] = useState<DictationAttempt[]>([]);
  const [round, setRound] = useState(0);
  const card = deck[attempts.length];
  const summary = dictationSummary(attempts);
  const next = cards.slice(start + DICTATION_BATCH, start + 2 * DICTATION_BATCH);
  function repeat(items: SentencePrompt[]) {
    setDeck(items);
    setAttempts([]);
    setRound(r => r + 1);
  }
  useLayoutEffect(() => {
    const dialog = modal.current!;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.documentElement.style.overflow = oldOverflow;
    };
  }, []);
  useLayoutEffect(() => {
    modal.current?.scrollTo(0, 0);
    modal.current?.querySelector<HTMLElement>("h2")?.focus({preventScroll:true});
  }, [round, attempts.length]);
  useEffect(() => {
    window.addEventListener("pagehide", exit);
    return () => window.removeEventListener("pagehide", exit);
  }, [exit]);

  return <dialog ref={modal} className={shared.dialog} aria-labelledby={title}
    onCancel={event => { event.preventDefault(); exit(); }}>
    <div className={shared.head}>
      <span><Headphones size={16} aria-hidden />逐句听写</span>
      {card && <span className={shared.progress}>{attempts.length + 1} / {deck.length}</span>}
      <button type="button" className={shared.icon} aria-label="退出听写" onClick={exit}><X size={20} /></button>
    </div>
    {!cards.length ? <div className={styles.body}>
      <h2 id={title} tabIndex={-1}>这一组暂时没有合适的短句</h2>
      <p>听写会选取 4 到 14 个词的英文例句。可以换一组词试试。</p>
      <button className="button button-soft" type="button" onClick={exit}>返回选词</button>
    </div> : card ? (
      <Turn key={round + "-" + attempts.length} title={title} card={card} accent={accent}
        last={attempts.length + 1 === deck.length} advance={result =>
          setAttempts(prev => prev.length === attempts.length ? [...prev, {card, result}] : prev)} />
    ) : <div className={styles.body}>
      <h2 id={title} tabIndex={-1}>独立听对 {summary.independent} / {attempts.length} 句</h2>
      <p>{summary.retry.length ? `提示后听对 ${summary.assisted} 句，建议再听 ${summary.retry.length} 句。` : "这一组全部独立听对了。"}</p>
      <div className={styles.actions}>
        {summary.retry.length > 0 && <button type="button" className="button button-primary" onClick={() => repeat(summary.retry)}>
          <ListRestart size={16} aria-hidden />只重听这 {summary.retry.length} 句
        </button>}
        {next.length > 0 && <button type="button" className="button button-soft"
          onClick={() => { setStart(start + DICTATION_BATCH); repeat(next); }}>
          接着听 {next.length} 句 <ArrowRight size={15} aria-hidden />
        </button>}
        <button type="button" className="button button-soft" onClick={() => repeat(cards.slice(start, start + DICTATION_BATCH))}>整组重听</button>
        <button type="button" className="button button-quiet" onClick={exit}>结束听写</button>
      </div>
      <ol className={styles.review}>
        {attempts.map(({card, result}) => <li key={card.en}>
          <strong>{outcomes[result]}</strong>
          <p lang="en">{card.en}</p>
          {card.zh && <small>{card.zh}</small>}
        </li>)}
      </ol>
    </div>}
    <p className={shared.note}>仅用本机英语语音。听写内容和本轮成绩不会写入账号或改变复习时间。</p>
  </dialog>;
}

function Turn({ title, card, accent, advance, last }: {
  title: string; card: SentencePrompt; accent: Accent; advance: (result: DictationOutcome) => void; last: boolean;
}) {
  const [audio, setAudio] = useState<PlaybackState>("stopped");
  const [heard, setHeard] = useState(false);
  const [typed, setTyped] = useState("");
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<DictationOutcome>();
  const input = useRef<HTMLTextAreaElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const busy = audio === "speaking" || audio === "starting";
  const checked = result && result !== "revealed" ? alignTranscript(card.en, typed) : null;
  const enabled = heard && !!typed.trim() && typed.length <= MAX_TRANSCRIPT;

  useEffect(() => () => { stop.current?.(); }, []);
  useLayoutEffect(() => {
    if (!result) return;
    next.current?.focus({ preventScroll: true });
    feedback.current?.scrollIntoView({ block:"nearest" });
  }, [result]);

  function play(rate: number) {
    stop.current?.();
    try {
      const voice = selectVoice(window.speechSynthesis.getVoices(), accent);
      if (!voice) { setAudio("error"); return; }
      stop.current = speakLocal(card.en, voice, rate, state => {
        if (state === "speaking" || state === "ended") setHeard(true);
        setAudio(state);
      });
      if (!result) input.current?.focus({ preventScroll: true });
    } catch { setAudio("error"); }
  }
  function grade() {
    if (result || !enabled) return;
    stop.current?.();
    const correct = alignTranscript(card.en, typed).correct;
    setResult(correct ? (hint ? "assisted" : "independent") : "missed");
  }
  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.repeat || event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) play(1);
    else grade();
  }

  return <div className={styles.body}>
    <h2 id={title} tabIndex={-1}>{result ? outcomes[result] : "听一句，写下你听到的英文"}</h2>
    <div className={styles.controls}>
      <button type="button" className="button button-primary" onClick={() => play(1)}>
        <Volume2 size={17} aria-hidden />原速播放
      </button>
      <button type="button" className="button button-soft" onClick={() => play(.72)}>
        <Turtle size={18} aria-hidden />慢速播放
      </button>
      <button type="button" disabled={!busy} onClick={() => stop.current?.()} className="button button-quiet">
        <Square size={14} aria-hidden />停止
      </button>
    </div>
    {audio === "error" && <p className={styles.notice} role="status">
      暂时无法播放本机英语语音。请安装或启用系统英语语音后重试，也可以先看原句。
    </p>}
    {result ? <>
      <div className={styles.feedback} role="status" ref={feedback}>
        {checked && !checked.correct && <>
          <strong>对照你的听写 · {checked.errors} 处不同</strong>
          <div className={styles.diff}>{checked.edits.map((edit, i) => <Edit key={i} edit={edit} />)}</div>
        </>}
        <div className={styles.original}>
          <strong>参考原句</strong>
          <p lang="en">{card.en}</p>
          {card.zh && <p>{card.zh}</p>}
          {card.id && <a target="_blank" rel="noreferrer" href={"https://tatoeba.org/en/sentences/show/" + card.id}>Tatoeba #{card.id} ↗</a>}
        </div>
      </div>
      <button type="button" ref={next} className={"button button-primary " + styles.next} onClick={() => advance(result)}>
        {last ? "查看听写结果" : "继续下一句"} <ArrowRight size={16} aria-hidden />
      </button>
    </> : <>
      <textarea ref={input} rows={3} lang="en" aria-label="输入听到的英文" maxLength={MAX_TRANSCRIPT}
        placeholder="在这里写下整句话" spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off"
        value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={keys} />
      <p>忽略大小写和句末标点，保留缩写中的撇号。<span className={styles.shortcuts}>回车核对，Ctrl / ⌘ 加回车重听。</span></p>
      {hint && <p role="status" className={styles.notice}>
        共 {transcriptWords(card.en).length} 个词，首词是 <b lang="en">{transcriptWords(card.en)[0]}</b>。{card.zh}
      </p>}
      <div className={styles.actions}>
        <button type="button" className="button button-soft" onClick={() => setHint(true)} disabled={hint}>给我提示</button>
        <button type="button" className="button button-quiet" onClick={() => { stop.current?.(); setResult("revealed"); }}>查看原句</button>
        <button type="button" className="button button-primary" disabled={!enabled} onClick={grade}>
          <Check size={16} aria-hidden />核对听写
        </button>
      </div>
    </>}
  </div>;
}

function Edit({ edit }: { edit: TranscriptEdit }) {
  if (edit.kind === "match") return <span lang="en">{edit.expected}</span>;
  return <span className={styles.error}>
    <small>{edit.kind === "extra" ? "多写" : edit.kind === "missing" ? "漏写" : "写错"}</small>
    {"typed" in edit && <del lang="en">{edit.typed}</del>}
    {"expected" in edit && <b lang="en">{edit.expected}</b>}
  </span>;
}
