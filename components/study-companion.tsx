import styles from "./study-companion.module.css";

export type StudyCompanionMood = "idle" | "correct" | "wrong" | "streak" | "focus" | "thinking";

type Props = {
  mood: StudyCompanionMood;
  combo?: number;
  size?: "sm" | "md" | "lg";
};

// A paper boat and a little sea spirit. Keep the face legible even in the
// bottom navigation. The hat, flippers and gaze can move independently.
export function StudyCompanion({ mood, combo = 0, size = "sm" }: Props) {
  const happy = mood === "correct" || mood === "streak";
  return (
    <span className={styles.companion} data-mood={mood} data-size={size} aria-hidden="true">
      <svg viewBox="0 0 108 108" fill="none" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <g className={styles.swimmer}>
          <path className={styles.tail} fill="var(--ink-sea)"
            d="M66 60C75 68 88 77 91 61C86 57 85 49 87 45C89 42 96 48 96 54C100 49 106 49 106 52C106 58 103 63 98 65C96 86 78 96 61 96Z" />
          <path fill="var(--ink-sea)"
            d="M8 60C8 36 24 21 48 21C70 21 84 38 84 60C84 86 74 99 48 99C25 99 8 85 8 60Z" />
          <path d="M14 43Q17 35 25 31" stroke="#64b59d" strokeWidth="3.5" opacity=".63" />
          <path fill="#fefdf5"
            d="M14 58C14 42 28 32 44 35C52 36 54 32 64 36C74 39 79 48 79 58C79 73 66 80 47 80C29 80 14 73 14 58Z" />
          <path className={styles.fin} fill="var(--flipper)"
            d="M19 72C8 71 1 80 3 85C5 91 17 89 25 81Z" />
          <path className={styles.paddle} fill="var(--flipper)"
            d="M66 79C73 72 82 75 85 85C86 92 70 91 66 79Z" />
          <path d="M30 85L46 88L62 85L47 94Z" fill="#95e6c6" />
          <path d="M46 88L62 85L47 94Z" fill="#58b899" />
          <g className={styles.face}>
            <g fill="#ffa592" opacity={happy ? .98 : .68}>
              <ellipse cx="25" cy="64" rx="4.7" ry="2.6" />
              <ellipse cx="69" cy="64" rx="4.7" ry="2.6" />
            </g>
            {happy ? (
              <path d="M28 57Q32 48 36 57M58 57Q62 48 66 57" stroke="#102825" strokeWidth="4.1" />
            ) : (
              <g className={styles.eyes} fill="#102825">
                <rect x="28" y="49.5" width="8" height={mood === "focus" ? 9 : 11.5} rx="4" />
                <rect x="58" y="49.5" width="8" height={mood === "focus" ? 9 : 11.5} rx="4" />
                <circle cx="31" cy="52.6" r="1.35" fill="#fff" />
                <circle cx="61" cy="52.6" r="1.35" fill="#fff" />
              </g>
            )}
            {mood === "thinking" ? (
              <circle cx="47" cy="64" r="2.8" fill="#102825" />
            ) : happy ? (
              <path d="M41 62Q47 64 53 62C52 71 42 71 41 62Z" fill="#13342f" />
            ) : (
              <path d={mood === "wrong" ? "M44 64Q47 65 50 63" : "M43 63Q47 67 51 63"} stroke="#10332d" strokeWidth="2.8" />
            )}
          </g>
          <g className={styles.boat}>
            <g transform="rotate(-9 45 21)" stroke="var(--ink-sea)" strokeWidth="2.8">
              <path d="M28 19L44 3L59 19Z" fill="#fff6ce" />
              <path d="M44 5L45 20L57 19Z" fill="#f5b34a" stroke="none" />
              <path d="M18 12L44 18L70 12L58 27H31Z" fill="#ffda79" />
              <path d="M44 18L58 27H31Z" stroke="none" fill="#eca041" />
              <path d="M19 12L44 18L69 12" />
            </g>
          </g>
        </g>
        {mood === "streak" && combo >= 3 && (
          <g className={styles.spark}>
            <path fill="#ffb83e" d="M88 16Q89 26 99 28Q89 30 88 40Q86 30 77 28Q86 26 88 16Z" />
            <path fill="#74cdae" d="M99 8Q100 13 105 14Q100 15 99 21Q98 15 93 14Q98 13 99 8Z" />
          </g>
        )}
      </svg>
    </span>
  );
}
