"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ArrowUpRight, Lock, MessageCircle, RotateCcw, Unlock, X } from "lucide-react";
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
type CompanionProps = {
  layout: "mobile" | "compact" | "wide" | undefined;
  studySlot: StudySlot | null;
  mobileSlot: HTMLDivElement | null;
  homeSlot: HTMLSpanElement | null;
};

function latestReplyTop(log: HTMLElement) {
  const latest = log.lastElementChild;
  return latest instanceof HTMLElement ? Math.max(0, latest.offsetTop - 8) : 0;
}

export function FloatingCompanion(props: CompanionProps) {
  const context = useCompanionContext();
  // The same question keeps its draft and replies across close/reopen. A
  // different word or sentence also drops old model history and pending work.
  const scope = JSON.stringify([context.wordId, context.word, context.context, context.exerciseMode,
    context.courseStage, context.courseStage && context.resolved]);
  return <CompanionSession key={scope} {...props} context={context} />;
}

function CompanionSession({ layout, studySlot, mobileSlot, homeSlot, context }: CompanionProps & { context: CompanionContext }) {
  const mobile = layout === "mobile";
  const state = useCompanionState();
  // Desktop learners can still pin or drag the home portrait. When changing
  // to a narrow screen, park an existing floating position in the navigation.
  const inHome = !!homeSlot && !studySlot && !(mobile && state.position);
  const slot = studySlot && (studySlot.inline || layout !== "wide")
    ? studySlot.element
    : mobile ? (inHome ? homeSlot : mobileSlot) : null;
  const studyAnchor = studySlot?.element;
  const mood = studySlot?.mood ?? "idle";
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
  const [retry, setRetry] = useState("");
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const msgSeqRef = useRef(0);
  const composing = useRef(false);
  const [short, setShort] = useState(false);
  const source = context.word && !context.wordHidden ? context.context : undefined;
  const [jump, setJump] = useState<"source" | "latest" | null>(null);

  // This effect runs once per opening. Dock and viewport changes only reposition the panel.
  useLayoutEffect(() => {
    const panel = scrollRef.current?.closest("dialog");
    if (!open || !panel) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const endEntry = () => panel.removeAttribute("data-enter");
    const finish = (event: AnimationEvent) => {
      if (event.target === panel) endEntry();
    };
    if (!motion.matches && !document.documentElement.hasAttribute("data-quiet")) {
      panel.setAttribute("data-enter", "");
    }
    motion.addEventListener?.("change", endEntry);
    panel.addEventListener("animationend", finish);
    panel.addEventListener("animationcancel", finish);
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    return () => {
      composing.current = false;
      endEntry();
      motion.removeEventListener?.("change", endEntry);
      panel.removeEventListener("animationend", finish);
      panel.removeEventListener("animationcancel", finish);
    };
  }, [open]);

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
      const placed = panel.hasAttribute("data-placed");
      const wasCompact = panel.hasAttribute("data-compact");
      panel.toggleAttribute("data-compact", height <= 560);
      setShort(height < 300);
      panel.toggleAttribute("data-short", height < 300);
      panel.toggleAttribute("data-tiny", height < 235);
      // With a landscape keyboard, the layout viewport can still be tall.
      // Only wrap the transcript above the controls if a full line will fit.
      if (height < 168) panel.dataset.strip = height < 80 ? "single" : "wrap";
      else delete panel.dataset.strip;
      const trigger = triggerRef.current?.getBoundingClientRect();
      const anchored = !!trigger && layout !== "mobile" && window.innerWidth > 820 && height > 560;
      if (placed && (wasCompact !== (height <= 560) || panel.hasAttribute("data-anchored") !== anchored)) {
        panel.removeAttribute("data-enter");
      }
      panel.setAttribute("data-placed", "");
      panel.toggleAttribute("data-anchored", anchored);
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
      } else {
        for (const property of ["--chat-left", "--chat-top", "--chat-origin"]) panel.style.removeProperty(property);
      }
    };
    fit();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(panel);
    window.addEventListener("resize", fit);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", fit);
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [open, slot, layout, studyAnchor]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!open || !el) return;
    // A resize can deliver a scroll event before the observer runs. Track
    // the reply through reflow, but leave deliberate scrolling alone.
    let follow = true;
    let lastTarget = -1;
    const sync = () => {
      const end = Math.max(0, el.scrollHeight - el.clientHeight);
      const target = messages.length ? Math.min(end, latestReplyTop(el)) : 0;
      if (follow && target !== lastTarget) el.scrollTop = target;
      else if (end > 2) follow = Math.abs(el.scrollTop - target) < 2;
      lastTarget = target;
      setJump(source && messages.length && end > 2 ? (el.scrollTop < target - 2 ? "latest" : "source") : null);
    };
    sync();
    el.addEventListener("scroll", sync);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    if (el.lastElementChild) observer?.observe(el.lastElementChild);
    return () => {
      el.removeEventListener("scroll", sync);
      observer?.disconnect();
    };
  }, [messages, loading, open, source, retry]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (layout === undefined || (mobile && !slot)) return null;

  async function ask(questionText: string, resending = false) {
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
    const previous = resending ? messages.slice(0, -1) : messages;
    const history = previous.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    if (!resending) setMessages((prev) => [...prev, userMsg]);
    setRetry("");
    setLoading(true);
    try {
      const result = await answerCompanionQuestion(q, context, history, controller.signal);
      if (controller.signal.aborted) return;
      context.onHint?.();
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
    } catch {
      if (!controller.signal.aborted) setRetry(q);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
      }
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading || composing.current || !input.trim()) return;
    void ask(input);
    setInput("");
  }

  const contextTools = context.word && !context.wordHidden && !context.onHint && (
    <div className={styles.contextTools}>
      {jump && (
        <button type="button" className={styles.jump}
          aria-label={jump === "source" ? "回看本题原句" : "回到最新回答"}
          onClick={() => {
            const log = scrollRef.current;
            if (log) log.scrollTop = jump === "source" ? 0 : latestReplyTop(log);
          }}>
          {jump === "source" ? <><ArrowUp size={14} aria-hidden />原句</> : <><ArrowDown size={14} aria-hidden />回答</>}
        </button>
      )}
      <button
        type="button"
        className={styles.sense}
        disabled={loading}
        onClick={() => void ask(context.context ? "请用一句话解释这里的词义" : "这个词是什么意思？")}
      >
        {context.context ? "句中词义" : "查词义"}
      </button>
    </div>
  );
  const inNav = mobile && !studySlot && !inHome;
  const pending = context.resolved === false;
  const prompts = [
    ...(pending ? [["给我一点提示", "给我一点提示"]] : []),
    ...(context.wordHidden || context.onHint ? [] : QUICK_CHIPS),
  ];
  const trigger = (
    <button
      type="button"
      ref={triggerRef}
      className={inHome && mobile ? styles.homeFab : slot ? (inNav ? styles.navFab : styles.inlineFab) : styles.fab}
      aria-label={`打开伴学小人「${COMPANION_NAME}」提问`}
      title={slot || state.locked ? "问小舟" : "问小舟，按住可拖动"}
      aria-expanded={open}
      aria-haspopup="dialog"
      {...handlers}
      onClick={event => {
        if (slot || event.detail === 0 || !moved.current) setOpen(true);
      }}
    >
      {inHome && <span className={styles.ask}>问小舟</span>}
      {/* Preserve the hidden answer pose so closing chat doesn't replay it. */}
      <span className={styles.avatar}>
        <StudyCompanion
          mood={loading && !open && mood === "idle" ? "thinking" : mood}
          studying={!!studySlot}
          size={inHome && mobile ? "home" : inNav ? "sm" : slot ? "md" : "lg"}
        />
      </span>
      {inNav && <span>问小舟</span>}
    </button>
  );

  const dock = (
    <div className={styles.dock} ref={dockRef} data-home={inHome || undefined}
      data-study={Boolean(studySlot) || undefined} data-locked={state.locked}>
      {trigger}
    </div>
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
              {messages.length > 0 && <StudyCompanion mood={loading ? "thinking" : "idle"} size="md" studying />}
              <div>
                <strong>{COMPANION_NAME}</strong>
                {pending && (context.wordHidden || context.courseStage || context.onHint)
                  ? <small>本题仅用本地提示</small>
                  : aiReady
                  ? <small>已配置 AI 私教</small>
                  : <Link className={styles.modeLink} href="/ai-coach" prefetch={false}
                      aria-label="本地词典速答，去配置 AI 私教" onClick={() => setOpen(false)}>
                      本地词典速答 <ArrowUpRight size={12} aria-hidden />
                    </Link>}
              </div>
            </div>
            <div className={styles.headerActions}>
              {short && contextTools}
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
                      <strong lang="en" data-long={context.word.length >= 18 || undefined}>{context.word}</strong>
                    </>
                  )}
                  {context.meaning && <span className={styles.gloss}> · {context.meaning}</span>}
                </span>
                {!short && contextTools}
              </div>
              <div className={styles.chips} role="group" aria-label="快捷提问">
                {prompts.map(([label, prompt]) => (
                  <button
                    key={prompt}
                    type="button"
                    className={styles.chip}
                    aria-label={prompt}
                    disabled={loading}
                    onClick={() => void ask(prompt)}
                  >
                    {label === "给我一点提示" ? <><span className={styles.hintLead}>给我一点</span>提示</> : label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className={styles.messages} ref={scrollRef} aria-live="polite" role="log" aria-label="小舟问答记录" tabIndex={0}>
            {source && <blockquote className={styles.sentence} lang="en" aria-label="本题原句">{source}</blockquote>}
            {messages.length === 0 && (
              <div className={styles.welcome}>
                <StudyCompanion mood={pending ? "encourage" : "idle"} size="lg" studying={!!studySlot} />
                {context.word ? pending ? <p>需要一点提示吗？</p>
                  : <button type="button" className={styles.chip} onClick={() => void ask("再举个例子")}>再举个例子</button>
                  : <><p>想查哪个词？</p><span>输入英文单词或中文意思，比如 tore 或「撕开」。</span></>}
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
            {retry && (
              <div className={styles.retry} role="status">
                没能收到回复。
                <button type="button" onClick={() => void ask(retry, true)}>重新发送</button>
              </div>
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
              placeholder={context.onHint ? "答题前仅提供提示" : context.word ? "输入其他单词或问题…" : "输入生词或问题…"}
              value={input}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current || event.keyCode === 229)) {
                  event.preventDefault();
                }
              }}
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

      {mobile && inHome && mobileSlot && createPortal(
        <button className={styles.navFab} type="button" aria-label="向小舟提问" aria-haspopup="dialog" aria-expanded={open}
          onClick={() => setOpen(true)}>
          <MessageCircle size={19} aria-hidden /><span>问小舟</span>
        </button>, mobileSlot,
      )}
      {slot ? createPortal(trigger, slot) : inHome && homeSlot ? createPortal(dock, homeSlot) : dock}
    </>
  );
}
