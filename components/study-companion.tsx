"use client";

import styles from "./study-companion.module.css";

export type StudyCompanionMood = "idle" | "correct" | "wrong" | "streak" | "focus";

/** Minimalist geometric owl study companion reflecting card resolution and focus state. */
export function StudyCompanion({
  mood,
  combo = 0,
}: {
  mood: StudyCompanionMood;
  combo?: number;
}) {
  const showStreakSpark = mood === "streak" && combo >= 3;
  const isHappy = mood === "correct" || mood === "streak";
  const isWrong = mood === "wrong";
  const moodClass =
    mood === "focus"
      ? styles.moodFocus
      : mood === "correct"
        ? styles.moodCorrect
        : mood === "wrong"
          ? styles.moodWrong
          : mood === "streak"
            ? styles.moodStreak
            : styles.moodIdle;

  return (
    <span
      className={`${styles.companion} ${moodClass} ${showStreakSpark ? styles.withSpark : ""}`}
      data-mood={mood}
      aria-hidden="true"
    >
      <svg
        className={styles.svg}
        viewBox="0 0 24 24"
        fill="none"
        focusable="false"
        aria-hidden="true"
      >
        {showStreakSpark && (
          <g className={styles.sparkGroup}>
            <path
              className={styles.spark}
              d="M19.8 2.4L20.35 3.95L21.9 4.5L20.35 5.05L19.8 6.6L19.25 5.05L17.7 4.5L19.25 3.95Z"
            />
            <circle className={styles.sparkDot} cx="4.3" cy="5.1" r="0.95" />
          </g>
        )}

        <g className={styles.owlBody}>
          {/* Geometric owl silhouette with subtle ear tufts */}
          <path
            className={styles.contour}
            d="M5.6 8.8L7.25 5.1C7.55 4.45 8.2 4.35 8.7 4.8L10.35 6.45C11.4 6.15 12.6 6.15 13.65 6.45L15.3 4.8C15.8 4.35 16.45 4.45 16.75 5.1L18.4 8.8C19.45 11.2 19.25 14.95 17.55 17.55C16.15 19.65 14.2 20.4 12 20.4C9.8 20.4 7.85 19.65 6.45 17.55C4.75 14.95 4.55 11.2 5.6 8.8Z"
          />

          {/* Twin eye discs */}
          <circle className={styles.eyeDisc} cx="9.25" cy="11.7" r="2.55" />
          <circle className={styles.eyeDisc} cx="14.75" cy="11.7" r="2.55" />

          {/* Expressive geometric eyes */}
          {isHappy ? (
            <>
              <path className={styles.eyeArc} d="M8.1 12.1C8.65 11.15 9.85 11.15 10.4 12.1" />
              <path className={styles.eyeArc} d="M13.6 12.1C14.15 11.15 15.35 11.15 15.9 12.1" />
            </>
          ) : isWrong ? (
            <>
              <path className={styles.eyeArc} d="M8.15 11.5C8.7 12.25 9.8 12.25 10.35 11.5" />
              <path className={styles.eyeArc} d="M13.65 11.5C14.2 12.25 15.3 12.25 15.85 11.5" />
            </>
          ) : (
            <>
              <circle className={styles.pupil} cx="9.35" cy="11.75" r="0.95" />
              <circle className={styles.pupil} cx="14.65" cy="11.75" r="0.95" />
              {mood === "focus" && (
                <>
                  <circle className={styles.eyeGlint} cx="9.75" cy="11.35" r="0.35" />
                  <circle className={styles.eyeGlint} cx="15.05" cy="11.35" r="0.35" />
                </>
              )}
            </>
          )}

          {/* Geometric diamond beak */}
          <path className={styles.beak} d="M12 12.75L13 14.05L12 15.25L11 14.05Z" />

          {/* Minimalist chest feather arc */}
          <path className={styles.chest} d="M9.6 17.35C11.1 18.25 12.9 18.25 14.4 17.35" />
        </g>
      </svg>
    </span>
  );
}
