"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Headphones, Volume2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { isByokConfigured, subscribeByokConfig } from "@/lib/byok-ai";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { StudyProgress } from "@/lib/study-engine";
import { FavoriteButton, FamiliarityPicker } from "./word-collection/controls";
import { PronunciationControls, useVoiceSettings } from "./word-audio/pronunciation-controls";
import styles from "./word-tools.module.css";

type Props = { word: WordItem; progress: StudyProgress };

export function WordMarks({ word, progress, study, stability }: Props & { study?: boolean; stability?: number }) {
  const sync = useAccountSync();
  const props = {
    word,
    entry: progress.wordCollection?.[word.id],
    ownerId: sync.account?.id ?? null,
    disabled: sync.phase === "loading" || sync.phase === "expired",
  };
  return (
    <div className={styles.marks} data-word-tools="">
      {study && (
        <span className={styles.markLabel}>
          熟悉程度{stability ? <small>记忆稳定度 {stability} 天</small> : null}
        </span>
      )}
      <FavoriteButton {...props} />
      <FamiliarityPicker {...props} />
    </div>
  );
}

export function StudyWordTools({
  word,
  book,
  progress,
  resolved,
  sentence,
  stability,
}: Props & { book?: Wordbook | null; resolved: boolean; sentence?: string; stability?: number }) {
  const [open, setOpen] = useState(false);
  const settings = useVoiceSettings();
  const byokReady = useSyncExternalStore(subscribeByokConfig, isByokConfigured, () => false);
  const item = book ? book.wordIds.indexOf(word.id) + 1 : 0;
  const example = sentence ?? (word.hasExample === false ? "" : word.context);
  return (
    <div className={styles.tools} data-word-tools="">
      <div className={styles.row}>
        <button
          type="button"
          className={styles.pill}
          aria-expanded={open}
          aria-label={open ? "收起朗读设置" : example ? "朗读设置与例句发音" : "朗读设置"}
          onClick={() => setOpen(!open)}
        >
          <Volume2 size={15} aria-hidden />
          <span>朗读设置</span>
        </button>
        {resolved && (
          <>
            <Link
              className={styles.pill}
              href={book ? "/words/" + word.id + "?from=" + book.id : "/words/" + word.id}
            >
              <span>单词详情</span>
              <ArrowUpRight size={14} aria-hidden />
            </Link>
            {book && item > 0 && (
              <Link
                className={styles.pill}
                href={`/words/listen/${book.id}?item=${item}&accent=${settings.accent}&rate=${settings.rate}`}
              >
                <Headphones size={15} aria-hidden />
                <span>听音默写</span>
              </Link>
            )}
            {byokReady && (
              <Link href={`/ai-coach?word=${word.id}`} className={styles.pill}>
                AI 造句
              </Link>
            )}
          </>
        )}
      </div>
      {open && (
        <div className={styles.panel}>
          <PronunciationControls key={word.id} word={word.word} sentence={example} settings={settings} />
        </div>
      )}
      {resolved && <WordMarks study word={word} progress={progress} stability={stability} />}
    </div>
  );
}
