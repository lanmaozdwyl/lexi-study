"use client";

import { createContext, useContext, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import type { StudyCompanionMood } from "./study-companion";

export type StudySlot = { element: HTMLSpanElement; tools: HTMLSpanElement; mood: StudyCompanionMood; combo: number };
export const HomeSlotContext = createContext<Dispatch<SetStateAction<HTMLSpanElement | null>> | null>(null);

export function HomeCompanionAnchor() {
  const setSlot = useContext(HomeSlotContext);
  const anchor = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = anchor.current;
    if (!setSlot || !element) return;
    setSlot(element);
    return () => setSlot(current => current === element ? null : current);
  }, [setSlot]);
  return <span ref={anchor} data-companion-slot="home" />;
}

export const StudySlotContext = createContext<Dispatch<SetStateAction<StudySlot | null>> | null>(null);

export function StudyCompanionAnchor({ mood, combo }: Pick<StudySlot, "mood" | "combo">) {
  const anchor = useRef<HTMLSpanElement>(null);
  const utilities = useRef<HTMLSpanElement>(null);
  const setSlot = useContext(StudySlotContext);

  // Next may keep inactive study routes mounted but hidden. Layout effects
  // detach on hide and run on reveal, even when the DOM node is reused.
  useLayoutEffect(() => {
    const element = anchor.current;
    const tools = utilities.current;
    if (!setSlot || !element || !tools) return;
    setSlot({ element, tools, mood, combo });
    return () => setSlot(current => current?.element === element ? null : current);
  }, [setSlot, mood, combo]);

  return (
    <>
      <span ref={utilities} data-study-tools="" />
      <span ref={anchor} data-companion-slot="study" className="study-companion-anchor" />
    </>
  );
}
