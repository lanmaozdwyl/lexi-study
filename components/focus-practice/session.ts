import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { PracticeRound } from "@/lib/focus-practice";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";

// The offline page can revoke access before the next account refresh.
function subscribe(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
}

export function readableOwner() {
  try { return localStorage.getItem(ACTIVE_KEY) ? offlineOwner() : "guest"; }
  catch { return "guest"; }
}

export function usePracticeOwner() {
  return useSyncExternalStore(subscribe, readableOwner, () => null);
}

type Session = { initial: PracticeRound; books: string[] };

export function usePracticeSession(bookIds: string[]) {
  const [session, setSession] = useState<Session | null>(null);

  // Cache Components hides routes instead of unmounting them. Never restore an
  // old exercise after navigation, even if the same account comes back.
  useLayoutEffect(() => {
    const clear = () => setSession(null);
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  // A newly added or restored book can supply distractors on a selected
  // retry. Keep watching that book too, without resetting Training on import.
  const invalidated = session?.books.some(id => !bookIds.includes(id));
  if (session && !invalidated && bookIds.length > session.books.length) {
    setSession({ ...session, books: bookIds });
  }
  return {
    initial: session?.initial,
    invalidated,
    start: (initial: PracticeRound) => setSession({ initial, books: bookIds }),
    end: () => setSession(null),
  };
}
