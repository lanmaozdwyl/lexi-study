"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { ArrowLeft, CheckCircle2, FileJson, FolderOpen, ShieldCheck, Trash2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import type { Account } from "@/lib/sync-types";
import { checkFileSize, exportSizeLabel, inspectExportBytes, type ExportInspection, type ExportSummary } from "@/lib/export-check";
import { ACCESS_KEY, ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import styles from "./export-check.module.css";

type View = { kind: "reading" } | ExportInspection | null;

// Another tab can revoke local access before the next account refresh.
function readOwner() {
  try { return offlineOwner(); }
  catch { return null; }
}

function subscribe(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
}

export function ExportChecker() {
  const { account, phase } = useAccountSync();
  const owner = useSyncExternalStore(subscribe, readOwner, () => null);
  const allowed = account && account.id === owner && phase !== "expired" && phase !== "loading" && phase !== "guest";
  return <div className={styles.page}>
    <div className="page-intro-row">
      <div>
        <span className="section-kicker">账号与同步</span>
        <h1>检查导出文件</h1>
        <p className="page-lede">核对个人学习数据副本，文件只在本机读取。</p>
      </div>
      <Link className="button button-quiet" href="/account" prefetch={false}><ArrowLeft size={16} />返回账号页</Link>
    </div>
    <div className={styles.grid}>
      <section className={styles.card} aria-labelledby="checker-title">
        <div className={styles.heading}>
          <span className={styles.icon}><FileJson size={23} /></span>
          <div><h2 id="checker-title">选择导出文件</h2>
            <p>支持词舟导出的 UTF-8 JSON，最大 {exportSizeLabel}。</p>
          </div>
        </div>
        {allowed ? <CheckerSession key={account.id} account={account} /> :
          phase === "loading" ? <p role="status">正在确认当前账号…</p> :
          <p className={styles.notice} role="alert">
            {phase === "expired" ? "登录已过期。请重新登录后再选择文件。" :
              account ? "无法确认当前账号。请检查浏览器存储权限并重新登录。" : "请先登录账号，再核对文件所属账号。"}
            <Link href="/account" prefetch={false}>前往账号页</Link>
          </p>}
      </section>
      <aside className={styles.note}>
        <h2><ShieldCheck size={20} />本机只读检查</h2>
        <p>只核对账号、版本、字段和部分计数。账号不符时不显示摘要。</p>
        <p>文件只在页面内存中处理，不上传、不保存到浏览器，也不会导入或恢复到账号。</p>
        <p>重新选择、离开页面、退出、换号或确认登录过期时，检查结果会清除。</p>
        <p>检查无法确认文件真伪、远端数据是否最新，或能否完整恢复。</p>
      </aside>
    </div>
  </div>;
}

function CheckerSession({ account }: { account: Account }) {
  const [view, setView] = useState<View>(null);
  const generation = useRef(0);
  const clear = useCallback(() => {
    generation.current++;
    setView(null);
  }, []);

  // Next.js Activity hides cached pages without unmounting them. Clear on hide,
  // and also when the browser itself puts this document in its back/forward cache.
  useLayoutEffect(() => {
    function identityChanged(event: StorageEvent) {
      if (!event.key || event.key === ACTIVE_KEY || event.key === ACCESS_KEY) clear();
    }
    window.addEventListener("pagehide", clear);
    window.addEventListener("storage", identityChanged);
    return () => {
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("storage", identityChanged);
      clear();
    };
  }, [clear]);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    clear();
    if (!file || readOwner() !== account.id) return;
    const sizeError = checkFileSize(file.size);
    if (sizeError) return setView(sizeError);
    const request = generation.current;
    setView({ kind: "reading" });
    try {
      const bytes = await file.arrayBuffer();
      if (request !== generation.current) return;
      if (readOwner() !== account.id) return clear();
      const result = inspectExportBytes(bytes, account);
      if (readOwner() !== account.id) return clear();
      setView(result);
    } catch {
      if (request === generation.current) setView({ kind: "invalid", message: "无法在本机读取此文件，请重新选择后重试。" });
    }
  }

  return <>
    <div className={styles.actions}>
      <label className={styles.picker}>
        <FolderOpen size={17} aria-hidden />选择 JSON 文件
        <input type="file" aria-label="选择个人数据 JSON 文件" accept=".json,application/json"
          onClick={clear} onChange={selectFile} />
      </label>
      {view && <button type="button" className="button button-quiet" onClick={clear}>
        <Trash2 size={15} />清除检查结果
      </button>}
    </div>
    {!view && <p className={styles.hint}>在账号页点击“导出学习数据”，然后在这里选择下载的文件。支持导出格式 1 和进度版本 2。</p>}
    {view?.kind === "reading" && <p role="status">正在本机读取并检查文件…</p>}
    {view?.kind === "invalid" && <p className={styles.notice} role="alert">{view.message}</p>}
    {view?.kind === "account-mismatch" && <p className={styles.notice} role="alert">
      此文件不属于当前登录账号，已隐藏所有摘要。请登录导出时使用的账号，或选择其他文件。
    </p>}
    {view?.kind === "match" && <Summary summary={view.summary} />}
  </>;
}

function Summary({ summary }: { summary: ExportSummary }) {
  return <section className={styles.result} aria-labelledby="result-title" aria-live="polite">
    <h2 id="result-title"><CheckCircle2 size={18} />文件结构可识别</h2>
    {summary.warnings.length > 0 && <div className={styles.notice} role="status">
      <strong>发现需要留意的计数差异</strong>
      <ul>{summary.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>
    </div>}
    <dl className={styles.metadata}>
      <div><dt>导出格式</dt><dd>schemaVersion {summary.schemaVersion}</dd></div>
      <div><dt>进度格式</dt><dd>version {summary.progressVersion}</dd></div>
      <div><dt>导出时间（UTC）</dt><dd><time dateTime={summary.exportedAt}>{summary.exportedAt.replace("T", " ").slice(0, -1)}</time></dd></div>
      <div><dt>修订号</dt><dd>{summary.revision}</dd></div>
    </dl>
    <dl className={styles.counts}>
      <Count label="自定义词书" value={summary.bookCount} />
      <Count label="其中已归档" value={summary.archivedBookCount} />
      <Count label="历史词数" value={summary.historyWordCount} />
      <Count label="学习天数" value={summary.recordedDayCount} />
      <Count label="待巩固词数" value={summary.pendingConsolidationCount} />
      <Count label="导出时已到期" value={summary.dueReviewCount} />
    </dl>
    <dl className={styles.fields}>
      <div><dt>学习计划字段</dt><dd>{summary.hasStudyPlan ? "存在" : "未提供"}</dd></div>
      <div><dt>拼写记录字段</dt><dd>{summary.hasSpelling ? "存在" : "未提供"}</dd></div>
    </dl>
    <p className={styles.hint}>历史、待巩固和到期词数均含归档记录。待巩固指上次答错的词，学习天数只统计有词条的日期。</p>
    {(!summary.hasStudyPlan || !summary.hasSpelling) && <p className={styles.hint}>旧版副本或未设置的账号可能没有这些可选字段。</p>}
  </section>;
}

function Count({ label, value }: { label: string; value: number }) {
  return <div><dt>{label}</dt><dd>{value.toLocaleString("zh-CN")}</dd></div>;
}
