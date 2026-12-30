import { BoatMark } from "./boat-mark";
import styles from "./volume-cover.module.css";

const colors: Record<string, [string, string, number]> = {
  "official-zk": ["#86bda5", "#123d35", 0],
  "official-gk": ["#e9b166", "#492c21", 8],
  "official-cet4": ["#12564c", "#ffdb8b", 16],
  "official-cet6": ["#964329", "#f9dcab", 24],
  "official-ky": ["#2e5278", "#faeccd", 0],
  "official-ielts": ["#78a8c3", "#122e4c", 8],
  "official-toefl": ["#654872", "#ffdca5", 16],
  "official-gre": ["#953d44", "#ffdeae", 24],
};

export function VolumeCover({ id, mark, large = false }: { id: string; mark: string; large?: boolean }) {
  const [background, color, phase] = colors[id] ?? ["#4d6662", "#fff0cf", 4];
  const length = Array.from(mark).length;
  return (
    <span className={styles.cover} data-large={large || undefined} data-book-id={id}
      aria-hidden="true" style={{ background, color }}>
      <svg viewBox="0 0 100 132" className={styles.tide} preserveAspectRatio="none">
        <path fill="currentColor" opacity=".14" d={`M0 75Q20 ${58 + phase} 55 83T100 77V132H0Z`} />
        <path fill="none" stroke="currentColor" strokeWidth=".9" opacity=".7"
          d={`M-2 90Q18 ${74 + phase} 51 94T106 86 M-4 97Q22 ${81 + phase} 56 101T105 94`} />
        <path fill="currentColor" opacity=".9" d="M70 68l12 1-9 1-2 4-1-4-9-1z" />
        <circle cx="71" cy="60" r="6.4" fill="currentColor" opacity=".9" />
        <path d="M7 0V132" stroke="currentColor" opacity=".35" strokeWidth="1" />
      </svg>
      <b data-wide={length > 1 || undefined} data-len={Math.min(3, length)}>{mark}</b>
      <BoatMark />
    </span>
  );
}
