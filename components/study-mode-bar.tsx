"use client";

import { STUDY_EXERCISE_MODES, type StudyExerciseMode } from "@/lib/study-modes";
import styles from "./study-mode-bar.module.css";

export function StudyModeBar({
  mode,
  onModeChange,
  requeueEnabled,
  onRequeueChange,
  disabled = false,
}: {
  mode: StudyExerciseMode;
  onModeChange: (mode: StudyExerciseMode) => void;
  requeueEnabled: boolean;
  onRequeueChange: (enabled: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.bar}>
      <div className={styles.modes} role="radiogroup" aria-label="练习题型">
        {STUDY_EXERCISE_MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={item.hint}
              disabled={disabled}
              className={`${styles.modeBtn} ${active ? styles.modeBtnActive : ""}`}
              onClick={() => onModeChange(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <label className={styles.requeueToggle}>
        <input
          type="checkbox"
          aria-label="错词本轮重测"
          checked={requeueEnabled}
          onChange={(e) => onRequeueChange(e.target.checked)}
        />
        <span>错词本轮重测</span>
      </label>
    </div>
  );
}
