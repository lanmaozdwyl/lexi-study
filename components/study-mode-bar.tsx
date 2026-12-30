"use client";

import { useSyncExternalStore } from "react";
import { STUDY_EXERCISE_MODES, type StudyExerciseMode } from "@/lib/study-modes";
import {
  readRetentionTarget,
  RETENTION_PRESETS,
  saveRetentionTarget,
  subscribeRetentionTarget,
  type RetentionTarget,
} from "@/lib/retention-target";
import {
  CONSOLIDATION_ORDER,
  CONSOLIDATION_PRESETS,
  readConsolidationLevel,
  saveConsolidationLevel,
  subscribeConsolidationLevel,
  type ConsolidationLevel,
} from "@/lib/study-consolidation";
import styles from "./study-mode-bar.module.css";

const RETENTION_ORDER: readonly RetentionTarget[] = ["relaxed", "standard", "intensive"];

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
  const retentionTarget = useSyncExternalStore(
    subscribeRetentionTarget,
    readRetentionTarget,
    () => "standard" as RetentionTarget,
  );
  const activePreset =
    RETENTION_PRESETS.find((item) => item.id === retentionTarget) ??
    RETENTION_PRESETS[1] ??
    RETENTION_PRESETS[0] ?? {
      id: "standard" as RetentionTarget,
      label: "标准记忆",
      shortLabel: "90%",
      percent: 90,
      factor: 1,
      hint: "平衡记忆巩固与复习负荷",
    };

  const consolidationLevel = useSyncExternalStore(
    subscribeConsolidationLevel,
    readConsolidationLevel,
    () => "deep" as ConsolidationLevel,
  );
  const activeConsolidation =
    CONSOLIDATION_PRESETS.find((item) => item.id === consolidationLevel) ?? CONSOLIDATION_PRESETS[0];

  const handleCycleRetention = () => {
    const idx = RETENTION_ORDER.indexOf(retentionTarget);
    const next = RETENTION_ORDER[(idx + 1) % RETENTION_ORDER.length];
    saveRetentionTarget(next);
  };

  const handleCycleConsolidation = () => {
    const idx = CONSOLIDATION_ORDER.indexOf(consolidationLevel);
    const next = CONSOLIDATION_ORDER[(idx + 1) % CONSOLIDATION_ORDER.length];
    saveConsolidationLevel(next);
  };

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
              {active && <span className={styles.modeDot} aria-hidden="true" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.controls}>
        <label className={styles.requeueToggle}>
          <input
            type="checkbox"
            aria-label="错词本轮重测"
            checked={requeueEnabled}
            onChange={(e) => onRequeueChange(e.target.checked)}
          />
          <span>错词本轮重测</span>
        </label>
        <button
          type="button"
          className={styles.retentionBtn}
          aria-label="切换巩固模式"
          title={`${activeConsolidation.label}：${activeConsolidation.hint}（点击切换）`}
          onClick={handleCycleConsolidation}
        >
          <span className={styles.retentionDot} aria-hidden="true" />
          <span>{activeConsolidation.shortLabel}</span>
        </button>
        <button
          type="button"
          className={styles.retentionBtn}
          aria-label="切换目标记忆率"
          title={`${activePreset.label}：${activePreset.hint}（点击切换）`}
          onClick={handleCycleRetention}
        >
          <span className={styles.retentionDot} aria-hidden="true" />
          <span>记忆率 {activePreset.shortLabel}</span>
        </button>
      </div>
    </div>
  );
}
