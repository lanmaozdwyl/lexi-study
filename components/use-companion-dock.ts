"use client";

import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { dockPosition, type Point } from "@/lib/companion-layout";
import { saveCompanionState, type CompanionState } from "@/lib/companion-personas";

type Drag = { id: number; origin: Point; start: Point; moved: boolean };
const canMove = () => !document.documentElement.hasAttribute("data-quiet") && window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

function readingLane(anchor?: HTMLElement) {
  const frame = anchor?.closest(".study-page")?.getBoundingClientRect();
  if (!frame?.width) return;
  return {
    left: frame.left,
    right: frame.right,
    sidebar: document.querySelector(".sidebar")?.getBoundingClientRect().right ?? 0,
    topbar: document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0,
  };
}

function place(element: HTMLElement, point: Point | null, anchor?: HTMLElement) {
  if (!point) {
    delete element.dataset.positioned;
    delete element.dataset.left;
    for (const side of ["left", "right", "top", "bottom"]) element.style.removeProperty(side);
    return;
  }
  element.dataset.positioned = "true";
  const { x, y } = dockPosition(point, viewport(), element.offsetWidth, readingLane(anchor));
  element.toggleAttribute("data-left", x + element.offsetWidth / 2 < window.innerWidth / 2);
  Object.assign(element.style, { left: x + "px", top: y + "px", bottom: "auto", right: "auto" });
}

export function useCompanionDock(state: CompanionState, inline: boolean, anchor?: HTMLElement) {
  const dockRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const { locked, position } = state;

  // Project a saved location into the available margin without replacing it
  // when the user resizes the window, enters focus mode or leaves the study page.
  useLayoutEffect(() => {
    const el = dockRef.current;
    if (inline || !el) return;
    const room = anchor?.closest(".study-page");
    const fit = () => { if (!drag.current) place(el, position, anchor); };
    fit();
    const observer = room && typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    if (room) observer?.observe(room);
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
      drag.current = null;
    };
  }, [inline, position, anchor]);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    const el = dockRef.current;
    if (!event.isPrimary || event.button !== 0) return;
    moved.current = false;
    if (!el || locked) return;
    const rect = el.getBoundingClientRect();
    for (const animation of el.getAnimations()) animation.cancel();
    drag.current = {
      id: event.pointerId, start: { x: event.clientX, y: event.clientY },
      origin: { x: rect.left, y: rect.top }, moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function resetGaze() {
    dockRef.current?.style.removeProperty("--look-x");
    dockRef.current?.style.removeProperty("--look-y");
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const tracking = drag.current;
    const el = dockRef.current;
    if (!el) return;
    if (!tracking && event.pointerType === "mouse" && canMove()) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--look-x", ((event.clientX - r.left) / r.width - .5) * 7 + "px");
      el.style.setProperty("--look-y", ((event.clientY - r.top) / r.height - .5) * 5 + "px");
      return;
    }
    if (tracking?.id !== event.pointerId) return;
    const dx = event.clientX - tracking.start.x;
    const dy = event.clientY - tracking.start.y;
    if (!tracking.moved && Math.hypot(dx, dy) <= 5) return;
    tracking.moved = true;
    el.dataset.dragging = "true";
    el.style.setProperty("--bank", Math.max(-9, Math.min(9, dx / 8)) + "deg");
    place(el, { x: tracking.origin.x + dx, y: tracking.origin.y + dy });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const tracking = drag.current;
    const el = dockRef.current;
    if (!el || tracking?.id !== event.pointerId) return;
    drag.current = null;
    resetGaze();
    moved.current = tracking.moved;
    delete el.dataset.dragging;
    el.style.removeProperty("--bank");
    if (!tracking.moved || event.type !== "pointerup") {
      place(el, position, anchor);
      return;
    }
    const rect = el.getBoundingClientRect();
    const dest = dockPosition({ x: rect.x, y: rect.y }, viewport(), rect.width, readingLane(anchor));
    const dx = rect.x - dest.x, dy = rect.y - dest.y;
    saveCompanionState({ position: dest });
    if ((dx || dy) && canMove()) {
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }],
        { duration: 260, easing: "cubic-bezier(.19,1,.32,1)" });
    }
  }

  return {
    dockRef,
    moved,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerLeave: resetGaze,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
    },
  };
}
