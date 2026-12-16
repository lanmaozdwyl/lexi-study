import { useState } from "react";
import { AlertTriangle, ChevronDown, HardDrive, ShieldAlert, Trash2 } from "lucide-react";
import { refreshAndSync } from "@/lib/account-sync";
import {
  evaluateQuotaGuard,
  formatBytes,
  type QuotaStorageSummary,
} from "@/lib/offline-quota-guard";
import { offlineOwner, removeBook } from "@/public/offline-store.js";
import styles from "./offline-books.module.css";

type Props = {
  accountId?: string;
  confirmed: boolean;
  consistent: boolean;
  inMemoryPending: number;
  storage: QuotaStorageSummary | null;
  storageWarning: string;
  storageError: string;
  syncMessage: string;
  expanded: boolean;
  toggle: () => void;
  onStorageFailure: (errorName: string) => void;
};

export function OfflineQuotaGuard({
  accountId,
  confirmed,
  consistent,
  inMemoryPending,
  storage,
  storageWarning,
  storageError,
  syncMessage,
  expanded,
  toggle,
  onStorageFailure,
}: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const report = evaluateQuotaGuard({
    confirmed,
    storage,
    storageWarning,
    storageError,
    syncMessage,
    inMemoryPending,
  });

  function handleRemove(bookId: string, bookName: string) {
    if (busyId || !accountId || !confirmed) return;
    setBusyId(bookId);
    setFeedback("");
    try {
      if (offlineOwner() !== accountId) {
        void refreshAndSync();
        setFeedback("学习空间已变化，请确认登录后重试。");
        window.dispatchEvent(new Event("lexi-offline-change"));
        return;
      }
      if (!window.confirm(`移除《${bookName}》的本机副本和本轮位置？原词书、学习记录和待同步答案都会保留。`)) {
        return;
      }
      if (offlineOwner() !== accountId) {
        void refreshAndSync();
        setFeedback("学习空间已变化，请确认登录后重试。");
        window.dispatchEvent(new Event("lexi-offline-change"));
        return;
      }
      removeBook(accountId, bookId);
      setFeedback(`已移除《${bookName}》的本机副本，待同步答案仍保留。`);
      window.dispatchEvent(new Event("lexi-offline-change"));
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "QuotaExceededError" || name === "SecurityError") {
        onStorageFailure(name);
        setFeedback("浏览器存储受限，未能移除本机副本。请保留本页并勿清空站点数据。");
      } else {
        void refreshAndSync();
        setFeedback("学习空间已变化，请确认登录后重试。");
        window.dispatchEvent(new Event("lexi-offline-change"));
      }
    } finally {
      setBusyId(null);
    }
  }

  const toggleClass =
    report.level === "restricted" || report.level === "high"
      ? `${styles.toggle} ${styles.quotaToggleAlert}`
      : styles.toggle;

  return (
    <div className={styles.check} data-quota-level={report.level}>
      <button
        type="button"
        className={toggleClass}
        aria-expanded={expanded}
        aria-controls="offline-quota-guard"
        onClick={toggle}
      >
        <HardDrive size={18} aria-hidden />
        本机存储与安全清理
        <ChevronDown size={18} aria-hidden />
      </button>
      <div id="offline-quota-guard" hidden={!expanded}>
        {expanded && (
          <div className={styles.quotaBody}>
            <div
              className={styles.quotaBanner}
              data-level={report.level}
              role={report.level === "restricted" || report.level === "high" ? "alert" : "status"}
            >
              <div className={styles.quotaBannerHead}>
                {report.level === "restricted" || report.level === "high" ? (
                  <ShieldAlert size={18} aria-hidden />
                ) : (
                  <AlertTriangle size={18} aria-hidden />
                )}
                <strong>{report.headline}</strong>
              </div>
              <span className={styles.quotaLevelTag}>状态：{report.levelLabel}</span>
            </div>

            {report.known && (
              <dl className={styles.signals}>
                <div>
                  <dt>估算总占用</dt>
                  <dd>{formatBytes(report.totalBytes ?? 0)}</dd>
                </div>
                <div>
                  <dt>已准备词书副本</dt>
                  <dd>{`${report.books.length} 本 · ${formatBytes(report.booksBytes ?? 0)}`}</dd>
                </div>
                <div>
                  <dt>待同步队列</dt>
                  <dd>
                    {consistent
                      ? `${report.pendingCount ?? 0} 条 · ${formatBytes(report.pendingBytes ?? 0)}`
                      : `${formatBytes(report.pendingBytes ?? 0)}（数量核对中）`}
                  </dd>
                </div>
                <div>
                  <dt>账号同步缓存</dt>
                  <dd>{formatBytes(report.cacheBytes ?? 0)}</dd>
                </div>
                {(report.otherAccountKeyCount ?? 0) > 0 && (
                  <div>
                    <dt>其他账号键值（仅计数）</dt>
                    <dd>{`${report.otherAccountKeyCount} 项（未读取内容）`}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className={styles.quotaSteps}>
              {report.steps.map((step) => (
                <div
                  key={step.id}
                  className={styles.quotaStep}
                  data-highlight={step.highlight ? "true" : "false"}
                >
                  <strong>{step.title}</strong>
                  <p>{step.detail}</p>
                </div>
              ))}
            </div>

            {report.known && feedback && (
              <div role="status" className={styles.quotaFeedback}>
                {feedback}
              </div>
            )}

            {report.known && report.books.length > 0 && (
              <div className={styles.quotaBookList} role="list" aria-label="本机已准备词书副本">
                {report.books.map((book) => (
                  <div className={styles.quotaBookItem} role="listitem" key={book.id}>
                    <div className={styles.quotaBookInfo}>
                      <strong>{book.name}</strong>
                      <span>
                        {formatBytes(book.bytes)}
                        {book.unavailable ? ` · ${book.unavailable}` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.quotaRemoveButton}
                      disabled={busyId !== null}
                      aria-label={`移除副本 · ${book.name}`}
                      onClick={() => handleRemove(book.id, book.name)}
                    >
                      <Trash2 size={16} aria-hidden />
                      {busyId === book.id ? "正在移除…" : "移除副本"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className={styles.quotaDisclaimer}>{report.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
