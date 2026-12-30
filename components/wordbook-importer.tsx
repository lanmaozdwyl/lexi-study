"use client";

import Link from "next/link";
import { guestPreview } from "@/lib/guest-preview";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Download, FileText, Sparkles, Upload, X } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { importWordbook, useStoredProgress } from "@/lib/study-progress";
import { makeImportedBook } from "@/lib/wordbook-import";
import { previewImport, type FilePreview } from "@/lib/import-overlap";
import { ACCESS_KEY, ACTIVE_KEY } from "@/public/offline-store.js";
import { readableOwner, usePracticeOwner } from "./focus-practice/session";
import { ImportComparison } from "./import-overlap/comparison";
import styles from "./import-overlap/comparison.module.css";
import { SmartTextImporter } from "./smart-text-importer";
import importerStyles from "./smart-text-importer.module.css";

function ImportIntro({ success }: { success: boolean }) {
  return <>
    <Link href="/wordbooks" className="back-link"><ArrowLeft size={15} />返回分阶段词书</Link>
    <section className="page-intro-row import-intro"><div><span className="section-kicker">把自己的词汇带进来</span><h1>导入自建词表</h1><p className="page-lede">粘贴英文文章、词单，或上传 CSV、TSV 表格。预览词义和例句后，再选出想学的词。</p></div><a href="/templates/wordbook-template.csv" download className="button button-quiet"><Download size={16} />下载示例模板</a></section>
    {!success && <div className="local-note"><span>需要系统备考词汇？可直接在<Link className="text-link" href="/wordbooks">分阶段词书</Link>选用中考、高考、四六级、考研、雅思、托福、GRE 官方大词库；<a className="text-link" href="/wordbooks/credits.txt" target="_blank" rel="noreferrer">查看开源词典与语料许可</a>。</span></div>}
  </>;
}

export function WordbookImporter() {
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  if (sync.phase === "loading" || sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return <div className="import-page">
      <ImportIntro success={false} />
      {sync.phase === "loading" ? <p role="status">正在确认学习空间…</p> :
        <p role="alert">{sync.phase === "expired" ? "登录已过期。" : "无法确认当前学习空间。"}请<Link href="/account" prefetch={false}>重新登录</Link>后再选择文件。</p>}
    </div>;
  }
  return <ImportSession key={owner} owner={owner} />;
}

function ImportSession({ owner }: { owner: string }) {
  const router = useRouter();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const [tab, setTab] = useState<"text" | "csv">("csv");
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<(FilePreview & { version: number }) | null>(null);
  const [error, setError] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const readVersion = useRef(0);
  const submitted = useRef(false);

  const clear = useCallback(() => {
    readVersion.current++;
    submitted.current = false;
    setName("");
    setSource("");
    setFileName("");
    setAgreed(false);
    setBusy(false);
    setPreview(null);
    setError("");
    setSuccess(false);
    setImportedCount(0);
    setShowAll(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const mode = new URLSearchParams(window.location.search).get("mode");
      setTab(mode === "text" ? "text" : "csv");
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Activity can retain the form on navigation. Invalidate in-flight reads
  // both when React hides it and when the document enters the browser cache.
  useLayoutEffect(() => {
    const input = fileInput.current;
    function identityChanged(event: StorageEvent) {
      if (!event.key || event.key === ACTIVE_KEY || event.key === ACCESS_KEY) clear();
    }
    input?.addEventListener("cancel", clear);
    window.addEventListener("pagehide", clear);
    window.addEventListener("storage", identityChanged);
    return () => {
      input?.removeEventListener("cancel", clear);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("storage", identityChanged);
      clear();
    };
  }, [clear]);

  function stillCurrent() {
    if (readableOwner() === owner) return true;
    clear();
    return false;
  }

  async function loadFile(file?: File) {
    if (fileName || !file) clear();
    if (!file || !stillCurrent()) return;
    const version = ++readVersion.current;
    setFileName(file.name);
    setAgreed(false);
    if (!/\.(csv|tsv)$/i.test(file.name)) { setError("请选择 CSV 或 TSV 文件。Excel 中可另存为 CSV UTF-8。"); return; }
    if (file.size > 200_000) { setError("文件超过 200 KB，请拆分为每本最多 100 个词。"); return; }
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      if (version !== readVersion.current || !stillCurrent()) return;
      let text;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
      catch {
        setError("文件编码不是 UTF-8，请在 Excel 中另存为 CSV UTF-8 后再上传。");
        return;
      }
      const result = previewImport(text, /\.tsv$/i.test(file.name) ? "tsv" : "csv");
      setPreview({ ...result, version });
      setName((current) => current || file.name.replace(/\.(csv|tsv)$/i, "").slice(0, 40));
    } catch {
      if (version === readVersion.current && stillCurrent()) setError("无法读取词表，请重新选择文件。");
    } finally {
      if (version === readVersion.current) setBusy(false);
    }
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current || busy || !preview?.words.length || preview.issues.length || !agreed) return;
    if (preview.version !== readVersion.current || !stillCurrent()) return;
    if ((currentAccount()?.id ?? "guest") !== owner) return clear();
    setError("");
    try {
      const book = makeImportedBook(name, source, preview.words, new Date().toISOString());
      importWordbook(book);
      submitted.current = true;
      setImportedCount(preview.words.length);
      setSuccess(true);
    } catch (error) { setError((error as Error).message); }
  }
  const finalCount = tab === "text" ? importedCount : (preview?.words.length ?? importedCount);
  return <div className="import-page">
    <ImportIntro success={success} />
    {!success && (
      <div className={importerStyles.modeTabs} role="tablist" aria-label="导入方式">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "text"}
          className={`${importerStyles.modeTab} ${tab === "text" ? importerStyles.modeTabActive : ""}`}
          onClick={() => { setTab("text"); setError(""); }}
        >
          <Sparkles size={15} />
          粘贴文章 / 纯词单智能抽词（推荐）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "csv"}
          className={`${importerStyles.modeTab} ${tab === "csv" ? importerStyles.modeTabActive : ""}`}
          onClick={() => { setTab("csv"); setError(""); }}
        >
          <Upload size={15} />
          上传 CSV / TSV 表格
        </button>
      </div>
    )}
    {success ? <section className="finish-card"><div className="finish-icon"><Check size={28} /></div><span className="section-kicker">已加入我的词书</span><h1>你的词汇，准备好开始了。</h1><p>{name} · {finalCount} 个词。{sync.account ? "内容与学习记录会一起同步到账号，可在其他设备继续学习。" : guestPreview ? "内容只保存在当前浏览器。" : "内容已保存在当前浏览器，注册账号时可一并带入。"}</p><div className="finish-actions"><Link href="/wordbooks" className="button button-soft">查看词书</Link><button className="button button-primary" type="button" onClick={() => router.push("/study")}>开始学习<ArrowRight size={15} /></button></div></section> : tab === "text" ? <div className="import-grid">
      <div className="panel import-main">
        <SmartTextImporter
          progress={progress}
          owner={owner}
          onCheckOwner={stillCurrent}
          onSuccess={(importedName, count) => {
            setName(importedName);
            setImportedCount(count);
            setSuccess(true);
          }}
        />
      </div>
      <aside className="import-aside"><article className="panel import-guide"><Sparkles size={23} /><h2>粘贴即建词书。</h2><p>直接粘贴英文阅读段落、外刊摘录，或每行一个单词的纯词单，无需手动整理表格列。</p><p>系统会自动识别常见动词时态、名词复数等词形变化并还原为词根，同时从词舟总词库补全音标、词性与简明释义。</p><p>开启“优先保留原文例句”时，会优先使用你粘贴文本中的原句作为语境；若原句出现的是词形变化或未匹配到原句，将自动使用词典例句或标准语境补全，确保随时都能直接开始练习。</p></article></aside>
    </div> : <div className="import-grid">
      <form className="panel import-main" onSubmit={submit}
        data-unsaved-draft={fileName || preview || busy || name || source || agreed ? "true" : undefined}>
        <div className="import-step"><span>01</span><div><h2>选择词表文件</h2><p>CSV / TSV · UTF-8 · 每本 1–100 个词</p></div></div>
        <label className="file-drop">
          <Upload size={25} /><strong>{fileName || "选择你的词表"}</strong>
          <span>{busy ? "正在读取与校验…" : "也可将文件拖到这里"}</span>
          <input ref={fileInput} type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"
            aria-label="选择 CSV 或 TSV 词表"
            onClick={() => { if (fileName) clear(); }}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void loadFile(file);
            }}
            onDrop={event => { event.preventDefault(); void loadFile(event.dataTransfer.files[0]); }} />
        </label>
        {fileName && <button type="button" className={styles.cancel}
          onClick={() => { clear(); fileInput.current?.focus(); }}>
          <X size={15} aria-hidden="true" />取消选择
        </button>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {preview && <div className="import-validation" role="status">{preview.issues.length ? <><span className="validation-heading"><X size={17} />发现 {preview.issues.length} 处需要修改的内容</span><ul>{preview.issues.slice(0, 15).map((issue, index) => <li key={index}>{issue.row ? `第 ${issue.row} 行：` : ""}{issue.message}</li>)}</ul>{preview.issues.length > 15 && <p>其余问题请修正后重新上传检查。</p>}</> : <span className="validation-heading valid"><Check size={17} />{preview.words.length} 个词全部通过格式校验</span>}</div>}
        {preview && !preview.issues.length && preview.words.length > 0 &&
          <ImportComparison key={preview.version} preview={preview} onCheckOwner={stillCurrent}
            catalog={{ customBooks: progress.customBooks, bookMetadata: progress.bookMetadata }} />}
        <div className="import-step"><span>02</span><div><h2>给词书起个名字</h2><p>自定义词书 {progress.customBooks?.length ?? 0} / 10 本</p></div></div>
        <div className="auth-form"><label>词书名称<input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="例如：阅读里遇到的新词" required /></label><label>内容来源<input value={source} onChange={(event) => setSource(event.target.value)} maxLength={200} placeholder="例如：个人整理，例句自行编写" required /></label><label className="auth-checkbox"><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required /><span>我确认有权使用这些词条、释义和例句。</span></label></div>
        <button className="button button-primary import-submit" disabled={busy || !preview?.words.length || !!preview.issues.length || !agreed || sync.phase === "loading"} type="submit">生成词书并设为当前<ArrowRight size={16} /></button>
        <p className="import-save-note">{sync.account ? "保存到当前账号，自动同步到其他设备。" : guestPreview ? "词书和进度只保存在当前浏览器。" : "保存在当前浏览器；登录或注册后可合并到账号。"}</p>
      </form>
      <aside className="import-aside"><article className="panel import-guide"><FileText size={23} /><h2>三列就能开始。</h2><dl><div><dt>word</dt><dd>英文单词或短语</dd></div><div><dt>meaning</dt><dd>语境中的中文含义</dd></div><div><dt>context</dt><dd>包含完整目标词的英文例句</dd></div></dl><p>可选：phonetic（音标）、partOfSpeech（词性）、explanation（解析）、unit（主题）。</p><p>默认从其他词条的释义生成三个干扰项，需要至少 4 种不同释义。你也可以填写 distractor1、distractor2、distractor3，自行设计每题选项。</p><p>请在下方预览题目，确认干扰项适合语境。格式校验通过不代表内容已经过审核。</p><a href="/templates/wordbook-template.csv" download className="text-link">下载含 12 个原创词条的模板<Download size={14} /></a></article></aside>
    </div>}
    {!success && tab === "csv" && preview && !preview.issues.length && <section className="panel import-preview"><div className="panel-heading"><div><span className="section-kicker">导入前，先看一眼</span><h2>练习预览</h2></div><span className="soft-chip">展示 {showAll ? preview.words.length : Math.min(4, preview.words.length)} / {preview.words.length} 词</span></div><div className="import-preview-grid">{preview.words.slice(0, showAll ? undefined : 4).map((word) => <article key={word.word}><strong className="preview-word">{word.word}</strong><p className="preview-context">{word.context}</p><div className="preview-choices">{word.choices.map((choice, index) => <span className={index === word.answerIndex ? "correct" : ""} key={choice}><i>{String.fromCharCode(65 + index)}</i>{choice}{index === word.answerIndex && <Check size={14} />}</span>)}</div></article>)}</div>{preview.words.length > 4 && <button className="button button-soft preview-expand" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "收起预览" : `检查全部 ${preview.words.length} 道题`}</button>}</section>}
  </div>;
}
