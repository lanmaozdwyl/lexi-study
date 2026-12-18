"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  applyThemePreference,
  resolveEffectiveTheme,
} from "@/lib/theme";
import styles from "./theme-toggle.module.css";

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === THEME_STORAGE_KEY) callback();
  };

  window.addEventListener(THEME_CHANGE_EVENT, callback);
  window.addEventListener("storage", handleStorage);

  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  if (media) {
    media.addEventListener("change", callback);
  }

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
    if (media) {
      media.removeEventListener("change", callback);
    }
  };
}

function getThemeSnapshot(): "light" | "dark" {
  return resolveEffectiveTheme();
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function ThemeToggle() {
  const effectiveTheme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const isDark = effectiveTheme === "dark";

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label="切换深浅色主题"
      aria-pressed={isDark}
      title={isDark ? "当前为深色主题，点击切换到浅色" : "当前为浅色主题，点击切换到深色"}
      onClick={() => applyThemePreference(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
      <span className={styles.label}>{isDark ? "浅色" : "深色"}</span>
    </button>
  );
}
