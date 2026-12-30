"use client";

import { useEffect, useState } from "react";
import { parseBookMembership, type BookMembership } from "./book-coverage.ts";
import { cachedLexiconPart, fetchLexiconJson } from "./public-lexicon.ts";

// Only the public index is cached. Personal counts are derived from the live
// progress snapshot, never shared across account changes.
const read = cachedLexiconPart(async path => {
  const payload = await fetchLexiconJson<unknown>(path, value => typeof value === "object", "暂时无法获取词书索引。");
  return parseBookMembership(payload);
});

export function useBookMembership(enabled: boolean) {
  const [index, setIndex] = useState<BookMembership>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled || index) return;
    let active = true;
    void read("/catalog/membership.json").then(
      data => { if (active) { setIndex(data); setError(false); } },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [attempt, enabled, index]);

  function retry() {
    setError(false);
    setAttempt(prev => prev + 1);
  }

  return { index, error: enabled && error, retry };
}
