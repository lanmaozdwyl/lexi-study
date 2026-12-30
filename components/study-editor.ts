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
    // Word slots have no form. Include corrections and the final action row
    // when they fit above the keyboard. Free writing still uses its own form.
    stop = followEditor(room, field.form ?? field.closest<HTMLElement>("[data-folio-compose]") ?? field, field);
  };
  const keepTapTarget = (event: MouseEvent) => {
    // Blurring an editor removes the keyboard inset. On a panned phone the
    // button can move out from under the tap between mousedown and click.
    if (!stop || event.button !== 0 || !viewport || viewport.height >= window.innerHeight ||
        Math.abs(viewport.scale - 1) > 0.02 || !(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button && !button.closest("dialog")) event.preventDefault();
  };
  room.addEventListener("focusin", enter);
  room.addEventListener("focusout", clear);
  room.addEventListener("mousedown", keepTapTarget);
  return () => {
    viewport?.removeEventListener("resize", inset);
    viewport?.removeEventListener("scroll", inset);
    room.style.removeProperty("--folio-inset");
    room.removeEventListener("focusin", enter);
    room.removeEventListener("focusout", clear);
    room.removeEventListener("mousedown", keepTapTarget);
    clear();
  };
}

function readingWindow(start: number, edge: number, footer?: Element | null) {
  const header = document.querySelector(".topbar");
  const top = 8 + Math.max(start, header && getComputedStyle(header).position === "sticky"
    ? header.getBoundingClientRect().bottom : 0);
  let bottom = edge;
  for (const bar of [document.querySelector(".mobile-nav"), footer]) {
    if (!bar || !bar.getClientRects().length || getComputedStyle(bar).position === "static") continue;
    bottom = Math.min(bottom, bar.getBoundingClientRect().top);
  }
  return { top, bottom: bottom - 8 };
}

// Run once for a new task or correction. Leave manual scrolling and focus
// (especially the deferred, IME-aware first slot focus) to the learner.
export function revealFolioBlock(block: HTMLElement | null, newWord = false) {
  const viewport = window.visualViewport;
  if (!block?.getClientRects().length || document.querySelector("dialog[open]") ||
      (viewport && Math.abs(viewport.scale - 1) > 0.02)) return;
  if (newWord) {
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const start = viewport?.offsetTop ?? 0;
  const { top, bottom } = readingWindow(start, start + (viewport?.height ?? window.innerHeight));
  const rect = block.getBoundingClientRect();
  // If the entire passage cannot fit, keep its first line in view.
  const delta = Math.min(rect.top - top, Math.max(0, rect.bottom - bottom));
  if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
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

    const { top, bottom } = readingWindow(lastTop, edge, room.querySelector(".question-footer"));

    const { top: fieldTop, bottom: fieldBottom } = field.getBoundingClientRect();
    const hintId = field.getAttribute("aria-describedby");
    const hint = hintId && document.getElementById(hintId);
    let start = hint ? Math.min(fieldTop, hint.getBoundingClientRect().top) : fieldTop;
    let end = group.getBoundingClientRect().bottom;
    if (end - start > bottom - top) {
      // In a very short window prefer the input and its submit button.
      // A toolbar can precede the active slot. Never scroll to it instead.
      end = Math.max(fieldBottom, group.querySelector("button")?.getBoundingClientRect().bottom ?? fieldBottom);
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
