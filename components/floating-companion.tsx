"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Lock, RotateCcw, Sparkles, Unlock, X } from "lucide-react";
import { isByokConfigured, readByokConfig, subscribeByokConfig } from "@/lib/byok-ai";
import { answerCompanionQuestion, type CompanionMessage } from "@/lib/companion-ask";
import {
  COMPANION_NAME,
  saveCompanionState,
  useCompanionContext,
  useCompanionState,
} from "@/lib/companion-personas";
import type { StudySlot } from "./companion-slot";
import { StudyCompanion } from "./study-companion";
import { useMotionDialog } from "./use-motion-dialog";
import styles from "./floating-companion.module.css";

const QUICK_CHIPS = ["怎么记词根", "常用搭配", "看更多例句", "易混词辨析"] as const;
const MOBILE_QUERY = "(max-width: 820px)";
const WIDE_QUERY = "(min-width: 1200px)";
const DOCK_SIZE = 88;
const INSET = 12;

function subscribeLayout(notify: () => void) {
  const queries = [window.matchMedia(MOBILE_QUERY), window.matchMedia(WIDE_QUERY)];
  for (const query of queries) query.addEventListener("change", notify);
  return () => {
    for (const query of queries) query.removeEventListener("change", notify);
  };
}

function readLayout() {
  if (window.matchMedia(MOBILE_QUERY).matches) return "mobile";
  return window.matchMedia(WIDE_QUERY).matches ? "wide" : "compact";
}

function clampPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  const edge = DOCK_SIZE + INSET;
  return {
    x: Math.max(INSET, Math.min(window.innerWidth - edge, Math.round(x))),
    y: Math.max(INSET, Math.min(window.innerHeight - edge, Math.round(y))),
  };
}

export function FloatingCompanion({ studySlot, mobileSlot }: {
  studySlot: StudySlot | null;
  mobileSlot: HTMLDivElement | null;
}) {
  const layout = useSyncExternalStore(subscribeLayout, readLayout, () => undefined);
  const mobile = layout === "mobile";
  const slot = studySlot && layout !== "wide" ? studySlot.element : mobile ? mobileSlot : null;
  const mood = studySlot?.mood ?? "idle";
  const state = useCompanionState();
  const context = useCompanionContext();
  const aiReady = useSyncExternalStore(
    subscribeByokConfig,
    () => isByokConfigured(readByokConfig()),
    () => false,
  );
  const [open, setOpen] = useState(false);
  const { dialogProps, dismiss } = useMotionDialog(open, () => setOpen(false));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const msgSeqRef = useRef(0);

  useLayoutEffect(() => {
    const panel = scrollRef.current?.closest("dialog");
    if (!open || !panel) return;
    // Soft keyboards can resize only the visual viewport. Keep both edges of
    // the dialog above the keyboard even when the browser pans a focused input.
    const viewport = window.visualViewport;
    const fit = () => {
      const height = Math.floor(viewport?.height ?? window.innerHeight);
      const offset = Math.max(0, window.innerHeight - height - (viewport?.offsetTop ?? 0));
      panel.style.setProperty("--chat-height", height + "px");
      panel.style.setProperty("--chat-lift", offset + "px");
      panel.toggleAttribute("data-compact", height <= 560);
      panel.toggleAttribute("data-short", height < 300);
      panel.toggleAttribute("data-tiny", height < 235);
    };
    fit();
    window.addEventListener("resize", fit);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("resize", fit);
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [open]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const latest = el?.lastElementChild;
    if (!open || !el || !(latest instanceof HTMLElement)) return;
    // Reflow can move the first line of a long answer on rotation.
    const reveal = () => { el.scrollTop = Math.max(0, latest.offsetTop - 8); };
    reveal();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(reveal) : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [messages, loading, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (layout === undefined || (mobile && !slot)) return null;

  const activePos = dragPos ?? state.position;

  async function ask(questionText: string) {
    const q = questionText.trim();
    if (!q || loading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userId = `u-${++msgSeqRef.current}`;
    const userMsg: CompanionMessage = {
      id: userId,
      role: "user",
      text: q,
    };
    const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const result = await answerCompanionQuestion(q, context, history, controller.signal);
      if (controller.signal.aborted) return;
      const assistantId = `a-${++msgSeqRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          text: result.reply,
          mode: result.mode,
          links: result.links,
          note: result.note,
        },
      ]);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
      }
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(input);
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (slot || state.locked || event.button !== 0 || !event.isPrimary) return;
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (drag.moved) {
      setDragPos(clampPosition(drag.origX + dx, drag.origY + dy));
    }
  }

  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.moved) {
      saveCompanionState({
        position: clampPosition(drag.origX + event.clientX - drag.startX, drag.origY + event.clientY - drag.startY),
      });
      setDragPos(null);
      event.preventDefault();
    } else {
      setDragPos(null);
      setOpen(true);
    }
  }

  function cancelDrag() {
    dragRef.current = null;
    setDragPos(null);
  }

  const anchorStyle = activePos
    ? {
        left: `clamp(${INSET}px, ${activePos.x}px, 100vw - ${DOCK_SIZE + INSET}px)`,
        top: `clamp(${INSET}px, ${activePos.y}px, 100dvh - ${DOCK_SIZE + INSET}px)`,
        right: "auto",
        bottom: "auto",
      }
    : undefined;
  const inNav = mobile && !studySlot;
  const trigger = (
    <button
      type="button"
      className={slot ? (inNav ? styles.navFab : styles.inlineFab) : styles.fab}
      aria-label={`打开伴学小人「${COMPANION_NAME}」提问`}
      title={slot || state.locked ? "问问小舟" : "点我提问，按住拖动"}
      aria-expanded={open}
      aria-haspopup="dialog"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancelDrag}
      onLostPointerCapture={cancelDrag}
      onClick={(event) => {
        // Unlocked pointer taps are handled on release, separately from drags.
        if (slot || state.locked || event.detail === 0) setOpen(true);
      }}
    >
      <span className={styles.avatar}>
        <StudyCompanion
          mood={open ? "focus" : loading ? "thinking" : mood}
          combo={studySlot?.combo ?? 0}
          size={inNav ? "sm" : slot ? "md" : "lg"}
        />
      </span>
      {inNav && <span>伴学</span>}
    </button>
  );

  return (
    <>
      {open && (
        <dialog
          {...dialogProps}
          className={styles.popover}
          aria-modal="true"
          aria-label="词舟伴学小人问答"
        >
          <header className={styles.header}>
            <div className={styles.headerTitle}>
              <StudyCompanion mood={loading ? "thinking" : "idle"} size="md" />
              <div>
                <strong>{COMPANION_NAME}</strong>
                <small>{aiReady ? "AI 私教已连接" : "本地词典速答"}</small>
              </div>
            </div>
            <div className={styles.headerActions}>
              {!slot && state.position && (
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label="恢复默认位置"
                  title="恢复默认位置"
                  onClick={() => saveCompanionState({ position: null, locked: false })}
                >
                  <RotateCcw size={16} aria-hidden />
                </button>
              )}
              {!slot && (
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label={state.locked ? "解锁拖动小人" : "锁定小人位置"}
                  title={state.locked ? "解锁拖动小人" : "锁定小人位置"}
                  onClick={() => saveCompanionState({ locked: !state.locked })}
                >
                  {state.locked ? <Lock size={16} aria-hidden /> : <Unlock size={16} aria-hidden />}
                </button>
              )}
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="关闭问答弹窗"
                onClick={dismiss}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          </header>

          {context.word && (
            <div className={styles.contextPill}>
              <Sparkles size={13} aria-hidden />
              <span>
                当前词汇：<strong lang="en">{context.word}</strong>
                {context.meaning ? ` · ${context.meaning}` : ""}
              </span>
            </div>
          )}

          <div className={styles.chips} role="group" aria-label="快捷提问">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className={styles.chip}
                disabled={loading}
                onClick={() => void ask(chip)}
              >
                {chip}
              </button>
            ))}
          </div>

          <div className={styles.messages} ref={scrollRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className={styles.welcome}>
                <p>{context.word ? `想了解 ${context.word} 的哪一点？` : "想查哪个词？"}</p>
                <span>输入单词或中文意思，也可以问我例句和搭配。</span>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.role === "user" ? styles.userBubble : styles.assistantBubble}
                >
                  {msg.role === "assistant" && (
                    <div className={styles.replyBadge}>
                      {msg.mode === "ai" ? "AI 解答" : "词典速答"}
                    </div>
                  )}
                  <p className={styles.msgText}>{msg.text}</p>
                  {msg.note && <small className={styles.msgNote}>{msg.note}</small>}
                  {msg.links && msg.links.length > 0 && (
                    <div className={styles.replyLinks}>
                      {msg.links.map((link) => (
                        <Link
                          key={link.href + link.label}
                          href={link.href}
                          prefetch={false}
                          className={styles.replyLink}
                          onClick={() => setOpen(false)}
                        >
                          {link.label} →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className={styles.thinkingRow}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span>{COMPANION_NAME}正在思考…</span>
              </div>
            )}
          </div>

          <form className={styles.inputRow} onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              aria-label="向伴学小人提问"
              placeholder={context.word ? `问问 ${context.word}…` : "输入生词或问题…"}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
            <button
              type="submit"
              className={styles.sendBtn}
              aria-label="发送提问"
              disabled={!input.trim() || loading}
            >
              <ArrowUp size={16} aria-hidden />
            </button>
          </form>

          {!aiReady && (
            <div className={styles.footerHint}>
              <span>连接 AI 后还可以自由追问</span>
              <Link href="/ai-coach" prefetch={false} onClick={() => setOpen(false)}>
                去配置 →
              </Link>
            </div>
          )}
        </dialog>
      )}

      {slot ? createPortal(trigger, slot) : (
        <div
          className={styles.dock}
          style={anchorStyle}
          data-study={Boolean(studySlot) || undefined}
          data-locked={state.locked}
          data-dragging={Boolean(dragPos) || undefined}
        >
          {trigger}
        </div>
      )}
    </>
  );
}
