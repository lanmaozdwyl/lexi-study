"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Printer, X } from "lucide-react";
import {
  formatAnkiTsv,
  formatPlainWordlist,
  formatWordlistCsv,
  makeExportFilename,
  type StudySheetMode,
  type WordlistExportRow,
} from "@/lib/wordlist-export";
import styles from "./wordlist-export.module.css";

const PREVIEW_LIMIT = 60;

const SHEET_MODES: readonly { value: StudySheetMode; label: string }[] = [
  { value: "bilingual", label: "双语对照" },
  { value: "hide-meaning", label: "遮盖释义默写" },
  { value: "hide-word", label: "看中写英默写" },
];

type Props = {
  title: string;
  filenamePrefix: string;
  rows: readonly WordlistExportRow[];
  triggerLabel?: string;
  disabled?: boolean;
};

function triggerBlobDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function WordlistExport({
  title,
  filenamePrefix,
  rows,
  triggerLabel = "导出 / 默写纸",
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="button button-soft"
        aria-haspopup="dialog"
        disabled={disabled || rows.length === 0}
        onClick={() => setOpen(true)}
      >
        <Download size={15} aria-hidden />
        {triggerLabel}
      </button>
      {open &&
        createPortal(
          <ExportDialog
            title={title}
            filenamePrefix={filenamePrefix}
            rows={rows}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function ExportDialog({
  title,
  filenamePrefix,
  rows,
  onClose,
}: {
  title: string;
  filenamePrefix: string;
  rows: readonly WordlistExportRow[];
  onClose: () => void;
}) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<StudySheetMode>("bilingual");
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const onCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    const dialog = dialogRef.current;
    dialog?.addEventListener("cancel", onCancel);
    return () => dialog?.removeEventListener("cancel", onCancel);
  }, [onClose]);

  function handleExportAnki() {
    const filename = makeExportFilename(filenamePrefix, "tsv");
    triggerBlobDownload(filename, formatAnkiTsv(rows), "text/tab-separated-values;charset=utf-8");
    setCopied(false);
    setStatus(`已导出 Anki 文件：${filename}（${rows.length} 词）`);
  }

  function handleExportCsv() {
    const filename = makeExportFilename(filenamePrefix, "csv");
    triggerBlobDownload(filename, formatWordlistCsv(rows), "text/csv;charset=utf-8");
    setCopied(false);
    setStatus(`已导出 CSV 文件：${filename}（${rows.length} 词）`);
  }

  async function handleCopy() {
    const text = formatPlainWordlist(rows, mode);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard unavailable");
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setStatus(`已复制 ${rows.length} 个词`);
    } catch {
      setCopied(false);
      setStatus("当前浏览器不支持自动复制，请使用导出 CSV 或打印默写纸。");
    }
  }

  function handlePrint() {
    setCopied(false);
    setStatus(`正在打开打印预览（共 ${rows.length} 词）`);
    window.print();
  }

  const hasMore = rows.length > PREVIEW_LIMIT;

  return (
    <dialog
      ref={dialogRef}
      data-lexi-print-sheet="true"
      aria-labelledby={headingId}
      className={styles.dialog}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className={styles.surface}>
        <header className={styles.head}>
          <div className={styles.headCopy}>
            <h2 id={headingId}>
              {title} · 共 {rows.length} 个词
            </h2>
            <p className={styles.sub}>
              纯本机生成，支持导入 Anki、Excel 或打印为纸质默写单。
            </p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="关闭导出窗口"
            onClick={onClose}
          >
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className={styles.actions}>
          <button type="button" className="button button-primary" onClick={handleExportAnki}>
            <Download size={15} aria-hidden />
            导出 Anki (.tsv)
          </button>
          <button type="button" className="button button-soft" onClick={handleExportCsv}>
            <Download size={15} aria-hidden />
            导出 CSV (.csv)
          </button>
          <button type="button" className="button button-quiet" onClick={() => void handleCopy()}>
            {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
            复制词表
          </button>
          <button type="button" className="button button-quiet" onClick={handlePrint}>
            <Printer size={15} aria-hidden />
            打印默写纸
          </button>
        </div>

        <div className={styles.modeBar}>
          <div className={styles.modes} role="group" aria-label="默写纸模式">
            {SHEET_MODES.map((item) => (
              <button
                key={item.value}
                type="button"
                className={styles.modeBtn}
                aria-pressed={mode === item.value}
                onClick={() => {
                  setMode(item.value);
                  setCopied(false);
                  setStatus("");
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {status && (
            <p className={styles.status} role="status">
              {status}
            </p>
          )}
        </div>

        <div className={styles.sheetHeaderPrint}>
          <strong>{title}</strong>
          <span>
            {SHEET_MODES.find((item) => item.value === mode)?.label} · 共 {rows.length} 词
          </span>
        </div>

        <div className={styles.sheetGrid} aria-label="默写纸预览">
          {rows.map((row, index) => (
            <article
              key={row.id}
              className={`${styles.sheetItem} ${index >= PREVIEW_LIMIT ? styles.printOnly : ""}`}
            >
              <div className={styles.itemHead}>
                <span className={styles.itemIndex}>{index + 1}.</span>
                {mode === "hide-word" ? (
                  <span className={styles.blankLine} aria-label="待填写英文单词" />
                ) : (
                  <div className={styles.itemWordWrap}>
                    <strong className={styles.itemWord} lang="en">
                      {row.word}
                    </strong>
                    {(row.phonetic || row.partOfSpeech) && (
                      <span className={styles.itemMeta}>
                        {[row.phonetic, row.partOfSpeech].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {mode === "hide-meaning" ? (
                <div className={styles.blankLineMeaning} aria-label="待填写中文释义" />
              ) : (
                <>
                  <p className={styles.itemMeaning}>{row.meaning}</p>
                  {mode === "bilingual" && row.note && (
                    <p className={styles.itemNote}>助记：{row.note}</p>
                  )}
                </>
              )}
            </article>
          ))}
        </div>

        {hasMore && (
          <p className={styles.previewHint}>
            预览显示前 {PREVIEW_LIMIT} 词，导出与打印包含全部 {rows.length} 词。
          </p>
        )}
      </div>
    </dialog>
  );
}
