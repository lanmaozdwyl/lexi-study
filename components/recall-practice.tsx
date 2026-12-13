"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, PenLine } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import { matchesSpelling, recallSentence } from "@/lib/recall";
import styles from "./recall-practice.module.css";

type Props = { words: WordItem[]; onExit: () => void };

export function RecallPractice({ words, onExit }: Props) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [result, setResult] = useState<"correct" | "retry" | "shown" | null>(null);
  const [missed, setMissed] = useState<WordItem[]>([]);
  const [retry, setRetry] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const queue = retry ? missed : words;
  const word = queue[index];
  const resolved = result === "correct" || result === "shown";

  function reset(next: number) {
    setIndex(next);
    setValue("");
    setResult(null);
    input.current?.focus();
  }

  function check(showAnswer = false) {
    if (resolved || (!showAnswer && !value.trim())) return;
    const correct = !showAnswer && matchesSpelling(value, word.word);
    if (!retry && !correct && !missed.includes(word)) setMissed([...missed, word]);
    setResult(showAnswer ? "shown" : correct ? "correct" : "retry");
    if (!showAnswer && !correct) {
      input.current?.focus();
      input.current?.select();
    }
  }

  return (
    <section className={styles.wrap} aria-label="语境填空自测">
      <button type="button" className="back-link" onClick={onExit}><ArrowLeft size={15} />返回本轮结果</button>
      <div className={styles.card}>
        <div className={styles.heading}>
          <span><PenLine size={16} />{retry ? "再拼一次" : "语境填空"}</span>
          {word && <span>{index + 1} / {queue.length}</span>}
        </div>
        {word ? <>
          <h1>把刚学的词填回原句</h1>
          <blockquote lang="en">{recallSentence(word)}</blockquote>
          <p>词义提示　{word.meaning}</p>
          <form onSubmit={event => {
            event.preventDefault();
            if (resolved) reset(index + 1);
            else check();
          }}>
            <input ref={input} type="text" value={value} readOnly={resolved} aria-label="填写目标词"
              placeholder="输入英文单词或短语" maxLength={120} spellCheck={false} autoComplete="off"
              autoCapitalize="none" autoCorrect="off" onChange={event => { setValue(event.target.value); setResult(null); }} />
            <div className={styles.feedback} role="status">
              {result === "retry" && <p>和原词还有差别，再试一次。首字母是 {word.word[0]}。</p>}
              {resolved && <p>{result === "correct" ? "拼写正确" : "原词是"} <strong>{word.word}</strong></p>}
            </div>
            <div className={styles.actions}>
              <button type="submit" className="button button-primary" disabled={!resolved && !value.trim()}>
                {resolved ? <>{index + 1 === queue.length ? "查看自测结果" : "下一个词"}<ArrowRight size={15} /></> : <>检查拼写<Check size={15} /></>}
              </button>
              {!resolved && <button type="button" className="button button-quiet" onClick={() => check(true)}>显示答案</button>}
            </div>
          </form>
        </> : <>
          <h1>{retry ? "已重练 " + missed.length + " 个词" : "首次拼对 " + (words.length - missed.length) + " / " + words.length + " 个词"}</h1>
          {!!missed.length && !retry && <p>可以再练一次这些词　{missed.map(item => item.word).join("、")}</p>}
          <div className={styles.actions}>
            {!!missed.length && !retry && <button type="button" className="button button-primary" onClick={() => {
              setRetry(true);
              reset(0);
            }}>重练未拼对的词<ArrowRight size={15} /></button>}
            <button type="button" className="button button-soft" onClick={onExit}>结束自测</button>
          </div>
        </>}
        <small>按原词拼写核对，忽略大小写。自测只在本轮显示，学习统计、错题和复习时间保持不变。</small>
      </div>
    </section>
  );
}
