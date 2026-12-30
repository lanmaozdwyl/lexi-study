"use client";

import { useId, useRef, useState } from "react";
import { Check, Eye, Lightbulb, RotateCcw } from "lucide-react";
import { checkDictation, dictationHint } from "@/lib/word-audio-dictation";
import type { WordItem } from "@/lib/study-data";
import styles from "./dictation.module.css";

export function Dictation({ word, heard, onRetry }: { word: WordItem; heard: boolean; onRetry: () => void }) {
  const [input, setInput] = useState("");
  const [hint, setHint] = useState(false);
  const [answer, setAnswer] = useState<"correct" | "revealed">();
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const feedbackId = useId();

  return (
    <form className={`panel ${styles.form}`} aria-label="听写核对" onSubmit={event => {
      event.preventDefault();
      if (answer || !heard || !input.trim()) return;
      const result = checkDictation(input, word.word);
      if (result.correct) setAnswer("correct");
      else {
        setError(result.message);
        field.current?.focus();
        field.current?.select();
      }
    }}>
      <label>
        {heard ? "写下你听到的单词或短语" : "先听完单词，再输入拼写"}
        <input ref={field} lang="en" type="text" value={input} maxLength={160} autoComplete="off"
          spellCheck={false} autoCapitalize="none" autoCorrect="off" enterKeyHint="done"
          disabled={!heard || !!answer} placeholder="输入英文单词或短语" aria-label="听写拼写"
          aria-invalid={!!error} aria-describedby={feedbackId}
          onChange={event => { setInput(event.target.value); setError(""); }} />
      </label>
      <div id={feedbackId} role="status">
        {answer ? (
          <div className={styles.answer}>
            <span>{answer === "correct" ? "拼写正确" : "参考答案"}</span>
            <strong lang="en">{word.word}</strong>
            <span>{word.meaning}</span>
          </div>
        ) : (
          <>
            {hint && <p className={styles.hint}>{dictationHint(word.word)}</p>}
            {error && <p className={styles.error}>{error}</p>}
          </>
        )}
      </div>
      {answer ? (
        <button className="button button-primary" type="button" onClick={onRetry}>
          <RotateCcw size={16} aria-hidden />再听写一次
        </button>
      ) : (
        <>
          <button type="submit" className="button button-primary" disabled={!heard || !input.trim()}>
            <Check size={17} aria-hidden />核对拼写
          </button>
          <div className={styles.tools}>
            <button type="button" aria-pressed={hint} onClick={() => setHint(!hint)}>
              <Lightbulb size={16} aria-hidden />{hint ? "收起提示" : "给我提示"}
            </button>
            <button type="button" onClick={() => { setError(""); setAnswer("revealed"); }}>
              <Eye size={16} aria-hidden />看答案
            </button>
          </div>
        </>
      )}
      <p className={styles.note}>忽略大小写和多余空格。结果只在本轮显示，不计入学习统计或复习安排。</p>
    </form>
  );
}
