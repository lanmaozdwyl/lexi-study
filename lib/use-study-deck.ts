"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_STUDY_DECK_SETTINGS,
  readStudyDeckSettings,
  subscribeStudyDeck,
  type StudyDeckSettings,
} from "./study-deck.ts";

export function useStudyDeckSettings(): StudyDeckSettings {
  return useSyncExternalStore(
    subscribeStudyDeck,
    readStudyDeckSettings,
    () => DEFAULT_STUDY_DECK_SETTINGS,
  );
}
