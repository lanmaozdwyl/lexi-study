"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { WordItem } from "@/lib/study-data";

export function VocabularySearch({ words }: { words: WordItem[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const term = query.trim().toLowerCase();
  const results = open && term
    ? words.filter(({ word, meaning }) => (word + " " + meaning).toLowerCase().includes(term)).slice(0, 6)
    : [];

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  function clear() {
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="search-wrap" role="search" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key === "Escape") {
        input.current?.focus();
        clear();
      }
    }}>
      <label className="search-box">
        <Search size={16} />
        <input type="search" ref={input} aria-label="搜索我的词汇" placeholder="搜索我的词汇"
          value={query} onFocus={() => setOpen(true)} onChange={(event) => {
            setOpen(true);
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing && results[0]) {
              event.preventDefault();
              router.push("/study/" + results[0].id);
              clear();
            }
          }}
        />
        <kbd>⌘ K</kbd>
      </label>
      {open && term && (
        <div className="search-results">
          {results.map((word) => (
            <div className="search-row" key={word.id}>
              <Link href={"/study/" + word.id} className="search-result"
              onMouseDown={(event) => event.preventDefault()} onClick={clear}>
              <span><strong>{word.word}</strong><small>{word.partOfSpeech}</small></span>
              <em>{word.meaning}</em>
              </Link>
              <Link href={"/words/" + word.id} className="search-detail" aria-label={"查看 " + word.word + " 详情"}
                onMouseDown={event => event.preventDefault()} onClick={clear}>详情</Link>
            </div>
          ))}
          {!results.length && <span className="search-empty" role="status">没有匹配的词汇</span>}
        </div>
      )}
    </div>
  );
}
