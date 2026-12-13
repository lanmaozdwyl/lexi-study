"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, FileCheck2, ShieldCheck, Trash2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { inspectExportText, MAX_EXPORT_BYTES, type ExportInspection, type ExportSummary } from "@/lib/export-check";
import styles from "./export-check.module.css";

type ViewState = { kind: "empty" } | { kind: "reading" } | ExportInspection;

const initialState: ViewState = { kind: "empty" };
const sizeLabel = "10 MiB";

export function ExportChecker() {
  const sync = useAccountSync();
  const pathname = usePathname();
  const accountId = sync.account?.id ?? null;
  const expired = sync.phase === "expired";
  const canCheck = !!accountId && sync.phase === "ready";
  return <CheckerSession key={`${pathname}:${accountId ?? "guest"}:${expired}`} accountId={accountId} expired={expired} canCheck={canCheck} phase={sync.phase} />;
}

function CheckerSession({ accountId, expired, canCheck, phase }: {
  accountId: string | null;
  expired: boolean;
  canCheck: boolean;
  phase: string;
}) {
  const [view, setView] = useState<ViewState>(initialState);
  const generation = useRef(0);
  const mounted = useRef(false);
  const currentAccount = useRef({ id: accountId, expired, ready: canCheck });

  useLayoutEffect(() => {
    currentAccount.current = { id: accountId, expired, ready: canCheck };
  }, [accountId, expired, canCheck]);

  const clear = useCallback(() => {
    generation.current++;
    setView(initialState);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const generationRef = generation;
    return () => {
      mounted.current = false;
      generationRef.current++;
    };
  }, []);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    generation.current++;
    const request = generation.current;
    setView(initialState);
    if (!file) return;
    if (!currentAccount.current.id || !currentAccount.current.ready || currentAccount.current.expired) {
      setView({ kind: "invalid", message: "请先登录并确认当前账号后再检查文件。" });
      return;
    }
    if (file.size > MAX_EXPORT_BYTES) {
      setView({ kind: "invalid", message: `文件超过 ${sizeLabel}，未读取内容。` });
      return;
    }

    const expectedAccountId = currentAccount.current.id;
    setView({ kind: "reading" });
    try {
      const bytes = await file.arrayBuffer();
      if (!mounted.current || request !== generation.current) return;
      const bytesView = new Uint8Array(bytes);
      let text: string;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytesView); }
      catch {
        if (mounted.current && request === generation.current) {
          setView({ kind: "invalid", message: "文件不是有效的 UTF-8 文本。" });
        }
        return;
      }
      const active = currentAccount.current;
      if (!active.ready || active.expired || active.id !== expectedAccountId) return;
      const result = inspectExportText(text, expectedAccountId);
      text = "";
      if (mounted.current && request === generation.current &&
          currentAccount.current.ready && !currentAccount.current.expired &&
          currentAccount.current.id === expectedAccountId) {
        setView(result);
      }
    } catch {
      if (mounted.current && request === generation.current) {
        setView({ kind: "invalid", message: "无法在本机读取此文件，请重新选择后重试。" });
      }
    }
  }

  return <div className={styles.page}>
    <div className="page-intro-row">
      <div>
        <span className="section-kicker">账号与同步</span>
        <h1>检查导出文件</h1>
        <p className="page-lede">只在本机读取你主动选择的词舟 JSON 文件。</p>
      </div>
      <Link className="button button-quiet" href="/account"><ArrowLeft size={15} />返回账号页</Link>
    </div>

    <div className={styles.grid}>
      <section className={`panel ${styles.card}`} aria-labelledby="checker-title">
        <div className={styles.cardHeading}>
          <span className={styles.icon}><FileCheck2 size={20} /></span>
          <div><h2 id="checker-title">选择导出文件</h2><p>支持 schemaVersion 1 与进度 version 2</p></div>
        </div>

        {phase === "loading" && <p role="status" className={styles.status}>正在确认当前账号…</p>}
        {expired && <p role="alert" className={styles.alert}>登录已过期。旧检查结果已清除，请重新登录后再选择文件。</p>}
        {!accountId && phase !== "loading" && <p role="status" className={styles.status}>请先登录账号，再核对文件所属账号。</p>}
        {accountId && phase !== "ready" && !expired && phase !== "loading" &&
          <p role="status" className={styles.status}>请恢复连接并确认账号状态后再选择文件。</p>}

        <label className={styles.filePicker}>
          <span>选择个人数据 JSON 文件</span>
          <input type="file" accept=".json,application/json" disabled={!canCheck} onChange={(event) => { void selectFile(event); }} />
        </label>
        <p className={styles.hint}>文件大小上限为 {sizeLabel}。超过上限时不会读取文件内容。</p>

        <div className={styles.actions}>
          <button className="button button-quiet" type="button" onClick={clear} disabled={view.kind === "empty"}>
            <Trash2 size={15} />清除检查结果
          </button>
        </div>

        {view.kind === "reading" && <p className={styles.status} role="status">正在本机读取并检查文件…</p>}
        {view.kind === "invalid" && <p className={styles.alert} role="alert">{view.message}</p>}
        {view.kind === "account-mismatch" && <p className={styles.alert} role="alert">
          此文件不属于当前登录账号，因此没有展开文件内容。请切换到文件对应账号，或清除后再选择其他文件。
        </p>}
        {view.kind === "match" && <Summary summary={view.summary} />}
      </section>

      <aside className={styles.note}>
        <ShieldCheck size={20} />
        <h2>本机只读检查</h2>
        <ul>
          <li>文件只在此页面的内存中读取，不上传、不写入账号或浏览器持久存储。</li>
          <li>页面离开、退出、换号、登录过期、重新选文件或清除时，旧结果会丢弃。</li>
          <li>只检查格式、字段结构和汇总计数，不显示词条正文。</li>
          <li>检查结果不能证明服务器上的记录是最新版本，也不能保证文件可完整恢复。</li>
        </ul>
        <p>检查过程中请勿把文件内容粘贴到聊天或其他网站。</p>
      </aside>
    </div>
  </div>;
}

function Summary({ summary }: { summary: ExportSummary }) {
  return <section className={styles.result} aria-labelledby="result-title" aria-live="polite">
    <h2 id="result-title"><FileCheck2 size={18} />文件结构可识别</h2>
    <dl className={styles.metadata}>
      <div><dt>导出格式</dt><dd>schemaVersion {summary.schemaVersion}</dd></div>
      <div><dt>进度格式</dt><dd>version {summary.progressVersion}</dd></div>
      <div><dt>导出时间（UTC）</dt><dd><time dateTime={summary.exportedAt}>{summary.exportedAt}</time></dd></div>
      <div><dt>修订号</dt><dd>{summary.revision}</dd></div>
    </dl>
    <div className={styles.counts}>
      <Count label="自定义词书" value={summary.bookCount} />
      <Count label="其中已归档" value={summary.archivedBookCount} />
      <Count label="历史词数" value={summary.historyWordCount} />
      <Count label="历史日期" value={summary.recordedDayCount} />
      <Count label="待巩固词数" value={summary.pendingConsolidationCount} />
      <Count label="已到期复习词数" value={summary.dueReviewCount} />
    </div>
    <div className={styles.fields}>
      <p><span>学习计划字段</span><strong>{summary.hasStudyPlan ? "存在" : "未提供"}</strong></p>
      <p><span>拼写记录字段</span><strong>{summary.hasSpelling ? "存在" : "未提供"}</strong></p>
    </div>
    <p className={styles.scope}>以上只表示文件通过本页检查的字段和计数范围，不会逐条显示或验证学习内容。</p>
    {!!summary.warnings.length && <div className={styles.warnings} role="status">
      <strong>发现需要留意的计数差异</strong>
      <ul>{summary.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </div>}
  </section>;
}

function Count({ label, value }: { label: string; value: number }) {
  return <div className={styles.count} data-count-label={label}><span>{label}</span><strong>{value.toLocaleString("zh-CN")}</strong></div>;
}
