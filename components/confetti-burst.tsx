"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import styles from "./confetti-burst.module.css";

type ConfettiPiece = {
  x: string;
  dx: string;
  delay: string;
  duration: string;
  rot: string;
  color: string;
  w: string;
  h: string;
};

type ConfettiStyle = CSSProperties & Record<`--${string}`, string>;

const COLORS = ["#1c6b4d", "#47b383", "#e6a952", "#5a9bd5", "#e58b73"] as const;

const CONFETTI_PIECES: readonly ConfettiPiece[] = Array.from({ length: 24 }, (_, idx) => {
  const xPct = 6 + ((idx * 37) % 88);
  const driftPx = ((idx % 7) - 3) * 22;
  const delayMs = (idx % 6) * 40;
  const durationMs = 1180 + (idx % 5) * 85;
  const rotationDeg = (idx % 2 === 0 ? 1 : -1) * (320 + (idx % 5) * 85);
  const widthPx = 6 + (idx % 4);
  const heightPx = idx % 3 === 0 ? 7 : 10 + (idx % 4);

  return {
    x: `${xPct}%`,
    dx: `${driftPx}px`,
    delay: `${delayMs}ms`,
    duration: `${durationMs}ms`,
    rot: `${rotationDeg}deg`,
    color: COLORS[idx % COLORS.length],
    w: `${widthPx}px`,
    h: `${heightPx}px`,
  };
});

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  if (!media?.addEventListener) return () => {};
  media.addEventListener("change", callback);
  return () => media.removeEventListener?.("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return document.documentElement.hasAttribute("data-quiet") || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function getServerReducedMotionSnapshot(): boolean {
  return true;
}

function ConfettiOverlay() {
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCleared(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, []);

  if (cleared) return null;

  return (
    <div className={styles.overlay} aria-hidden="true">
      {CONFETTI_PIECES.map((piece, idx) => {
        const style: ConfettiStyle = {
          "--x": piece.x,
          "--dx": piece.dx,
          "--delay": piece.delay,
          "--duration": piece.duration,
          "--rot": piece.rot,
          "--color": piece.color,
          "--w": piece.w,
          "--h": piece.h,
        };
        return <span key={idx} className={styles.piece} style={style} />;
      })}
    </div>
  );
}

/** Deterministic pure-CSS celebratory confetti overlay that clears after 1800ms. */
export function ConfettiBurst({ active }: { active: boolean }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );

  if (!active || reducedMotion) return null;
  return <ConfettiOverlay />;
}
