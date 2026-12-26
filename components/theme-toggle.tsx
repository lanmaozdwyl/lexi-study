"use client";

import { useEffect, useId, useState } from "react";
import { MoonStar, Sun, X } from "lucide-react";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import {
  CLOCK_KEY, TURN_EVENT, paintAppearance, readAppearance, saveAppearance, validClock, type Appearance,
} from "@/lib/day-night";
import { useMotionDialog } from "./use-motion-dialog";
import { StudyCompanion } from "./study-companion";
import styles from "./theme-toggle.module.css";

// A time boundary may change the palette, never the mounted question or draft.
function useAppearanceClock() {
  useEffect(() => {
    function sync(newTurn = false) {
      if (document.hidden || document.querySelector("dialog[open]")) return;
      if (!newTurn && document.querySelector(".main-column[data-studying] .question-card")) return;
      if (!newTurn && document.activeElement?.matches("textarea, input, [contenteditable=true]")) return;
      paintAppearance(readAppearance());
    }
    const tick = () => sync();
    const turn = () => sync(true);
    const storage = (event: StorageEvent) => {
      if (!event.key || [CLOCK_KEY, THEME_STORAGE_KEY].includes(event.key)) tick();
    };
    const afterClose = () => requestAnimationFrame(tick);
    let timer: number;
    function schedule() {
      tick();
      timer = window.setTimeout(schedule, 60_000 - Date.now() % 60_000 + 20);
    }
    schedule();
    window.addEventListener("pageshow", tick);
    window.addEventListener("storage", storage);
    window.addEventListener(TURN_EVENT, turn);
    document.addEventListener("visibilitychange", tick);
    document.addEventListener("close", afterClose, true);
    document.addEventListener("focusout", afterClose);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("storage", storage);
      window.removeEventListener(TURN_EVENT, turn);
      document.removeEventListener("visibilitychange", tick);
      document.removeEventListener("close", afterClose, true);
      document.removeEventListener("focusout", afterClose);
    };
  }, []);
}

const choices = [["auto", "自动"], ["light", "固定白天"], ["dark", "固定夜晚"]] as const;

export function ThemeToggle() {
  useAppearanceClock();
  const [draft, setDraft] = useState<Appearance | null>(null);
  const [notice, setNotice] = useState("");
  const id = useId();
  const { dialogProps, dismiss } = useMotionDialog(Boolean(draft), () => setDraft(null));
  return (
    <>
      <div className={styles.controls}>
        <button className={styles.quick} type="button" aria-label="切换深浅色主题" title="切换深浅色主题"
          onClick={() => saveAppearance({ ...readAppearance(), mode: document.documentElement.dataset.theme === "dark" ? "light" : "dark" })}>
          <Sun size={18} className={styles.sun} aria-hidden />
          <MoonStar size={18} className={styles.moon} aria-hidden />
        </button>
        <button className={styles.toggle} type="button" aria-label="日夜模式" title="小舟的日夜"
        aria-haspopup="dialog" aria-expanded={!!draft}
        onClick={() => { setNotice(""); setDraft(readAppearance()); }}>
          日夜
        </button>
      </div>
      {draft && (
        <dialog {...dialogProps} className={styles.panel} aria-labelledby={id}>
          <form onSubmit={event => {
            event.preventDefault();
            if (!validClock(draft)) {
              setNotice("请选择两个不同的开始时间。");
              return;
            }
            if (saveAppearance(draft)) dismiss();
            else setNotice("已应用到当前页面。浏览器无法保存，刷新后会恢复。");
          }}>
            <header>
              <h2 id={id}>小舟的日夜</h2>
              <button type="button" aria-label="关闭日夜设置" onClick={dismiss}><X size={20} /></button>
            </header>
            <div className={styles.portraits}>
              <div><StudyCompanion mood="idle" size="lg" variant="light" />薄荷船长</div>
              <div><StudyCompanion mood="idle" size="lg" variant="dark" />星灯水母</div>
            </div>
            <div className={styles.modes} role="group" aria-label="外观时段">
              {choices.map(([mode, label]) => (
                <button type="button" key={mode} aria-pressed={draft.mode === mode}
                  onClick={() => setDraft({ ...draft, mode })}>{label}</button>
              ))}
            </div>
            <div className={styles.times}>
              {(["day", "night"] as const).map(key => (
                <label key={key}>{key === "day" ? "白天开始" : "夜晚开始"}
                  <input type="time" required value={draft[key]} disabled={draft.mode !== "auto"}
                    onChange={e => { setNotice(""); setDraft({ ...draft, [key]: e.target.value }); }} />
                </label>
              ))}
            </div>
            <label className={styles.motion}>
              减少动态效果
              <input type="checkbox" role="switch" checked={draft.quiet}
                onChange={e => setDraft({ ...draft, quiet: e.target.checked })} />
            </label>
            {notice && <p role="alert">{notice}</p>}
            <button type="submit" className={styles.save}>完成</button>
          </form>
        </dialog>
      )}
    </>
  );
}
