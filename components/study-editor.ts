// React callback ref for the spelling form and the note editor inside a study card.
// A phone keyboard may shrink just the visible window, leaving the page and
// fixed navigation at their original height.
export function keepStudyEditorVisible(group: HTMLElement | null) {
  const room = group?.closest<HTMLElement>(".study-page");
  const field = group?.querySelector("input, textarea");
  if (!room || !group || !field) return;
  return followEditor(room, group, field);
}

// A folio has many word slots. Observe just the active editor, without touching
// its value, composition, focus timers or selection.
export function keepFolioEditorVisible(room: HTMLElement | null) {
  if (!room) return;
  // At the top of a short landscape page there may be no more room to
  // scroll up. Reserve the panned viewport edge until the keyboard retracts.
  const viewport = window.visualViewport;
  const inset = () => {
    if (viewport && Math.abs(viewport.scale - 1) < 0.02 && viewport.offsetTop > 0) {
      room.style.setProperty("--folio-inset", Math.ceil(viewport.offsetTop) + "px");
    } else {
      room.style.removeProperty("--folio-inset");
    }
  };
  inset();
  viewport?.addEventListener("resize", inset);
  viewport?.addEventListener("scroll", inset);
  let stop: (() => void) | undefined;
  const clear = () => { stop?.(); stop = undefined; };
  const enter = (event: FocusEvent) => {
    clear();
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || field.closest("dialog")) return;
    stop = followEditor(room, field.form ?? field, field);
  };
  room.addEventListener("focusin", enter);
  room.addEventListener("focusout", clear);
  return () => {
    viewport?.removeEventListener("resize", inset);
    viewport?.removeEventListener("scroll", inset);
    room.style.removeProperty("--folio-inset");
    room.removeEventListener("focusin", enter);
    room.removeEventListener("focusout", clear);
    clear();
  };
}

function followEditor(room: HTMLElement, group: HTMLElement, field: Element) {
  const viewport = window.visualViewport;
  let frame = 0;
  let lastTop = 0;

  const reset = () => {
    room.style.removeProperty("--editor-space");
    room.style.removeProperty("--lookup-room");
    room.removeAttribute("data-writing");
  };

  const fit = () => {
    if (document.activeElement !== field || !field.getClientRects().length) {
      reset();
      return;
    }
    // Let the reader pan a deliberately zoomed page.
    if (viewport && Math.abs(viewport.scale - 1) > 0.02) return;
    lastTop = viewport?.offsetTop ?? 0;
    const height = viewport?.height ?? window.innerHeight;
    const edge = lastTop + height;
    room.setAttribute("data-writing", height < 290 ? "short" : "");
    room.style.setProperty("--editor-space", Math.max(0, window.innerHeight - edge) + "px");

    const header = document.querySelector(".topbar");
    const top = 8 + Math.max(lastTop, header && getComputedStyle(header).position === "sticky"
      ? header.getBoundingClientRect().bottom : 0);
    let bottom = edge;
    for (const bar of [document.querySelector(".mobile-nav"), room.querySelector(".question-footer")]) {
      if (!bar || !bar.getClientRects().length || getComputedStyle(bar).position === "static") continue;
      bottom = Math.min(bottom, bar.getBoundingClientRect().top);
    }
    bottom -= 8;

    const fieldTop = field.getBoundingClientRect().top;
    const hintId = field.getAttribute("aria-describedby");
    const hint = hintId && document.getElementById(hintId);
    let start = hint ? Math.min(fieldTop, hint.getBoundingClientRect().top) : fieldTop;
    let end = group.getBoundingClientRect().bottom;
    if (end - start > bottom - top) {
      // In a very short window prefer the input and its submit button.
      end = (group.querySelector("button") ?? field).getBoundingClientRect().bottom;
    }
    if (end - start > bottom - top) start = fieldTop;
    if (field.hasAttribute("data-folio-lookup")) {
      const extra = Math.max(0, Math.min(290, bottom - top - field.getBoundingClientRect().height - 8));
      room.style.setProperty("--lookup-room", extra + "px");
      end += extra + 8;
    }
    // In landscape the example is beside the form. Use the spare space
    // to show as much of it as possible without pushing the input offscreen.
    const example = hint && height < 290 && group.parentElement?.querySelector(".sentence-box");
    if (example) end = Math.max(end, example.getBoundingClientRect().bottom);
    const delta = Math.min(start - top, Math.max(0, end - bottom));
    if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
  };
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  };
  const pan = () => {
    if (viewport && viewport.offsetTop !== lastTop) schedule();
  };

  // Recheck when a hint or feedback changes height, not on each keystroke
  // or normal page scroll. A user can still scroll back to the example.
  if (document.activeElement === field) schedule();
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
  observer?.observe(group);
  field.addEventListener("focus", schedule);
  field.addEventListener("blur", schedule);
  window.addEventListener("resize", schedule);
  viewport?.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", pan);
  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    field.removeEventListener("focus", schedule);
    field.removeEventListener("blur", schedule);
    window.removeEventListener("resize", schedule);
    viewport?.removeEventListener("resize", schedule);
    viewport?.removeEventListener("scroll", pan);
    reset();
  };
}
