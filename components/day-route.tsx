import styles from "./harbor.module.css";

// Keep the rhythm when the daily goal changes. The marker stops at the goal
// even when the user practices additional words.
export function DayRoute({ count, goal }: { count: number; goal: number }) {
  const ratio = Math.min(1, count / Math.max(goal, 1));
  const steps = Math.min(goal, 30);
  return (
    <div className={styles.route} role="progressbar" aria-label="今日学习"
      aria-valuetext={`今日目标 ${goal} 词，已学 ${count} 词`}
      aria-valuemin={0} aria-valuenow={Math.min(count, goal)} aria-valuemax={goal}>
      <div className={styles.steps} aria-hidden>
        {Array.from({ length: steps }, (_, i) => (
          <span key={i}><i style={{ width: Math.min(100, Math.max(0, ratio * steps - i) * 100) + "%" }} /></span>
        ))}
      </div>
      <svg className={styles.wave} aria-hidden viewBox="0 0 320 52" preserveAspectRatio="none">
        {Array.from({ length: 65 }, (_, i) => {
          const t = i / 64;
          const h = 4 + Math.round((12 + 31 * (.5 + .5 * Math.sin(i * 5.21))) * (.36 + .64 * Math.sin(t * 13 + .1) ** 2) * Math.sin(t * Math.PI));
          return <rect key={i} x={3 + 312 * t} y={(52 - h) / 2} width="2.5" height={h} rx="1.25"
            fill={i < ratio * 65 ? "currentColor" : "#435379"} />;
        })}
        <g transform={`translate(${4 + 312 * ratio} 0)`} fill="var(--gold)">
          <rect x="-0.9" y="8" height="38" width="1.8" /><circle cy="8" r="3.3" />
        </g>
      </svg>
    </div>
  );
}
