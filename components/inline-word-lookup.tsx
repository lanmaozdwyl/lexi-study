"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Volume2, X } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { browserDictionaryLoader, lookupExactToken, type DictionaryHit } from "@/lib/dictionary-search";
import { loadDictEntry } from "@/lib/official-books-client";
import { useStoredProgress } from "@/lib/study-progress";
import { localEnglish, selectVoice, speakLocal } from "@/lib/word-audio";
import { FavoriteButton } from "./word-collection/controls";
import styles from "./inline-word-lookup.module.css";

function speakToken(word: string) {
  try {
    const engine = window.speechSynthesis;
    if (typeof window.SpeechSynthesisUtterance !== "function" || typeof engine?.speak !== "function") return;
    const voice = selectVoice(localEnglish(engine.getVoices()), "en-US");
    if (voice) {
      speakLocal(word, voice, 1, () => {});
    } else {
      engine.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = "en-US";
      engine.speak(u);
    }
  } catch {
    // Graceful no-op when synthesis is blocked
  }
}

type LookupState =
  | { status: "idle" }
  | { status: "loading"; token: string }
  | { status: "found"; token: string; hit: DictionaryHit }
  | { status: "missing" | "failed"; token: string };

export function InteractiveSentence({
  text,
  targetWord,
  showHint = false,
  className,
}: {
  text: string;
  targetWord?: string;
  showHint?: boolean;
  className?: string;
}) {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const [storedLookup, setStoredLookup] = useState<{ text: string; state: LookupState }>({
    text: "",
    state: { status: "idle" },
  });
  const seqRef = useRef(0);
  const lookup: LookupState = storedLookup.text === text ? storedLookup.state : { status: "idle" };

  useEffect(() => {
    if (lookup.status === "idle") return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || document.querySelector("dialog[open]")) return;
      // Consume Escape before the study-room shortcuts at window level.
      e.preventDefault();
      seqRef.current++;
      setStoredLookup({ text, state: { status: "idle" } });
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lookup.status, text]);

  async function inspect(token: string) {
    const clean = token.toLowerCase();
    if (lookup.status === "found" && lookup.token.toLowerCase() === clean) {
      setStoredLookup({ text, state: { status: "idle" } });
      return;
    }
    const seq = ++seqRef.current;
    setStoredLookup({ text, state: { status: "loading", token } });
    try {
      const hit = await lookupExactToken(token, browserDictionaryLoader);
      if (seqRef.current !== seq) return;
      if (hit) {
        void loadDictEntry(hit.id).catch(() => undefined);
        setStoredLookup({ text, state: { status: "found", token, hit } });
      } else {
        setStoredLookup({ text, state: { status: "missing", token } });
      }
    } catch {
      if (seqRef.current === seq) setStoredLookup({ text, state: { status: "failed", token } });
    }
  }

  const targetLower = targetWord?.trim().toLowerCase();
  // Match an entire phrase before individual clickable words. Only allow
  // literal English tokens here, including for user-imported headwords.
  const tokens = /([A-Za-z]+(?:[-'][A-Za-z]+)*)/g;
  const phrase = targetLower?.includes(" ") && /^[a-z]+(?:[ '-][a-z]+)*$/.test(targetLower);
  const parts = phrase
    ? text.split(new RegExp(`(\\b${targetLower}\\b|[a-z]+(?:[-'][a-z]+)*)`, "gi"))
    : text.split(tokens);
  const selectedToken = lookup.status !== "idle" ? lookup.token.toLowerCase() : "";

  return (
    <div className={styles.sentenceWrap}>
      <p lang="en" className={`${styles.sentenceText} ${className ?? ""}`}>
        {parts.map((part, idx) => {
          if (idx % 2 === 0) return part;
          if (targetLower && part.toLowerCase() === targetLower) {
            return <mark key={idx}>{part}</mark>;
          }
          const active = selectedToken === part.toLowerCase();
          return (
            <button
              key={idx}
              type="button"
              className={`${styles.token} ${active ? styles.tokenSelected : ""}`}
              onClick={() => void inspect(part)}
            >
              {part}
            </button>
          );
        })}
      </p>
      {showHint && lookup.status === "idle" && (
        <span className={styles.hint}>点击句中任意英文单词可即时查释义与发音</span>
      )}
      {lookup.status === "loading" && (
        <div className={styles.card} role="status">
          <span>正在查询 “{lookup.token}”…</span>
        </div>
      )}
      {(lookup.status === "missing" || lookup.status === "failed") && (
        <div className={styles.card} role="region" aria-label="句内查词结果">
          <div className={styles.cardTop}>
            <div className={styles.cardTitle}>
              <strong>{lookup.token}</strong>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="关闭查词浮层"
              onClick={() => setStoredLookup({ text, state: { status: "idle" } })}
            >
              <X size={15} />
            </button>
          </div>
          {lookup.status === "failed"
            ? <div data-word-tools=""><p className={styles.meaning} role="status">词典暂时无法连接。</p>
                <button type="button" className="button button-soft" onClick={() => void inspect(lookup.token)}>重试查词</button></div>
            : <p className={styles.meaning}>总词库暂未收录该词，可尝试顶部全局搜索。</p>}
        </div>
      )}
      {lookup.status === "found" && (
        <div className={styles.card} role="region" aria-label="句内查词结果">
          <div className={styles.cardTop}>
            <div className={styles.cardTitle}>
              <strong>{lookup.hit.word}</strong>
              {lookup.hit.phonetic && <span>{lookup.hit.phonetic}</span>}
              {lookup.hit.lemmaNote && <em className={styles.lemmaBadge}>{lookup.hit.lemmaNote}</em>}
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="关闭查词浮层"
              onClick={() => setStoredLookup({ text, state: { status: "idle" } })}
            >
              <X size={15} />
            </button>
          </div>
          <p className={styles.meaning}>{lookup.hit.shortZh}</p>
          {lookup.hit.tags.length > 0 && (
            <div className={styles.tags}>
              {lookup.hit.tags.slice(0, 4).map((tag) => (
                <span className={styles.tag} key={tag}>{tag}</span>
              ))}
            </div>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.speakBtn}
              onClick={() => speakToken(lookup.hit.word)}
            >
              <Volume2 size={14} aria-hidden />朗读
            </button>
            <FavoriteButton
              word={{ id: lookup.hit.id, word: lookup.hit.word }}
              entry={progress.wordCollection?.[lookup.hit.id]}
              ownerId={sync.account?.id ?? null}
              disabled={sync.phase === "loading" || sync.phase === "expired"}
            />
            <Link href={"/words/" + lookup.hit.id} className={styles.detailLink}>
              完整释义<ArrowRight size={13} aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
