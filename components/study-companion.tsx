"use client";

import { useCompanionState, type CompanionPersonaId } from "@/lib/companion-personas";
import styles from "./study-companion.module.css";

export type StudyCompanionMood = "idle" | "correct" | "wrong" | "streak" | "focus" | "thinking";

function OwlAvatar({ mood }: { mood: StudyCompanionMood }) {
  const isHappy = mood === "correct" || mood === "streak";
  const isWrong = mood === "wrong";
  return (
    <g className={styles.characterBody}>
      <path
        className={styles.contour}
        d="M5.6 8.8L7.25 5.1C7.55 4.45 8.2 4.35 8.7 4.8L10.35 6.45C11.4 6.15 12.6 6.15 13.65 6.45L15.3 4.8C15.8 4.35 16.45 4.45 16.75 5.1L18.4 8.8C19.45 11.2 19.25 14.95 17.55 17.55C16.15 19.65 14.2 20.4 12 20.4C9.8 20.4 7.85 19.65 6.45 17.55C4.75 14.95 4.55 11.2 5.6 8.8Z"
      />
      <circle className={styles.eyeDisc} cx="9.25" cy="11.7" r="2.55" />
      <circle className={styles.eyeDisc} cx="14.75" cy="11.7" r="2.55" />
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
        <g className={mood === "idle" ? styles.eyeBlink : undefined}>
          <circle className={styles.pupil} cx="9.35" cy="11.75" r="0.95" />
          <circle className={styles.pupil} cx="14.65" cy="11.75" r="0.95" />
          {(mood === "focus" || mood === "thinking") && (
            <>
              <circle className={styles.eyeGlint} cx="9.75" cy="11.35" r="0.35" />
              <circle className={styles.eyeGlint} cx="15.05" cy="11.35" r="0.35" />
            </>
          )}
        </g>
      )}
      <path className={styles.beak} d="M12 12.75L13 14.05L12 15.25L11 14.05Z" />
      <path className={styles.chest} d="M9.6 17.35C11.1 18.25 12.9 18.25 14.4 17.35" />
    </g>
  );
}

function SpriteAvatar({ mood }: { mood: StudyCompanionMood }) {
  const isHappy = mood === "correct" || mood === "streak";
  const isWrong = mood === "wrong";
  return (
    <g className={styles.characterBody}>
      {/* Cloak body */}
      <path
        className={styles.spriteCloak}
        d="M8.4 13.6C6.7 15 6 17.8 5.9 20.1C8 20.7 10 21 12 21C14 21 16 20.7 18.1 20.1C18 17.8 17.3 15 15.6 13.6Z"
      />
      <circle className={styles.spriteButton} cx="12" cy="16.4" r="0.7" />
      {/* Hood & head */}
      <path
        className={styles.spriteHood}
        d="M6.3 9.7C6.2 6.8 8.3 5 12 5C15.7 5 17.8 6.8 17.7 9.7C17.6 12.7 15.3 14.6 12 14.6C8.7 14.6 6.4 12.7 6.3 9.7Z"
      />
      <path
        className={styles.spriteEar}
        d="M7.3 6.2L6.9 4.5L9.1 5.4Z M16.7 6.2L17.1 4.5L14.9 5.4Z"
      />
      <ellipse className={styles.spriteFace} cx="12" cy="10.2" rx="4.4" ry="3.3" />
      {isHappy ? (
        <>
          <path className={styles.spriteEyeArc} d="M9.6 10.3C10 9.5 10.9 9.5 11.3 10.3" />
          <path className={styles.spriteEyeArc} d="M12.7 10.3C13.1 9.5 14 9.5 14.4 10.3" />
        </>
      ) : isWrong ? (
        <>
          <path className={styles.spriteEyeArc} d="M9.7 9.8C10.1 10.5 10.8 10.5 11.2 9.8" />
          <path className={styles.spriteEyeArc} d="M12.8 9.8C13.2 10.5 13.9 10.5 14.3 9.8" />
        </>
      ) : (
        <g className={mood === "idle" ? styles.eyeBlink : undefined}>
          <circle className={styles.spritePupil} cx="10.3" cy="10.1" r="0.85" />
          <circle className={styles.spritePupil} cx="13.7" cy="10.1" r="0.85" />
        </g>
      )}
      <path className={styles.spriteSmile} d="M11.3 11.7C11.7 12.1 12.3 12.1 12.7 11.7" />
    </g>
  );
}

function CatAvatar({ mood }: { mood: StudyCompanionMood }) {
  const isHappy = mood === "correct" || mood === "streak";
  const isWrong = mood === "wrong";
  return (
    <g className={styles.characterBody}>
      <path
        className={styles.catContour}
        d="M6.2 9.2L5.6 4.4L9.8 6.5C10.5 6.25 11.25 6.1 12 6.1C12.75 6.1 13.5 6.25 14.2 6.5L18.4 4.4L17.8 9.2C18.9 10.8 19.3 13 18.7 15.3C17.8 18.4 15.2 20.1 12 20.1C8.8 20.1 6.2 18.4 5.3 15.3C4.7 13 5.1 10.8 6.2 9.2Z"
      />
      <path className={styles.catEarInner} d="M6.8 7.8L6.5 5.6L8.7 6.8Z M17.2 7.8L17.5 5.6L15.3 6.8Z" />
      <circle className={styles.catCheek} cx="7.9" cy="14" r="1.1" />
      <circle className={styles.catCheek} cx="16.1" cy="14" r="1.1" />
      {isHappy ? (
        <>
          <path className={styles.eyeArc} d="M8.4 12.3C8.9 11.4 10 11.4 10.5 12.3" />
          <path className={styles.eyeArc} d="M13.5 12.3C14 11.4 15.1 11.4 15.6 12.3" />
        </>
      ) : isWrong ? (
        <>
          <path className={styles.eyeArc} d="M8.5 11.8C9 12.5 9.9 12.5 10.4 11.8" />
          <path className={styles.eyeArc} d="M13.6 11.8C14.1 12.5 15 12.5 15.5 11.8" />
        </>
      ) : (
        <g className={mood === "idle" ? styles.eyeBlink : undefined}>
          <circle className={styles.pupil} cx="9.45" cy="12" r="0.95" />
          <circle className={styles.pupil} cx="14.55" cy="12" r="0.95" />
        </g>
      )}
      <path className={styles.beak} d="M11.2 13.7H12.8L12 14.6Z" />
      <path className={styles.chest} d="M10.4 15.6C11 16.2 11.6 15.8 12 15.2C12.4 15.8 13 16.2 13.6 15.6" />
      <path className={styles.chest} d="M4.2 13.3H6.2 M4.4 14.9L6.4 14.6 M19.8 13.3H17.8 M19.6 14.9L17.6 14.6" />
    </g>
  );
}

function ShibaAvatar({ mood }: { mood: StudyCompanionMood }) {
  const isHappy = mood === "correct" || mood === "streak";
  const isWrong = mood === "wrong";
  return (
    <g className={styles.characterBody}>
      <path
        className={styles.shibaFur}
        d="M5.9 9.5L6.5 4.9L10 6.7C10.65 6.45 11.32 6.3 12 6.3C12.68 6.3 13.35 6.45 14 6.7L17.5 4.9L18.1 9.5C19.3 11.3 19.3 14.6 18 16.9C16.7 19.1 14.6 20.1 12 20.1C9.4 20.1 7.3 19.1 6 16.9C4.7 14.6 4.7 11.3 5.9 9.5Z"
      />
      <path
        className={styles.shibaCream}
        d="M6.4 14.1C6.9 12.1 8.5 11.5 10.2 12.2C10.9 12.5 11.5 12.5 12 12.5C12.5 12.5 13.1 12.5 13.8 12.2C15.5 11.5 17.1 12.1 17.6 14.1C17.9 15.8 17.2 17.6 15.7 18.7C14.6 19.5 13.4 19.9 12 19.9C10.6 19.9 9.4 19.5 8.3 18.7C6.8 17.6 6.1 15.8 6.4 14.1Z"
      />
      {/* Signature shiba eyebrows */}
      <ellipse className={styles.shibaCream} cx="9.6" cy="9.4" rx="1.15" ry="0.65" />
      <ellipse className={styles.shibaCream} cx="14.4" cy="9.4" rx="1.15" ry="0.65" />
      {isHappy ? (
        <>
          <path className={styles.shibaEye} d="M8.5 11.9C9 11.1 10 11.1 10.5 11.9" />
          <path className={styles.shibaEye} d="M13.5 11.9C14 11.1 15 11.1 15.5 11.9" />
        </>
      ) : isWrong ? (
        <>
          <path className={styles.shibaEye} d="M8.6 11.5C9.1 12.2 10 12.2 10.4 11.5" />
          <path className={styles.shibaEye} d="M13.6 11.5C14.1 12.2 15 12.2 15.4 11.5" />
        </>
      ) : (
        <g className={mood === "idle" ? styles.eyeBlink : undefined}>
          <circle className={styles.shibaPupil} cx="9.5" cy="11.7" r="0.9" />
          <circle className={styles.shibaPupil} cx="14.5" cy="11.7" r="0.9" />
        </g>
      )}
      <circle className={styles.shibaPupil} cx="12" cy="13.9" r="1" />
      <path className={styles.shibaEye} d="M10.5 15.4C11.1 16 11.6 15.8 12 15.1C12.4 15.8 12.9 16 13.5 15.4" />
    </g>
  );
}

/** Minimalist selectable study companion reflecting card resolution, focus, and thinking state. */
export function StudyCompanion({
  mood,
  combo = 0,
  persona,
  size = "sm",
}: {
  mood: StudyCompanionMood;
  combo?: number;
  persona?: CompanionPersonaId;
  size?: "sm" | "md" | "lg";
}) {
  const state = useCompanionState();
  const activePersona = persona ?? state.persona;
  const showStreakSpark = mood === "streak" && combo >= 3;
  const moodClass =
    mood === "focus"
      ? styles.moodFocus
      : mood === "thinking"
        ? styles.moodThinking
        : mood === "correct"
          ? styles.moodCorrect
          : mood === "wrong"
            ? styles.moodWrong
            : mood === "streak"
              ? styles.moodStreak
              : styles.moodIdle;
  const sizeClass = size === "lg" ? styles.sizeLg : size === "md" ? styles.sizeMd : styles.sizeSm;

  return (
    <span
      className={`${styles.companion} ${sizeClass} ${moodClass} ${showStreakSpark ? styles.withSpark : ""}`}
      data-mood={mood}
      data-persona={activePersona}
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
        {mood === "thinking" && (
          <text x="12" y="3.2" textAnchor="middle" className={styles.thinkMark}>?</text>
        )}

        {activePersona === "sprite" ? (
          <SpriteAvatar mood={mood} />
        ) : activePersona === "cat" ? (
          <CatAvatar mood={mood} />
        ) : activePersona === "shiba" ? (
          <ShibaAvatar mood={mood} />
        ) : (
          <OwlAvatar mood={mood} />
        )}
      </svg>
    </span>
  );
}
