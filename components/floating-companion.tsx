"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Lock, MessageCircle, Sparkles, Unlock, X } from "lucide-react";
import { isByokConfigured, readByokConfig, subscribeByokConfig } from "@/lib/byok-ai";
import { answerCompanionQuestion, type CompanionMessage } from "@/lib/companion-ask";
import {
  COMPANION_PERSONAS,
  getCompanionMeta,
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

function subscribeMobile(notify: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

const isMobile = () => window.matchMedia(MOBILE_QUERY).matches;

function clampPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  const maxX = Math.max(12, window.innerWidth - 76);
  const maxY = Math.max(12, window.innerHeight - 76);
  return {
    x: Math.min(maxX, Math.max(12, Math.round(x))),
    y: Math.min(maxY, Math.max(12, Math.round(y))),
  };
}

export function FloatingCompanion({ studySlot, mobileSlot }: {
  studySlot: StudySlot | null;
  mobileSlot: HTMLDivElement | null;
}) {
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, () => undefined);
  const slot = studySlot?.element ?? (mobile ? mobileSlot : null);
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

  useEffect(() => {
    if (open && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    const latest = el?.lastElementChild;
    if (el && latest instanceof HTMLElement) {
      // A long answer should open at its first line on narrow screens.
      el.scrollTop = Math.max(0, latest.offsetTop - 8);
    }
  }, [messages, loading, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (mobile === undefined || (mobile && !slot)) return null;

  const meta = getCompanionMeta(state.persona);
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
        if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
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
        left: `clamp(12px, ${activePos.x}px, 100vw - 76px)`,
        top: `clamp(12px, ${activePos.y}px, 100dvh - 76px)`,
        right: "auto",
        bottom: "auto",
      }
    : undefined;
  const inNav = mobile && !studySlot;
  const trigger = (
    <button
      type="button"
      className={slot ? (inNav ? styles.navFab : styles.inlineFab) : styles.fab}
      aria-label={`打开伴学小人「${meta.name}」提问`}
      aria-expanded={open}
      aria-haspopup="dialog"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancelDrag}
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
      {!slot && (
        <span className={styles.fabBadge} aria-hidden="true">
          <MessageCircle size={11} />
        </span>
      )}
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
                <strong>{meta.name}</strong>
                <small>{aiReady ? "AI 私教已连接" : "本地词典速答"}</small>
              </div>
            </div>
            <div className={styles.headerActions}>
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

          <div className={styles.personaBar} role="group" aria-label="选择伴学小人形象">
            {COMPANION_PERSONAS.map((persona) => (
              <button
                key={persona.id}
                type="button"
                className={styles.personaBtn}
                aria-pressed={state.persona === persona.id}
                onClick={() => saveCompanionState({ persona: persona.id })}
                title={persona.tagline}
              >
                <StudyCompanion persona={persona.id} mood="idle" size="sm" />
                <span>{persona.name}</span>
              </button>
            ))}
          </div>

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
                <p>{meta.greeting}</p>
                <span>输入英文单词（如 tore）、中文词义，或点上方快捷按钮开始提问。</span>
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
                <span>{meta.name}正在思考…</span>
              </div>
            )}
          </div>

          <form className={styles.inputRow} onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              aria-label="向伴学小人提问"
              placeholder={context.word ? `问 ${context.word} 或任意生词（如 tore）…` : "输入生词或问题（如 tore）…"}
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
              <span>接入个人 API Key 可解锁自由追问与语法长难句精讲</span>
              <Link href="/ai-coach" prefetch={false} onClick={() => setOpen(false)}>
                去配置 →
              </Link>
            </div>
          )}
        </dialog>
      )}

      {slot ? createPortal(trigger, slot) : (
        <div className={styles.dock} style={anchorStyle} data-locked={state.locked ? "true" : "false"}>
          {trigger}
        </div>
      )}
    </>
  );
}
