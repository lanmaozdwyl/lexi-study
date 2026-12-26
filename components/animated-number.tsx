"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { interpolateNumber } from "@/lib/number-motion";

export interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  formatter?: (n: number) => string;
  className?: string;
}

function subscribeAnimationCapability(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-quiet"] });
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", onChange);
    return () => { observer.disconnect(); media.removeEventListener("change", onChange); };
  }
  if (typeof media.addListener === "function") {
    media.addListener(onChange);
    return () => { observer.disconnect(); media.removeListener(onChange); };
  }
  return () => observer.disconnect();
}

function getCanAnimateSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  if (document.documentElement.hasAttribute("data-quiet") || typeof window.requestAnimationFrame !== "function") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return false;
  return true;
}

function getCanAnimateServerSnapshot(): boolean {
  return false;
}

function formatDisplayValue(value: number, formatter?: (n: number) => string): string {
  return formatter ? formatter(value) : String(value);
}

/**
 * Smoothly counts integer values via `requestAnimationFrame` + `easeOutExpo`,
 * while staying SSR/hydration-safe and respecting `prefers-reduced-motion`.
 */
export function AnimatedNumber({
  value,
  durationMs = 500,
  formatter,
  className,
}: AnimatedNumberProps) {
  const canAnimate = useSyncExternalStore(
    subscribeAnimationCapability,
    getCanAnimateSnapshot,
    getCanAnimateServerSnapshot,
  );
  const shouldAnimate = canAnimate && durationMs > 0 && Number.isFinite(value);
  const initialValue = shouldAnimate && value > 0 ? 0 : value;
  const [displayValue, setDisplayValue] = useState<number>(initialValue);
  const shownValueRef = useRef<number>(initialValue);

  useEffect(() => {
    if (!shouldAnimate) {
      shownValueRef.current = value;
      return;
    }

    const from = shownValueRef.current;
    let frameId = 0;

    if (from === value) {
      frameId = window.requestAnimationFrame(() => {
        setDisplayValue((prev) => (prev === value ? prev : value));
      });
      return () => {
        window.cancelAnimationFrame(frameId);
      };
    }

    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      const next = progress >= 1 ? value : interpolateNumber(from, value, progress);
      shownValueRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [value, durationMs, shouldAnimate]);

  const renderedValue = shouldAnimate ? displayValue : value;

  return (
    <span className={className} suppressHydrationWarning>
      {formatDisplayValue(renderedValue, formatter)}
    </span>
  );
}
