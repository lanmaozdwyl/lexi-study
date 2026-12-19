"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, ArrowUpRight, Lock, RotateCcw, Unlock, X } from "lucide-react";
import { dialogueAnchor } from "@/lib/companion-layout";
import { isByokConfigured, readByokConfig, subscribeByokConfig } from "@/lib/byok-ai";
import { answerCompanionQuestion, type CompanionMessage } from "@/lib/companion-ask";
import {
  COMPANION_NAME,
  type CompanionContext,
  saveCompanionState,
  useCompanionContext,
  useCompanionState,
} from "@/lib/companion-personas";
import type { StudySlot } from "./companion-slot";
import { StudyCompanion } from "./study-companion";
import { useCompanionDock } from "./use-companion-dock";
import { useMotionDialog } from "./use-motion-dialog";
import styles from "./floating-companion.module.css";

const QUICK_CHIPS = [
  ["词根", "怎么记词根"], ["搭配", "常用搭配"], ["例句", "看更多例句"], ["辨析", "易混词辨析"],
] as const;
const MOBILE_QUERY = "(max-width: 820px)";
const WIDE_QUERY = "(min-width: 1200px)";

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

type CompanionProps = {
  studySlot: StudySlot | null;
  mobileSlot: HTMLDivElement | null;
};

export function FloatingCompanion(props: CompanionProps) {
  const context = useCompanionContext();
  // The same question keeps its draft and replies across close/reopen. A
  // different word or sentence also drops old model history and pending work.
  const scope = JSON.stringify([context.wordId, context.word, context.context, context.exerciseMode]);
  return <CompanionSession key={scope} {...props} context={context} />;
}

function CompanionSession({ studySlot, mobileSlot, context }: CompanionProps & { context: CompanionContext }) {
  const layout = useSyncExternalStore(subscribeLayout, readLayout, () => undefined);
  const mobile = layout === "mobile";
  const slot = studySlot && layout !== "wide" ? studySlot.element : mobile ? mobileSlot : null;
  const studyAnchor = studySlot?.element;
  const mood = studySlot?.mood ?? "idle";
  const state = useCompanionState();
  const { dockRef, moved, handlers } = useCompanionDock(state, layout === undefined || Boolean(slot), studyAnchor);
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
  const triggerRef = useRef<HTMLButtonElement>(null);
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
      const trigger = triggerRef.current?.getBoundingClientRect();
      const anchored = trigger && !window.matchMedia(MOBILE_QUERY).matches && height > 560;
      panel.toggleAttribute("data-anchored", Boolean(anchored));
      if (anchored) {
        const anchor = dialogueAnchor(
          { x: trigger.left + trigger.width / 2, y: trigger.top + trigger.height / 2 - (viewport?.offsetTop ?? 0) },
          { width: document.documentElement.clientWidth, height },
          { width: panel.offsetWidth, height: panel.offsetHeight },
          layout === "wide" ? studyAnchor?.closest(".study-page")?.getBoundingClientRect() : undefined,
        );
        panel.style.setProperty("--chat-left", anchor.left + "px");
        panel.style.setProperty("--chat-top", anchor.top + (viewport?.offsetTop ?? 0) + "px");
        panel.style.setProperty("--chat-origin", anchor.origin);
      }
    };
    fit();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(panel);
    window.addEventListener("resize", fit);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", fit);
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [open, slot, layout, studyAnchor]);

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
    if (loading || !input.trim()) return;
    void ask(input);
    setInput("");
  }

  const inNav = mobile && !studySlot;
  const trigger = (
    <button
      type="button"
      ref={triggerRef}
      className={slot ? (inNav ? styles.navFab : styles.inlineFab) : styles.fab}
      aria-label={`打开伴学小人「${COMPANION_NAME}」提问`}
      title={slot || state.locked ? "问问小舟" : "点我提问，按住拖动"}
      aria-expanded={open}
      aria-haspopup="dialog"
      {...handlers}
      onClick={event => {
        if (slot || event.detail === 0 || !moved.current) setOpen(true);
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
                {aiReady
                  ? <small>AI 私教</small>
                  : <Link className={styles.modeLink} href="/ai-coach" prefetch={false}
                      aria-label="本地词典速答，去配置 AI 私教" onClick={() => setOpen(false)}>
                      本地词典速答 <ArrowUpRight size={12} aria-hidden />
                    </Link>}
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
            <>
              <div className={styles.contextPill}>
                <span>
                  {context.wordHidden ? <b>本题单词</b> : (
                    <>
                      <span className={styles.srOnly}>当前词汇</span>
                      <strong lang="en">{context.word}</strong>
                    </>
                  )}
                  {context.meaning && <span className={styles.gloss}> · {context.meaning}</span>}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void ask(context.context ? "请用一句话解释这里的词义" : "这个词是什么意思？")}
                >
                  {context.context ? "句中词义" : "查词义"}
                </button>
              </div>
              <div className={styles.chips} role="group" aria-label="快捷提问">
                {QUICK_CHIPS.map(([label, prompt]) => (
                  <button
                    key={prompt}
                    type="button"
                    className={styles.chip}
                    aria-label={prompt}
                    disabled={loading}
                    onClick={() => void ask(prompt)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className={styles.messages} ref={scrollRef} aria-live="polite">
            {messages.length === 0 && !context.word && (
              <div className={styles.welcome}>
                <p>想查哪个词？</p>
                <span>输入英文单词或中文意思，比如 tore 或「撕开」。</span>
              </div>
            )}
            {messages.map((msg) => (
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
            ))}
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
              placeholder={context.word ? "输入其他单词或问题…" : "输入生词或问题…"}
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
        </dialog>
      )}

      {slot ? createPortal(trigger, slot) : (
        <div
          className={styles.dock}
          ref={dockRef}
          data-study={Boolean(studySlot) || undefined}
          data-locked={state.locked}
        >
          {trigger}
        </div>
      )}
    </>
  );
}
