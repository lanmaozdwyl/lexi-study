"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, Lightbulb, ListRestart, Puzzle, RotateCcw, Undo2, Volume2, X } from "lucide-react";
import {
  correctPrefix, sentenceCards, sentenceReview, shuffledTiles, TILE_KEYS, withNextHint,
  type SentenceAnswer, type SentenceCard, type SentenceOutcome, type SentencePrompt,
} from "@/lib/sentence-practice";
import { selectVoice, speakLocal, type Accent, type PlaybackState } from "@/lib/word-audio";
import styles from "./sentence-practice.module.css";

type LauncherProps = {
  sources: Iterable<SentencePrompt>;
  label?: string;
  accent?: Accent;
  compact?: boolean;
  onStart?: () => void;
};

// The deck is a session snapshot. No formal answers, account writes or AI calls.
export function SentencePractice({ sources, ...props }: LauncherProps) {
  const cards = sentenceCards(sources);
  if (!cards.length) return null;
  return <Launcher key={JSON.stringify(cards.map(c => [c.target,c.en]))} cards={cards} {...props} />;
}

function Launcher({cards, label = "原句重组", accent = "en-US", compact, onStart}:
  Omit<LauncherProps, "sources"> & { cards: SentenceCard[] }) {
  const [active, setActive] = useState<SentenceCard[] | null>(null);
  return <>
    <button type="button" aria-haspopup="dialog" data-word-tools=""
      className={compact ? styles.compact : "button button-soft " + styles.launch}
      onClick={() => { onStart?.(); setActive(cards); }}>
      <Puzzle size={15} aria-hidden />{label}
      {cards.length > 1 && <span className={styles.count}>{cards.length} 句</span>}
    </button>
    {active && createPortal(<PracticeDialog initial={active} accent={accent} exit={() => setActive(null)} />, document.body)}
  </>;
}

function PracticeDialog({ initial, accent, exit }: { initial: SentenceCard[]; accent: Accent; exit: () => void }) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [deck, setDeck] = useState(initial);
  const [round, setRound] = useState(0);
  const [answers, setAnswers] = useState<SentenceAnswer[]>([]);
  const card = deck[answers.length];
  const summary = sentenceReview(answers);
  useLayoutEffect(() => {
    const modal = dialog.current!;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    modal.showModal();
    return () => {
      modal.close();
      document.documentElement.style.overflow = oldOverflow;
    };
  }, []);
  useLayoutEffect(() => {
    dialog.current?.scrollTo(0, 0);
    dialog.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [answers.length, round]);
  useEffect(() => {
    window.addEventListener("pagehide", exit);
    return () => window.removeEventListener("pagehide", exit);
  }, [exit]);
  function repeat(cards: SentenceCard[]) {
    setDeck(cards);
    setAnswers([]);
    setRound(r => r + 1);
  }
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={title}
    onCancel={e => { e.preventDefault(); exit(); }}>
    <div className={styles.head}>
      <span><Puzzle size={17} aria-hidden />原句重组</span>
      {card && <span className={styles.progress}>{answers.length + 1} / {deck.length}</span>}
      <button type="button" className={styles.icon} aria-label="退出拼句" onClick={exit}><X size={20} /></button>
    </div>
    {card ? (
      <SentenceTurn key={round + "-" + answers.length} card={card} round={round} accent={accent}
        titleId={title} last={answers.length === deck.length - 1}
        onAdvance={outcome => setAnswers(prev => [...prev, { card, outcome }])} />
    ) : (
      <div className={styles.summary}>
        <h2 tabIndex={-1} id={title}>{summary.missed.length ? "再练一遍刚才卡住的地方" : "全部独立还原了"}</h2>
        <p>独立还原 {summary.independent} 句 · 提示或纠正后完成 {summary.assisted} 句 · 查看原句 {summary.revealed} 句</p>
        <ol className={styles.results}>{answers.map(({card: item, outcome}) =>
          <li key={item.en}>
            <span lang="en">{item.en}</span>
            <small>{outcome === "independent" ? "独立完成" : outcome === "revealed" ? "看过原句" : "再巩固"}</small>
          </li>)}</ol>
        <div className={styles.actions}>
          {summary.missed.length > 0 && <button className="button button-primary" type="button"
            onClick={() => repeat(summary.missed)}><ListRestart size={16} />只练这 {summary.missed.length} 句</button>}
          <button type="button" className="button button-soft" onClick={() => repeat(initial)}>全部重练</button>
          <button type="button" className="button button-quiet" onClick={exit}>回到原页</button>
        </div>
      </div>
    )}
    <p className={styles.note}>按例句原文核对语序。练习结果只在本轮显示，不改变学习进度和复习时间。</p>
  </dialog>;
}

type TurnProps = {
  card: SentenceCard;
  round: number;
  accent: Accent;
  titleId: string;
  last: boolean;
  onAdvance: (outcome: SentenceOutcome) => void;
};

function SentenceTurn({ card, round, accent, titleId, last, onAdvance }: TurnProps) {
  const { tokens } = card;
  const [order] = useState(() => shuffledTiles(card, round));
  const [chosen, setChosen] = useState<number[]>([]);
  const [helped, setHelped] = useState(false);
  const [outcome, setOutcome] = useState<SentenceOutcome | null>(null);
  const [wrong, setWrong] = useState(false);
  const [audio, setAudio] = useState<PlaybackState>("stopped");
  const stop = useRef<(() => void) | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const speaking = audio === "starting" || audio === "speaking";
  const full = chosen.length === tokens.length;
  const prefix = correctPrefix(tokens, chosen);
  const solved = prefix === tokens.length;

  useEffect(() => () => { stop.current?.(); }, []);
  function listen() {
    if (speaking) { stop.current?.(); return; }
    try {
      const voice = selectVoice(window.speechSynthesis.getVoices(), accent);
      if (voice) stop.current = speakLocal(card.en, voice, 0.9, setAudio);
      else setAudio("error");
    } catch {
      setAudio("error");
    }
  }
  function edit(ids: number[]) {
    if (outcome) return;
    setWrong(false);
    setChosen(ids);
    container.current?.focus({preventScroll:true});
  }
  function add(id: number) {
    if (!chosen.includes(id)) edit([...chosen, id]);
  }
  function hint() {
    if (solved) return;
    setHelped(true);
    edit(withNextHint(tokens, chosen));
  }
  function check() {
    if (outcome) { onAdvance(outcome); return; }
    if (!full) return;
    if (solved) setOutcome(helped ? "assisted" : "independent");
    else { setWrong(true); setHelped(true); }
    container.current?.focus({preventScroll:true});
  }
  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.key === "Enter" && !(e.target as Element).closest("button, a")) {
      e.preventDefault();
      check();
      return;
    }
    if (outcome) return;
    const position = TILE_KEYS.indexOf(e.key.toUpperCase());
    if (e.key.length === 1 && position >= 0 && position < order.length) {
      e.preventDefault();
      add(order[position]);
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      edit(chosen.slice(0, -1));
    }
  }

  return <div className={styles.turn} tabIndex={-1} ref={container} onKeyDown={keydown}>
    <div className={styles.prompt}>
      <h2 tabIndex={-1} id={titleId}>把词块排成原句</h2>
      <button type="button" className={styles.listen} onClick={listen} aria-pressed={speaking}>
        <Volume2 size={17} aria-hidden />{speaking ? "停止" : "听原句"}
      </button>
      <p>{card.zh || <><strong lang="en">{card.target}</strong> · {card.meaning}</>}</p>
    </div>
    {audio === "error" && <p className={styles.message} role="status">设备暂无可用的本机英语语音，可以用词块和提示完成。</p>}
    {outcome ? (
      <div className={styles.solved} role="status">
        <strong>{outcome === "revealed" ? "参考原句" : outcome === "independent" ? "语序正确，独立完成" : "语序正确，已还原原句"}</strong>
        <p lang="en">{card.en}</p>
        {card.id && <a href={"https://tatoeba.org/en/sentences/show/" + card.id}
          target="_blank" rel="noreferrer">Tatoeba #{card.id} ↗</a>}
      </div>
    ) : <>
      <div className={styles.tools}>
        <span aria-live="polite">已放入 {chosen.length} / {tokens.length}</span>
        <button type="button" disabled={!chosen.length} onClick={() => edit(chosen.slice(0, -1))}><Undo2 size={15} />撤回</button>
        <button type="button" disabled={!chosen.length} onClick={() => edit([])}><RotateCcw size={14} />清空</button>
      </div>
      <div className={styles.answer} role="group" aria-label="已排词块" lang="en">
        {chosen.map((id, i) => <button key={id} className={styles.chip} data-miss={wrong && i === prefix}
          type="button" aria-label={"移回 " + tokens[id]} onClick={() => edit(chosen.filter(x => x !== id))}>{tokens[id]}</button>)}
        {!chosen.length && <span lang="zh-CN">点下方词块组句，再点一次可移回。</span>}
      </div>
      {wrong && <div className={styles.warning} role="status">
        <span>第 {prefix + 1} 个词和原句不同。{prefix ? "开头的 " + prefix + " 个词已经对了。" : "试着换个开头。"}</span>
        <button type="button" onClick={() => edit(chosen.slice(0, prefix))}>从这里重排</button>
      </div>}
      {!full && <div className={styles.bank} role="group" aria-label="待选词块" lang="en">
        {order.map((id, i) => <button key={id} className={styles.chip} type="button" disabled={chosen.includes(id)}
          aria-label={tokens[id]} aria-keyshortcuts={TILE_KEYS[i]} onClick={() => add(id)}>
          <kbd aria-hidden>{TILE_KEYS[i]}</kbd>{tokens[id]}
        </button>)}
      </div>}
    </>}
    <div className={styles.actions}>
      {!outcome && <>
        <button className={styles.hint} type="button" disabled={solved} onClick={hint}><Lightbulb size={16}/>提示下一词</button>
        <button className={styles.reveal} type="button" onClick={() => {
          setOutcome("revealed");
          container.current?.focus({preventScroll:true});
        }}>查看原句</button>
      </>}
      <button className="button button-primary" type="button" onClick={check} disabled={!full && !outcome}>
        {outcome ? <>{last ? "查看拼句结果" : "下一句"}<ArrowRight size={16}/></> : <><Check size={16}/>检查语序</>}
      </button>
    </div>
  </div>;
}
