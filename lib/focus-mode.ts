export const FOCUS_MODE_CHANGE_EVENT = "lexi-focus-mode-change";

let focusModeEnabled = false;
const listeners = new Set<() => void>();

function syncDocumentFocusMode(enabled: boolean): void {
  if (typeof document === "undefined" || !document.documentElement?.dataset) return;
  if (enabled) {
    document.documentElement.dataset.focusMode = "true";
  } else {
    delete document.documentElement.dataset.focusMode;
  }
}

/** Reads the current session-only focus mode state. */
export function readFocusMode(): boolean {
  return focusModeEnabled;
}

/** Updates focus mode state, syncs `document.documentElement.dataset.focusMode`, and notifies listeners. */
export function setFocusMode(enabled: boolean): void {
  focusModeEnabled = Boolean(enabled);
  syncDocumentFocusMode(focusModeEnabled);
  for (const listener of listeners) {
    listener();
  }
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof Event === "function") {
      window.dispatchEvent(new Event(FOCUS_MODE_CHANGE_EVENT));
    }
  } catch {
    // Ignore event dispatch failures in constrained contexts
  }
}

/** Toggles focus mode and returns the updated state. */
export function toggleFocusMode(): boolean {
  const next = !focusModeEnabled;
  setFocusMode(next);
  return next;
}

/** Subscribes to focus mode changes and returns an unsubscribe function. */
export function subscribeFocusMode(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
