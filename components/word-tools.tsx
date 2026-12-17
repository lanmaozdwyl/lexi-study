"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Headphones, Volume2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { StudyProgress } from "@/lib/study-engine";
import { FavoriteButton, FamiliarityPicker } from "./word-collection/controls";
import { PronunciationControls, useVoiceSettings } from "./word-audio/pronunciation-controls";
import styles from "./word-tools.module.css";

type Props = { word: WordItem; progress: StudyProgress };

export function WordMarks({ word, progress }: Props) {
  const sync = useAccountSync();
  const props = {
    word,
    entry: progress.wordCollection?.[word.id],
    ownerId: sync.account?.id ?? null,
    disabled: sync.phase === "loading" || sync.phase === "expired",
  };
  return (
    <div className={styles.marks} data-word-tools="">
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
}: Props & { book?: Wordbook | null; resolved: boolean }) {
  const [open, setOpen] = useState(false);
  const settings = useVoiceSettings();
  const item = book ? book.wordIds.indexOf(word.id) + 1 : 0;
  return (
    <div className={styles.tools} data-word-tools="">
      <div className={styles.row}>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Volume2 size={16} aria-hidden />
          {open ? "收起朗读设置" : "朗读设置与例句发音"}
        </button>
        {resolved && (
          <>
            <Link href={book ? "/words/" + word.id + "?from=" + book.id : "/words/" + word.id}>
              单词详情<ArrowUpRight size={14} />
            </Link>
            {book && item > 0 && (
              <Link href={`/words/listen/${book.id}?item=${item}&accent=${settings.accent}&rate=${settings.rate}`}>
                <Headphones size={15} />听音默写
              </Link>
            )}
          </>
        )}
      </div>
      {open && (
        <div className={styles.panel}>
          <PronunciationControls key={word.id} word={word.word} sentence={word.context} settings={settings} />
        </div>
      )}
      {resolved && <WordMarks word={word} progress={progress} />}
    </div>
  );
}
