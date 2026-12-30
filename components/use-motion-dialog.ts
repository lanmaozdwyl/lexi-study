"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type SyntheticEvent } from "react";

function outsidePanel(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

// Keep the native top layer and background inert until the actual CSS exit
// animation finishes. With reduced motion there's nothing to wait for.
export function useMotionDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const opener = document.activeElement;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    pressedOutside.current = false;
    panel.showModal();
    root.style.overflow = "hidden";

    return () => {
      panel.close();
      delete panel.dataset.closing;
      root.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  function dismiss() {
    const panel = ref.current;
    if (!panel?.open || panel.dataset.closing) return;
    panel.dataset.closing = "true";
    const exit = panel.getAnimations?.().find((animation) => "animationName" in animation);
    if (!exit) {
      onClose();
      return;
    }
    const finish = () => {
      if (panel.open && panel.dataset.closing && ref.current === panel) onClose();
    };
    void exit.finished.then(finish, finish);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    // Study shortcuts (Space, numbers, Enter) must stay inside this panel.
    event.stopPropagation();
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("a[href],button:enabled,input:enabled,select:enabled,textarea:enabled,[tabindex]"),
    ).filter((node) => node.tabIndex >= 0 && node.getClientRects().length);
    const first = controls.at(0);
    const last = controls.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  const dialogProps = {
    ref,
    onKeyDown,
    onCancel(event: SyntheticEvent<HTMLDialogElement>) {
      event.preventDefault();
      dismiss();
    },
    onPointerDown(event: MouseEvent<HTMLDialogElement>) {
      pressedOutside.current = outsidePanel(event);
    },
    onClick(event: MouseEvent<HTMLDialogElement>) {
      if (pressedOutside.current && outsidePanel(event)) dismiss();
      pressedOutside.current = false;
    },
  };

  return { dialogProps, dismiss };
}
