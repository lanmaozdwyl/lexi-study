"use client";

import { Bookmark } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import { familiarityLabels, type CollectionEntry, type Familiarity } from "@/lib/word-collection";
import { updateCollection } from "@/lib/word-collection-client";
import styles from "./controls.module.css";

type ControlProps = {
  word: Pick<WordItem, "id" | "word">;
  entry?: CollectionEntry;
  ownerId: string | null;
  disabled?: boolean;
};

export const ratings = Object.keys(familiarityLabels) as Familiarity[];

export function FavoriteButton({ word, entry, ownerId, disabled, onRemove }: ControlProps & { onRemove?: () => void }) {
  const saved = entry?.favorite?.value === true;
  const label = saved ? "取消收藏" : "收藏";
  return (
    <button type="button" className={styles.favorite} aria-pressed={saved} disabled={disabled}
      title={label} aria-label={label + " " + word.word}
      onClick={() => {
        const changed = updateCollection(ownerId, { wordId: word.id, field: "favorite", value: !saved });
        if (saved && changed) onRemove?.();
      }}>
      <Bookmark size={16} fill={saved ? "currentColor" : "none"} aria-hidden />
      {saved ? "已收藏" : "收藏"}
    </button>
  );
}

export function FamiliarityPicker({ word, entry, ownerId, disabled }: ControlProps) {
  const selected = entry?.familiarity?.value ?? "unmarked";
  return (
    <div className={styles.picker} role="group" aria-label={word.word + " 的熟悉程度"}>
      {ratings.map(value => (
        <button key={value} type="button" aria-pressed={selected === value} data-rating={value} disabled={disabled}
          onClick={() => {
            if (value !== selected) updateCollection(ownerId, { wordId: word.id, field: "familiarity", value });
          }}>
          {familiarityLabels[value]}
        </button>
      ))}
    </div>
  );
}
