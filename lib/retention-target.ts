export type RetentionTarget = "relaxed" | "standard" | "intensive";

export const RETENTION_STORAGE_KEY = "lexi-retention-target-v1";
export const RETENTION_CHANGE_EVENT = "lexi-retention-target-change";

export const RETENTION_PRESETS: readonly {
  id: RetentionTarget;
  label: string;
  shortLabel: string;
  percent: number;
  factor: number;
  hint: string;
}[] = [
  { id: "relaxed", label: "轻松 85%", shortLabel: "85%", percent: 85, factor: 1.25, hint: "间隔略长，适合日常减负泛背" },
  { id: "standard", label: "标准 90%", shortLabel: "90%", percent: 90, factor: 1.0, hint: "默认均衡节奏，兼顾记忆保持与题量" },
  { id: "intensive", label: "强化 95%", shortLabel: "95%", percent: 95, factor: 0.78, hint: "考前高密度巩固，缩短复习间隔" },
];

function isRetentionTarget(value: unknown): value is RetentionTarget {
  return value === "relaxed" || value === "standard" || value === "intensive";
}

/** Reads the persisted target memory retention preset (SSR-safe, defaults to "standard"). */
export function readRetentionTarget(): RetentionTarget {
  if (typeof window === "undefined") return "standard";
  try {
    const storage = window.localStorage;
    const value = storage && typeof storage.getItem === "function" ? storage.getItem(RETENTION_STORAGE_KEY) : null;
    if (isRetentionTarget(value)) {
      return value;
    }
  } catch {
    // Ignore blocked storage contexts
  }
  return "standard";
}

/** Persists the target memory retention preset and notifies same-tab subscribers. */
export function saveRetentionTarget(target: RetentionTarget): void {
  if (typeof window === "undefined") return;
  const normalized: RetentionTarget = isRetentionTarget(target) ? target : "standard";
  try {
    const storage = window.localStorage;
    if (storage && typeof storage.setItem === "function") {
      storage.setItem(RETENTION_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore blocked storage contexts
  }
  try {
    if (typeof window.dispatchEvent === "function" && typeof Event === "function") {
      window.dispatchEvent(new Event(RETENTION_CHANGE_EVENT));
    }
  } catch {
    // Ignore event dispatch failures in constrained contexts
  }
}

/** Subscribes to retention target changes across same-tab and storage events. */
export function subscribeRetentionTarget(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (!event || !event.key || event.key === RETENTION_STORAGE_KEY) {
      callback();
    }
  };
  try {
    if (typeof window.addEventListener === "function") {
      window.addEventListener(RETENTION_CHANGE_EVENT, callback);
      window.addEventListener("storage", handleStorage);
    }
  } catch {
    return () => {};
  }
  return () => {
    try {
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener(RETENTION_CHANGE_EVENT, callback);
        window.removeEventListener("storage", handleStorage);
      }
    } catch {
      // Ignore listener cleanup errors in constrained contexts
    }
  };
}

/** Returns the interval scaling factor for the given or stored retention target preset. */
export function getRetentionFactor(target?: RetentionTarget): number {
  const resolved = target ?? readRetentionTarget();
  const preset = RETENTION_PRESETS.find((item) => item.id === resolved);
  return preset ? preset.factor : 1.0;
}
