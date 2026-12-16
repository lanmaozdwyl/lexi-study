"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, GitCompareArrows, Info, ShieldAlert } from "lucide-react";
import type { ExportedProgress, ExportSummary } from "@/lib/export-check";
import {
  buildExportRestorePreview,
  filterRestorePreview,
  formatUtcTimestamp,
  slicePreviewItems,
  type RestoreBookEntry,
  type RestorePreviewFilter,
  type RestoreWordEntry,
} from "@/lib/export-restore-preview";
import { useStoredProgress } from "@/lib/study-progress";
import type { SyncStatus } from "@/lib/sync-types";
import { familiarityLabels } from "@/lib/word-collection";
import { operationPrefix } from "@/public/offline-store.js";
import styles from "./export-check.module.css";

const PAGE_LIMIT = 8;

const filterOptions: { key: RestorePreviewFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "only-export", label: "仅文件" },
  { key: "conflicts", label: "双方差异" },
  { key: "only-current", label: "仅当前" },
];

function subscribePending(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach((event) => window.addEventListener(event, refresh));
  return () => events.forEach((event) => window.removeEventListener(event, refresh));
}

function readStoragePendingCount(accountId: string): number | null {
  try {
    const prefix = operationPrefix(accountId);
    let count = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      if (window.localStorage.key(i)?.startsWith(prefix)) count++;
    }
    return count;
  } catch {
    return null;
  }
}

export function RestorePreviewPanel({
  accountId,
  summary,
  exportedProgress,
  syncPhase,
  syncPending,
}: {
  accountId: string;
  summary: ExportSummary;
  exportedProgress: ExportedProgress;
  syncPhase: SyncStatus["phase"];
  syncPending: number;
}) {
  const titleId = useId();
  const currentProgress = useStoredProgress();
  const storagePending = useSyncExternalStore(
    subscribePending,
    () => readStoragePendingCount(accountId),
    () => 0,
  );
  const pendingCount = storagePending === null ? Math.max(syncPending, 1) : Math.max(syncPending, storagePending);

  const preview = buildExportRestorePreview({
    summary,
    exportedProgress,
    currentProgress,
    pendingCount,
    syncPhase,
  });

  const [filter, setFilter] = useState<RestorePreviewFilter>("all");
  const [collapsed, setCollapsed] = useState({ onlyExport: false, conflicts: false, onlyCurrent: false });
  const [expandedWords, setExpandedWords] = useState({ onlyExport: false, conflicts: false, onlyCurrent: false });

  const visibility = filterRestorePreview(filter);
  const exportWordsSlice = slicePreviewItems(preview.onlyInExport.words, PAGE_LIMIT, expandedWords.onlyExport);
  const conflictWordsSlice = slicePreviewItems(preview.conflicts.words, PAGE_LIMIT, expandedWords.conflicts);
  const currentWordsSlice = slicePreviewItems(preview.onlyInCurrent.words, PAGE_LIMIT, expandedWords.onlyCurrent);

  const toggleSection = (key: keyof typeof collapsed) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExpand = (key: keyof typeof expandedWords) => {
    setExpandedWords((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className={styles.result} aria-labelledby={titleId} aria-live="polite">
      <h2 id={titleId}><GitCompareArrows size={18} aria-hidden />恢复预检结果</h2>
      <p className={styles.readonlyBanner}>{preview.declaration}</p>

      {preview.riskNotices.map((notice) => (
        <div
          key={notice.id}
          className={
            notice.severity === "high" ? styles.riskHigh :
            notice.severity === "warning" ? styles.riskWarning :
            styles.riskInfo
          }
          role={notice.severity === "high" ? "alert" : "status"}
        >
          {notice.severity === "high" ? <ShieldAlert size={16} aria-hidden /> :
            notice.severity === "warning" ? <AlertTriangle size={16} aria-hidden /> :
            <Info size={16} aria-hidden />}
          <span>{notice.message}</span>
        </div>
      ))}

      <dl className={styles.metadata}>
        <div>
          <dt>导出时间（UTC）</dt>
          <dd><time dateTime={preview.meta.exportedAt}>{formatUtcTimestamp(preview.meta.exportedAt)}</time></dd>
        </div>
        <div>
          <dt>导出修订号</dt>
          <dd>{preview.meta.revision}</dd>
        </div>
        <div>
          <dt>本机待同步队列</dt>
          <dd>{preview.meta.pendingCount} 条</dd>
        </div>
      </dl>

      <dl className={styles.counts}>
        <div>
          <dt>仅文件词书 / 词条</dt>
          <dd>{preview.counts.onlyInExportBooks} / {preview.counts.onlyInExportWords}</dd>
        </div>
        <div>
          <dt>双方有差异词条</dt>
          <dd>{preview.counts.sharedWordsWithDiff}</dd>
        </div>
        <div>
          <dt>仅当前词书 / 词条</dt>
          <dd>{preview.counts.onlyInCurrentBooks} / {preview.counts.onlyInCurrentWords}</dd>
        </div>
      </dl>

      <dl className={styles.diffBreakdown} aria-label="双方共有差异分项统计">
        <div><dt>答题进度差异</dt><dd>{preview.counts.wordDiffByKind.progress}</dd></div>
        <div><dt>待巩固差异</dt><dd>{preview.counts.wordDiffByKind.mistaken}</dd></div>
        <div><dt>到期时间差异</dt><dd>{preview.counts.wordDiffByKind.dueAt}</dd></div>
        <div><dt>收藏/熟悉度差异</dt><dd>{preview.counts.wordDiffByKind.collection}</dd></div>
        <div><dt>拼写记录差异</dt><dd>{preview.counts.wordDiffByKind.spelling}</dd></div>
        <div><dt>词书元数据差异</dt><dd>{preview.counts.sharedBooksWithDiff}</dd></div>
        <div><dt>全局设置差异</dt><dd>{preview.counts.settingDiffs}</dd></div>
        <div><dt>共有完全一致词条</dt><dd>{preview.counts.sharedWordsIdentical}</dd></div>
      </dl>

      <div className={styles.filterBar} role="group" aria-label="预检分类筛选">
        {filterOptions.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={filter === option.key}
            onClick={() => setFilter(option.key)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {visibility.showOnlyInExport && (
        <div className={styles.previewSection}>
          <div className={styles.sectionHeader}>
            <h3>1) 仅导出文件中存在（可补回参考）</h3>
            <button
              type="button"
              className="button button-quiet"
              aria-expanded={!collapsed.onlyExport}
              onClick={() => toggleSection("onlyExport")}
            >
              {collapsed.onlyExport ? <ChevronDown size={15} aria-hidden /> : <ChevronUp size={15} aria-hidden />}
              {collapsed.onlyExport ? "展开仅文件明细" : "折叠仅文件明细"}
            </button>
          </div>
          {!collapsed.onlyExport && (
            <>
              {preview.onlyInExport.books.length === 0 && preview.onlyInExport.words.length === 0 ? (
                <p className={styles.hint}>没有仅存在于导出文件中的自定义词书或历史词条。</p>
              ) : (
                <>
                  <BookList title="仅文件拥有的自定义词书" books={preview.onlyInExport.books} />
                  <WordList
                    title="仅文件拥有的历史/记录词条"
                    words={exportWordsSlice.visible}
                    total={exportWordsSlice.total}
                    hiddenCount={exportWordsSlice.hiddenCount}
                    expandable={exportWordsSlice.expandable}
                    expanded={expandedWords.onlyExport}
                    onToggleExpand={() => toggleExpand("onlyExport")}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}

      {visibility.showConflicts && (
        <div className={styles.previewSection}>
          <div className={styles.sectionHeader}>
            <h3>2) 双方共有但存在差异</h3>
            <button
              type="button"
              className="button button-quiet"
              aria-expanded={!collapsed.conflicts}
              onClick={() => toggleSection("conflicts")}
            >
              {collapsed.conflicts ? <ChevronDown size={15} aria-hidden /> : <ChevronUp size={15} aria-hidden />}
              {collapsed.conflicts ? "展开差异明细" : "折叠差异明细"}
            </button>
          </div>
          {!collapsed.conflicts && (
            <>
              <p className={styles.hint}>逐字段展示导出文件与当前在用进度的差异，绝不自动裁决胜出方。</p>
              {preview.conflicts.settings.length === 0 &&
              preview.conflicts.books.length === 0 &&
              preview.conflicts.words.length === 0 ? (
                <p className={styles.hint}>双方共有的全局设置、自定义词书元数据和词条进度完全一致。</p>
              ) : (
                <>
                  {preview.conflicts.settings.length > 0 && (
                    <div className={styles.subBlock}>
                      <h4>全局设置差异（{preview.conflicts.settings.length} 项）</h4>
                      <div className={styles.diffList}>
                        {preview.conflicts.settings.map((item) => (
                          <article key={item.key} className={styles.diffCard}>
                            <div className={styles.diffCardHead}><strong>{item.label}</strong></div>
                            <div className={styles.diffPair}>
                              <div><span>导出文件</span><p>{item.exportValue}</p></div>
                              <div><span>当前在用</span><p>{item.currentValue}</p></div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {preview.conflicts.books.length > 0 && (
                    <div className={styles.subBlock}>
                      <h4>自定义词书元数据差异（{preview.conflicts.books.length} 本）</h4>
                      <div className={styles.diffList}>
                        {preview.conflicts.books.map((book) => (
                          <article key={book.bookId} className={styles.diffCard}>
                            <div className={styles.diffCardHead}>
                              <strong>{book.name}</strong>
                              <code className={styles.wordId}>{book.bookId}</code>
                            </div>
                            {book.nameChanged && (
                              <div className={styles.diffFieldRow}>
                                <span className={styles.diffFieldLabel}>名称</span>
                                <div className={styles.diffPair}>
                                  <div><span>导出文件</span><p>{book.exported.name}</p></div>
                                  <div><span>当前在用</span><p>{book.current.name}</p></div>
                                </div>
                              </div>
                            )}
                            {book.archivedChanged && (
                              <div className={styles.diffFieldRow}>
                                <span className={styles.diffFieldLabel}>归档状态</span>
                                <div className={styles.diffPair}>
                                  <div><span>导出文件</span><p>{book.exported.archived ? "已归档" : "未归档"}</p></div>
                                  <div><span>当前在用</span><p>{book.current.archived ? "已归档" : "未归档"}</p></div>
                                </div>
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {conflictWordsSlice.total > 0 && (
                    <div className={styles.subBlock}>
                      <h4>共有词条逐字段差异（{conflictWordsSlice.total} 词）</h4>
                      <div className={styles.diffList}>
                        {conflictWordsSlice.visible.map((item) => (
                          <article key={item.wordId} className={styles.diffCard}>
                            <div className={styles.diffCardHead}>
                              <div>
                                <strong>{item.wordText ?? item.wordId}</strong>
                                {item.sourceBookName && (
                                  <span className={styles.sourceBadge}>{item.sourceBookName}</span>
                                )}
                              </div>
                              <code className={styles.wordId}>ID: {item.wordId}</code>
                            </div>
                            {item.fields.map((field) => (
                              <div key={field.kind} className={styles.diffFieldRow}>
                                <span className={styles.diffFieldLabel}>{field.label}</span>
                                <div className={styles.diffPair}>
                                  <div><span>导出文件</span><p>{field.exportValue}</p></div>
                                  <div><span>当前在用</span><p>{field.currentValue}</p></div>
                                </div>
                              </div>
                            ))}
                          </article>
                        ))}
                      </div>
                      {conflictWordsSlice.expandable && (
                        <div className={styles.pagination}>
                          <button
                            type="button"
                            className="button button-soft"
                            onClick={() => toggleExpand("conflicts")}
                          >
                            {expandedWords.conflicts
                              ? `收起至前 ${PAGE_LIMIT} 条`
                              : `显示全部差异词条（展开其余 ${conflictWordsSlice.hiddenCount} 条）`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {visibility.showOnlyInCurrent && (
        <div className={styles.previewSection}>
          <div className={styles.sectionHeader}>
            <h3>3) 仅当前在用进度或归档中存在</h3>
            <button
              type="button"
              className="button button-quiet"
              aria-expanded={!collapsed.onlyCurrent}
              onClick={() => toggleSection("onlyCurrent")}
            >
              {collapsed.onlyCurrent ? <ChevronDown size={15} aria-hidden /> : <ChevronUp size={15} aria-hidden />}
              {collapsed.onlyCurrent ? "展开仅当前明细" : "折叠仅当前明细"}
            </button>
          </div>
          {!collapsed.onlyCurrent && (
            <>
              <p className={styles.notice} role="note">{preview.onlyInCurrent.lossRiskNotice}</p>
              {preview.onlyInCurrent.books.length === 0 && preview.onlyInCurrent.words.length === 0 ? (
                <p className={styles.hint}>当前进度中没有多出导出文件的自定义词书或历史词条。</p>
              ) : (
                <>
                  <BookList title="仅当前在用或已归档的自定义词书" books={preview.onlyInCurrent.books} />
                  <WordList
                    title="仅当前在用进度中的词条"
                    words={currentWordsSlice.visible}
                    total={currentWordsSlice.total}
                    hiddenCount={currentWordsSlice.hiddenCount}
                    expandable={currentWordsSlice.expandable}
                    expanded={expandedWords.onlyCurrent}
                    onToggleExpand={() => toggleExpand("onlyCurrent")}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function BookList({ title, books }: { title: string; books: readonly RestoreBookEntry[] }) {
  if (!books.length) return null;
  return (
    <div className={styles.subBlock}>
      <h4>{title}（{books.length} 本）</h4>
      <div className={styles.diffList}>
        {books.map((book) => (
          <article key={book.bookId} className={styles.diffCard}>
            <div className={styles.diffCardHead}>
              <div>
                <strong>{book.name}</strong>
                <span className={book.archived ? styles.archiveBadge : styles.activeBadge}>
                  {book.archived ? "已归档" : "未归档"}
                </span>
              </div>
              <span className={styles.wordMeta}>{book.wordCount} 词</span>
            </div>
            <p className={styles.wordDetailLine}>
              <code className={styles.wordId}>ID: {book.bookId}</code> · 来源：{book.source}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}

function WordList({
  title,
  words,
  total,
  hiddenCount,
  expandable,
  expanded,
  onToggleExpand,
}: {
  title: string;
  words: readonly RestoreWordEntry[];
  total: number;
  hiddenCount: number;
  expandable: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  if (!total) return null;
  return (
    <div className={styles.subBlock}>
      <h4>{title}（{total} 词）</h4>
      <div className={styles.diffList}>
        {words.map((entry) => (
          <article key={entry.wordId} className={styles.diffCard}>
            <div className={styles.diffCardHead}>
              <div>
                <strong>{entry.wordText ?? entry.wordId}</strong>
                {entry.sourceBookName && (
                  <span className={styles.sourceBadge}>{entry.sourceBookName}</span>
                )}
              </div>
              <code className={styles.wordId}>ID: {entry.wordId}</code>
            </div>
            {entry.wordProgress && (
              <p className={styles.wordDetailLine}>
                练习 {entry.wordProgress.attempts} 次 · 答对 {entry.wordProgress.correct} 次 · 阶段 {entry.wordProgress.stage}
                {entry.wordProgress.mistaken ? " · 待巩固" : ""} · 到期 {formatUtcTimestamp(entry.wordProgress.dueAt)}
              </p>
            )}
            {entry.collection && (
              <p className={styles.wordDetailLine}>
                生词本：{entry.collection.favorite?.value ? "已收藏" : "未收藏"} ·{" "}
                {familiarityLabels[entry.collection.familiarity?.value ?? "unmarked"]}
              </p>
            )}
            {entry.spelling && (
              <p className={styles.wordDetailLine}>
                拼写：首轮对 {entry.spelling.first.correct} / 错 {entry.spelling.first.wrong} · 重练对{" "}
                {entry.spelling.retry.correct} / 错 {entry.spelling.retry.wrong}
              </p>
            )}
          </article>
        ))}
      </div>
      {expandable && (
        <div className={styles.pagination}>
          <button type="button" className="button button-soft" onClick={onToggleExpand}>
            {expanded ? `收起至前 ${PAGE_LIMIT} 条` : `显示全部词条（展开其余 ${hiddenCount} 条）`}
          </button>
        </div>
      )}
    </div>
  );
}
