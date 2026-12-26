"use client";

import { createContext, useContext, useLayoutEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { StudyCompanionMood } from "./study-companion";

export type StudySlot = { element: HTMLSpanElement; tools: HTMLSpanElement; inline?: boolean; mood: StudyCompanionMood; combo: number };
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

// A reading folio can place the portrait beside its note while keeping the tools in the header.
export function StudyCompanionAnchor({ mood, combo, toolbar }: Pick<StudySlot, "mood" | "combo"> & {
  toolbar?: RefObject<HTMLSpanElement | null>;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const utilities = useRef<HTMLSpanElement>(null);
  const setSlot = useContext(StudySlotContext);

  // Next may keep inactive study routes mounted but hidden. Layout effects
  // detach on hide and run on reveal, even when the DOM node is reused.
  useLayoutEffect(() => {
    const element = anchor.current;
    const tools = (toolbar ?? utilities).current;
    if (!setSlot || !element || !tools) return;
    setSlot({ element, tools, mood, combo, inline: !!toolbar });
    return () => setSlot(current => current?.element === element ? null : current);
  }, [setSlot, mood, combo, toolbar]);

  return (
    <>
      {!toolbar && <span ref={utilities} data-study-tools="" />}
      <span ref={anchor} data-companion-slot="study" className="study-companion-anchor" />
    </>
  );
}
