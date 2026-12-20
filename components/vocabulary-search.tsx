"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Volume2 } from "lucide-react";
import { browserDictionaryLoader, searchDictionary, type DictionaryHit } from "@/lib/dictionary-search";
import { isOfficialWordId } from "@/lib/official-catalog";
import type { WordItem } from "@/lib/study-data";
import { localEnglish, selectVoice, speakLocal } from "@/lib/word-audio";
import styles from "./vocabulary-search.module.css";

function speakWordOnce(word: string) {
  try {
    const engine = window.speechSynthesis;
    if (typeof window.SpeechSynthesisUtterance !== "function" || typeof engine?.speak !== "function") return;
    const voice = selectVoice(localEnglish(engine.getVoices()), "en-US");
    if (voice) {
      speakLocal(word, voice, 1, () => {});
    } else {
      engine.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = "en-US";
      engine.speak(utterance);
    }
  } catch {
    // Ignore unsupported synthesis contexts cleanly
  }
}

export function VocabularySearch({ words, onShortcut }: { words: WordItem[]; onShortcut?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ query: string; hits: DictionaryHit[]; failed?: boolean }>({ query: "", hits: [] });
  const [attempt, setAttempt] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter();
  const trimmed = query.trim();
  const hits = open && trimmed && result.query === trimmed ? result.hits : [];
  const loading = open && Boolean(trimmed) && result.query !== trimmed;
  const active = hits.length ? Math.min(activeIndex, hits.length - 1) : 0;

  // Scroll just the results, never the study card behind the dialog.
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector('[aria-selected="true"]');
    if (!list || !row) return;
    const reveal = () => {
      const view = list.getBoundingClientRect();
      const item = row.getBoundingClientRect();
      if (item.top < view.top || item.height > view.height) list.scrollTop += item.top - view.top;
      else if (item.bottom > view.bottom) list.scrollTop += item.bottom - view.bottom;
    };
    reveal();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reveal);
    observer?.observe(list);
    return () => observer?.disconnect();
  }, [active, hits.length, trimmed]);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (document.querySelector("dialog[open]") || document.documentElement.dataset.focusMode === "true") return;
        event.preventDefault();
        if (onShortcut) {
          onShortcut();
          return;
        }
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [onShortcut]);

  useEffect(() => {
    if (!open || !trimmed) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const customWords = words.filter((w) => !isOfficialWordId(w.id));
      void searchDictionary(trimmed, browserDictionaryLoader, { limit: 12, customWords })
        .then((res) => {
          if (cancelled) return;
          setResult({ query: trimmed, hits: res });
          setActiveIndex(0);
        })
        .catch(async () => {
          // Custom books remain searchable when the public index is unreachable.
          const hits = await searchDictionary(trimmed, {
            loadEnShard: async () => null, loadZhBucket: async () => null,
          }, { limit: 12, customWords });
          if (cancelled) return;
          setResult({ query: trimmed, hits, failed: true });
          setActiveIndex(0);
        });
    }, 90);
    return () => {
      window.clearTimeout(timer);
      cancelled = true;
    };
  }, [trimmed, open, words, attempt]);

  function clear() {
    setQuery("");
    setOpen(false);
    setActiveIndex(0);
  }

  const fuzzyOnly = hits.length > 0 && hits[0].matchType === "fuzzy";

  return (
    <div
      className="search-wrap"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          input.current?.focus();
          clear();
        }
      }}
    >
      <label className={`search-box ${styles.searchBox}`}>
        <Search size={16} className={styles.searchIcon} aria-hidden />
        <input
          type="search"
          ref={input}
          aria-label="搜索词汇"
          aria-controls={open && trimmed ? listId : undefined}
          aria-activedescendant={hits.length ? listId + "-" + active : undefined}
          placeholder="查单词"
          title="输入英文、中文或单词的变形"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setOpen(true);
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown" && hits.length > 0) {
              event.preventDefault();
              setActiveIndex((active + 1) % hits.length);
            } else if (event.key === "ArrowUp" && hits.length > 0) {
              event.preventDefault();
              setActiveIndex((active - 1 + hits.length) % hits.length);
            } else if (event.key === "Enter" && hits[active]) {
              event.preventDefault();
              const target = hits[active];
              router.push("/words/" + target.id);
              clear();
            }
          }}
        />
        <kbd className={styles.keyHint} aria-hidden="true">{open && trimmed ? "Esc" : "⌘ K"}</kbd>
      </label>

      {open && trimmed && (
        <div className={`search-results ${styles.panel}`} role="listbox" id={listId} aria-label="词汇搜索结果">
          <div className={styles.resultsList} ref={listRef}>
            {fuzzyOnly && <div className={styles.hint}>拼写相近推荐 · 未找到完全匹配词</div>}
            {hits.map((hit, idx) => (
              <div
                className={`${styles.row} ${idx === active ? styles.rowActive : ""}`}
                key={hit.id}
                id={listId + "-" + idx}
                role="option"
                aria-selected={idx === active}
              >
                <Link
                  href={"/words/" + hit.id}
                  className={styles.mainLink}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={clear}
                >
                  <span className={styles.head}>
                    <strong>{hit.word}</strong>
                    {hit.phonetic && <span className={styles.phonetic}>{hit.phonetic}</span>}
                    {hit.lemmaNote && <em className={styles.lemma}>{hit.lemmaNote}</em>}
                  </span>
                  <p className={styles.zh}>{hit.shortZh}</p>
                  {hit.tags.length > 0 && (
                    <span className={styles.tags}>
                      {hit.tags.slice(0, 3).map((tag) => (
                        <span className={styles.tag} key={tag}>{tag}</span>
                      ))}
                    </span>
                  )}
                </Link>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.audioBtn}
                    aria-label={`朗读 ${hit.word}`}
                    title={`朗读 ${hit.word}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      speakWordOnce(hit.word);
                    }}
                  >
                    <Volume2 size={14} aria-hidden />
                  </button>
                  <Link
                    href={"/study/" + hit.id}
                    className={styles.practiceBtn}
                    aria-label={`练习 ${hit.word}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={clear}
                  >
                    练习
                  </Link>
                </div>
              </div>
            ))}
            {loading && !hits.length && <span className={styles.status} role="status">正在检索总词库…</span>}
            {!loading && result.failed && <span className={styles.status} role="status">
              总词库暂时无法连接，已搜索自建词书。
              <button type="button" className="button button-soft" onClick={() => {
                input.current?.focus();
                setResult({ query: "", hits: [] });
                setAttempt(n => n + 1);
              }}>重试查词</button>
            </span>}
            {!loading && !result.failed && !hits.length && <span className={styles.status} role="status">未找到匹配词汇，试试英文拼写或中文关键词</span>}
          </div>
          <div className={styles.footerHint} aria-hidden="true">
            <span><kbd>↑↓</kbd> 选择</span>
            <span className={styles.footerDot}>·</span>
            <span><kbd>Enter</kbd> 打开</span>
            <span className={styles.footerDot}>·</span>
            <span><kbd>Esc</kbd> 关闭</span>
          </div>
        </div>
      )}
    </div>
  );
}
