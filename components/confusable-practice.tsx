"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronRight, RefreshCw, Search, Shuffle, Square, Volume2, X } from "lucide-react";
import {
  contrastBatch, contrastGroups, contrastLabel, contrastMistakes, contrastPrompt, contrasts,
  filterContrasts, findContrast, PAIRS_PER_ROUND, personalContrast, switchContexts,
  type ContrastBatch, type GapCard,
} from "@/lib/confusables";
import { useStoredProgress } from "@/lib/study-progress";
import { useAccountSync } from "@/lib/account-sync";
import { selectVoice, speakLocal, type PlaybackState } from "@/lib/word-audio";
import { usePracticeOwner } from "./focus-practice/session";
import { SentencePractice } from "./sentence-practice";
import { SentenceDictation } from "./sentence-dictation";
import styles from "./confusable-practice.module.css";

export function ConfusablePractice() {
  const word = useSearchParams().get("word");
  const owner = usePracticeOwner();
  const sync = useAccountSync();
  if (sync.phase === "loading") return <p role="status">正在准备练习…</p>;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return <section className="empty-state"><h1>请确认学习账号</h1>
      <p>重新登录后可以继续练习自己的易混词。</p>
      <Link href="/account" className="button button-primary" prefetch={false}>前往账号与同步</Link>
    </section>;
  }
  return <Practice key={JSON.stringify([owner, word])} word={word} />;
}

function Practice({ word }: { word: string | null }) {
  const router = useRouter();
  const progress = useStoredProgress();
  const initial = word ? findContrast(word) : undefined;
  const [batch, setBatch] = useState<ContrastBatch | null>(() => initial ? contrastBatch([initial]) : null);
  const [group, setGroup] = useState("全部");
  const [query, setQuery] = useState("");
  const [personal, setPersonal] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const saved = contrasts.filter(pair => personalContrast(pair, progress));
  const inGroup = (personal ? saved : contrasts).filter(pair => group === "全部" || pair.group === group);
  const filtered = filterContrasts(inGroup, query);

  useLayoutEffect(() => {
    const reset = () => setBatch(null);
    window.addEventListener("pagehide", reset);
    return () => {
      window.removeEventListener("pagehide", reset);
      reset();
    };
  }, []);
  function leave() {
    if (word !== null) router.replace("/confusables");
    else {
      setBatch(null);
      requestAnimationFrame(() => {
        title.current?.focus({ preventScroll: true });
        title.current?.scrollIntoView({ block: "start" });
      });
    }
  }

  if (batch) return <Round initial={batch} leave={leave} />;

  function resetFilters() {
    setGroup("全部");
    setQuery("");
    setPersonal(false);
  }
  const count = Math.min(PAIRS_PER_ROUND, filtered.length) * 2;
  return <div className={styles.page}>
    {word !== null && !initial && <p role="status" className={styles.notice}>这个词还没有辨析题，可以从下面选一组。</p>}
    <section className={styles.hero}>
      <div>
        <span className={styles.kicker}>选词填空 · {contrasts.length} 组</span>
        <h1 ref={title} tabIndex={-1}>易混词辨析</h1>
        <p>读一句，选一词。答完看区别，换个语境再试。</p>
      </div>
      <div className={styles.quick}>
        <button type="button" className="button button-primary button-large" disabled={!count}
          onClick={() => setBatch(contrastBatch(filtered))}>
          <Shuffle size={17} aria-hidden />{count ? (filtered.length === 1 ? "练这一组" : "混合练习") + " · " + count + " 题" : "暂无匹配题目"}
        </button>
        <button type="button" className={styles.personal} aria-pressed={personal}
          onClick={() => { resetFilters(); setPersonal(!personal); }}>
          <Bookmark size={15} aria-hidden />我的词 · {saved.length} 组
        </button>
      </div>
    </section>
    {personal && <p role="status" className={styles.notice}>优先练你已收藏、答错或标为「模糊」「不认识」的词，组内两个词都会考到。</p>}
    <div className={styles.toolbar}>
      <div className={styles.tabs} role="group" aria-label="辨析分类">
        {["全部", ...contrastGroups].map(name => (
          <button key={name} type="button" aria-pressed={group === name} onClick={() => setGroup(name)}>{name}</button>
        ))}
      </div>
      <label className={styles.search}>
        <Search size={16} aria-hidden />
        <input type="search" aria-label="筛选易混词" placeholder="搜单词或中文" value={query}
          onChange={event => setQuery(event.target.value)} />
      </label>
    </div>
    <div className={styles.listHead}><h2>{personal ? "我的词" : group === "全部" ? "挑一组练习" : group}</h2>
      <span aria-live="polite">{filtered.length} 组 · 每组 2 题</span>
    </div>
    {!filtered.length ? <div className={styles.empty}>
      <p>{personal && !saved.length ? "还没有匹配的个人词条。在单词详情页收藏一个易混词，就能在这里练习。" : "没有符合这些条件的词组。"}</p>
      <button className="button button-soft" type="button" onClick={resetFilters}>查看全部词组</button>
    </div> : <div className={styles.grid}>
      {filtered.map(pair => <button className={styles.pair} type="button" key={pair.words[0].word}
        aria-label={"练习 " + contrastLabel(pair)} onClick={() => setBatch(contrastBatch([pair]))}>
        <span className={styles.pairBody}>
          <span>{pair.group}{saved.includes(pair) && <Bookmark size={13} aria-label="我的词" />}</span>
          <strong lang="en">{pair.words[0].word} <i>/</i> {pair.words[1].word}</strong>
        </span>
        <ChevronRight size={18} aria-hidden />
      </button>)}
    </div>}
    <p className={styles.note}>词舟原创例句 · 专项练习单独计分，保留你的每日计划和复习时间。</p>
  </div>;
}

function Round({ initial, leave }: { initial: ContrastBatch; leave: () => void }) {
  const [batch, setBatch] = useState(initial);
  const [choices, setChoices] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const { cards, remaining } = batch;
  const missed = contrastMistakes(cards, choices);
  const card = cards[index];
  const panel = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const chosen = choices[index];
  useLayoutEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  }, [index, batch]);
  useLayoutEffect(() => {
    if (chosen) next.current?.focus({ preventScroll: true });
  }, [chosen]);

  function restart(newBatch: ContrastBatch, review: boolean) {
    setChoices([]);
    setIndex(0);
    setReviewing(review);
    setBatch(newBatch);
  }
  function answer(word: string) {
    setChoices(previous => previous.length === index ? [...previous, word] : previous);
  }
  function keydown(event: KeyboardEvent<HTMLElement>) {
    if (!card || chosen || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (event.key === "1" || event.key === "2") {
      event.preventDefault();
      answer(card.options[Number(event.key) - 1].word);
    }
  }
  return <section ref={panel} className={styles.round} tabIndex={-1} onKeyDown={keydown}
    aria-label={card ? "语境选词" : "辨析结果"}>
    <div className={styles.bar}>
      <button type="button" onClick={leave}><ArrowLeft size={15} aria-hidden />返回词组</button>
      <span>{reviewing ? "换句练习" : "易混词辨析"} · {Math.min(index + 1, cards.length)} / {cards.length}</span>
    </div>
    <div className={styles.track}><span style={{width: choices.length / cards.length * 100 + "%"}} /></div>
    {card ? <div className={styles.question} key={index}>
      <div className={styles.overline}>
        <span className={styles.kicker}>{card.pair.group}</span>
        <span>选出符合语境的词</span>
      </div>
      <h1 lang="en" className={styles.stem} aria-live="polite">
        {card.answer.examples[card.variant].gap.split("___")[0]}
        <span className={styles.gap}>{chosen ? card.answer.word : <span aria-label="blank">___</span>}</span>
        {card.answer.examples[card.variant].gap.split("___")[1]}
      </h1>
      <div className={styles.options}>
        {card.options.map(({ word }, i) => {
          const right = chosen && word === card.answer.word;
          const wrong = chosen === word && !right;
          const Icon = right ? Check : X;
          return <button type="button" key={word} disabled={!!chosen} aria-label={word}
            aria-pressed={word === chosen} className={right ? styles.correct : wrong ? styles.wrong : ""}
            onClick={() => answer(word)}>
            <kbd>{i + 1}</kbd><span lang="en">{word}</span>
            {(right || wrong) && <Icon aria-hidden size={18} />}
          </button>;
        })}
      </div>
      {chosen ? <>
        <div className={styles.feedback} role="status">
          <div className={styles.status}>
            <b>{chosen === card.answer.word ? "答对了" : "选了 " + chosen + "，这里用 " + card.answer.word}</b>
            <Pronounce card={card} />
          </div>
          <p>{contrastPrompt(card).zh}</p>
          <dl>
            {card.pair.words.map(item => <div key={item.word}>
              <dt><Link prefetch={false} href={"/words/dict-" + item.word} lang="en">{item.word}</Link></dt>
              <dd>{item.cue}</dd>
            </div>)}
          </dl>
        </div>
        <button type="button" ref={next} className={"button button-primary button-large " + styles.next}
          onClick={() => setIndex(index + 1)}>
          {index + 1 === cards.length ? "查看结果" : "下一题"} <ArrowRight size={16} aria-hidden />
        </button>
      </> : <p className={styles.keys}>点击选项或按 1 / 2 作答，答完按回车继续。</p>}
    </div> : <div className={styles.result}>
      <span className={styles.kicker}>{reviewing ? "换句练习完成" : "本轮完成"}</span>
      <h1>答对 {choices.length - missed.length} / {cards.length} 题</h1>
      <p>{missed.length ? "看看哪些词容易混，再换个语境试试。" : "这组语境都选对了。还可以把句子拼回来。"}</p>
      <div className={styles.actions}>
        {missed.length > 0 &&
          <button type="button" className="button button-primary" onClick={() => restart({cards:switchContexts(missed),remaining},true)}>
            <RefreshCw size={15} aria-hidden />只练错题 · {missed.length} 题
          </button>}
        {remaining.length > 0 &&
          <button type="button" className={missed.length ? "button button-soft" : "button button-primary"}
            onClick={() => restart(contrastBatch(remaining),false)}>
            下一批 · {Math.min(PAIRS_PER_ROUND, remaining.length)} 组 <ArrowRight size={16} aria-hidden />
          </button>}
        <button type="button" className={missed.length || remaining.length ? "button button-soft" : "button button-primary"}
          onClick={() => restart({cards:switchContexts(cards),remaining},true)}>全部换句再练</button>
        <SentencePractice label="重组本轮原句" sources={cards.map(contrastPrompt)} />
        <SentenceDictation sources={() => cards.map(contrastPrompt)} />
      </div>
      <ul>{cards.map((item, i) => {
        const correct = item.answer.word === choices[i];
        return <li key={item.answer.word}>
          <div><strong>{item.answer.word}</strong><span>{correct ? "答对" : "误选 " + choices[i]}</span></div>
          <p lang="en">{contrastPrompt(item).en}</p>
          <p>{contrastPrompt(item).zh}</p>
        </li>;
      })}</ul>
      <p className={styles.note}>本轮单独计分，没有改变复习时间和新词额度。</p>
    </div>}
  </section>;
}

function Pronounce({ card }: { card: GapCard }) {
  const [audio, setAudio] = useState<PlaybackState>("stopped");
  const stop = useRef<(() => void) | null>(null);
  const busy = audio === "starting" || audio === "speaking";
  useEffect(() => () => { stop.current?.(); }, []);
  function play() {
    if (busy) { stop.current?.(); return; }
    try {
      const voice = selectVoice(window.speechSynthesis.getVoices(), "en-US");
      if (voice) stop.current = speakLocal(contrastPrompt(card).en, voice, 0.9, setAudio);
      else setAudio("error");
    } catch { setAudio("error"); }
  }
  return <>
    <button type="button" onClick={play}>
      {busy ? <Square size={14} aria-hidden /> : <Volume2 size={15} aria-hidden />}
      {busy ? "停止朗读" : "听原句"}
    </button>
    {audio === "error" && <span>设备暂无可用的本机英语语音。</span>}
  </>;
}
