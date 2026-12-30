"use client";

import { useState, useSyncExternalStore } from "react";
import { keepStudyEditorVisible } from "../study-editor";
import { NotebookPen, Puzzle } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { analyzeWordMorphology } from "@/lib/word-morphology";
import { MAX_NOTE_LENGTH, readWordNote, saveWordNote, subscribeWordNotes } from "@/lib/word-notes";
import styles from "./word-enrichment.module.css";

const KIND_LABELS = {
  prefix: "前缀",
  root: "词根",
  suffix: "后缀",
} as const;

export type WordEnrichmentProps = {
  word: string;
  wordId: string;
  compact?: boolean;
};

export function WordEnrichment({ word, wordId, compact = false }: WordEnrichmentProps) {
  const sync = useAccountSync();
  const owner = sync.account?.id ?? currentAccount()?.id ?? "guest";
  const morphology = analyzeWordMorphology(word);
  const storedNote = useSyncExternalStore(
    subscribeWordNotes,
    () => readWordNote(owner, wordId),
    () => "",
  );

  const scopeKey = `${owner}:${wordId}`;
  const [draftState, setDraftState] = useState<{ key: string; text: string } | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const value = draftState?.key === scopeKey ? draftState.text : storedNote;
  const isDirty = value.trim() !== storedNote.trim();
  const showSaved = savedKey === scopeKey && !isDirty && storedNote.length > 0;

  function handleSave() {
    saveWordNote(owner, wordId, value);
    setDraftState(null);
    setSavedKey(value.trim() ? scopeKey : null);
  }

  function handleClear() {
    saveWordNote(owner, wordId, "");
    setDraftState(null);
    setSavedKey(null);
  }

  return (
    <section
      className={`panel ${styles.enrichment} ${compact ? styles.compact : ""}`}
      aria-label="词根助记与学习笔记"
    >
      {morphology && (
        <div className={styles.block}>
          <div className={styles.header}>
            <h2><Puzzle size={16} aria-hidden />词根词缀助记</h2>
          </div>
          <div className={styles.pills}>
            {morphology.segments.map((seg, idx) => (
              <span
                key={`${seg.kind}-${seg.part}-${idx}`}
                className={`${styles.pill} ${styles[seg.kind]}`}
              >
                <span className={styles.pillKind}>{KIND_LABELS[seg.kind]}</span>
                <strong lang="en">{seg.part}</strong>
                <span className={styles.pillSep}>·</span>
                <span>{seg.meaning.split("（")[0]}</span>
              </span>
            ))}
          </div>
          <p className={styles.summary}>{morphology.summary}</p>
        </div>
      )}

      <div className={`${styles.block} ${morphology ? styles.notesSeparated : ""}`}
        ref={compact ? keepStudyEditorVisible : undefined}>
        <div className={styles.header}>
          <label htmlFor={`note-${wordId}`} className={styles.noteTitle}>
            <NotebookPen size={16} aria-hidden />我的助记笔记
          </label>
          <span className={styles.counter}>{value.length}/{MAX_NOTE_LENGTH}</span>
        </div>
        <textarea
          id={`note-${wordId}`}
          className={styles.textarea}
          rows={compact ? 2 : 3}
          maxLength={MAX_NOTE_LENGTH}
          value={value}
          placeholder="写一句联想法、近义辨析或搭配提醒…"
          onChange={(event) => {
            setDraftState({
              key: scopeKey,
              text: event.target.value.slice(0, MAX_NOTE_LENGTH),
            });
            if (savedKey === scopeKey) setSavedKey(null);
          }}
        />
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={handleSave}
            disabled={!isDirty && value.trim().length === 0 && storedNote.length === 0}
          >
            保存笔记
          </button>
          {(value.length > 0 || storedNote.length > 0) && (
            <button type="button" className={styles.clearBtn} onClick={handleClear}>
              清空
            </button>
          )}
          {showSaved && (
            <span role="status" className={styles.savedStatus}>
              已保存
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
