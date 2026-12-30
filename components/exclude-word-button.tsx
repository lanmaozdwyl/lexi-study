"use client";

import { useId, useRef, useState, type MouseEvent } from "react";
import { MinusCircle } from "lucide-react";
import { useMotionDialog } from "./use-motion-dialog";
import styles from "./exclude-word-button.module.css";

type Props = {
  className: string;
  /** Omit the answer until a listening, cloze or spelling card is revealed. */
  word?: string;
  onConfirm: () => void;
};

export function ExcludeWordButton({ className, word, onConfirm }: Props) {
  const [opener, setOpener] = useState<{ x: number; y: number; at: number } | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const description = useId();
  const { dialogProps, dismiss } = useMotionDialog(!!opener, () => setOpener(null));

  function confirm(event: MouseEvent<HTMLButtonElement>) {
    if (!opener || dialogProps.ref.current?.dataset.closing) return;
    // A scrolled row may sit directly under this button. Suppress only the
    // second tap at the same spot. Keyboard and assistive clicks have detail 0.
    if (event.detail > 0 && event.timeStamp - opener.at < 500 &&
        Math.hypot(event.clientX - opener.x, event.clientY - opener.y) < 24) {
      cancel.current?.focus({ preventScroll: true });
      return;
    }
    setOpener(null);
    onConfirm();
  }

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog"
        title="暂停这个词的学习和复习，可在词书中恢复"
        onClick={event => setOpener({ x: event.clientX, y: event.clientY, at: event.timeStamp })}>
        <MinusCircle size={15} aria-hidden />移出计划
      </button>
      {opener && (
        <dialog {...dialogProps} className={styles.panel} aria-label="移出学习计划？" aria-describedby={description}>
          <h2>移出学习计划？</h2>
          <p id={description}>
            所有词书都会跳过{word ? <> <strong lang="en">{word}</strong></> : "这个词"}，也不再安排复习。学习记录会保留，可在词书中恢复。
          </p>
          <div className={styles.actions}>
            <button type="button" className="button button-soft" ref={cancel} onClick={dismiss}>取消</button>
            <button type="button" className="button" onClick={confirm}>确认移出</button>
          </div>
        </dialog>
      )}
    </>
  );
}
