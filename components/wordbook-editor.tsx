"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, Pencil, Save } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { importWordbook, readProgress, useStorageWarning, useStoredProgress } from "@/lib/study-progress";
import { prepareWordbookVersion, previewWordbookEdits, wordbookDrafts, type EditorIssue, type WordDraft } from "@/lib/wordbook-editor";
import type { ImportedBook } from "@/lib/wordbook-import";
import styles from "./wordbook-editor.module.css";

const fields: { key: keyof WordDraft; label: string; limit: number; multiline?: boolean }[] = [
  { key: "word", label: "单词 / 短语", limit: 80 },
  { key: "meaning", label: "正确释义", limit: 100 },
  { key: "phonetic", label: "音标（可选）", limit: 100 },
  { key: "partOfSpeech", label: "词性（可选）", limit: 50 },
  { key: "context", label: "英文例句 · 需包含完整目标词", limit: 500, multiline: true },
  { key: "explanation", label: "解析（可选）", limit: 500, multiline: true },
  { key: "unit", label: "主题（可选）", limit: 40 },
  { key: "distractor1", label: "干扰项 1", limit: 100 },
  { key: "distractor2", label: "干扰项 2", limit: 100 },
  { key: "distractor3", label: "干扰项 3", limit: 100 },
];

export function WordbookEditor({ bookId }: { bookId: string }) {
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const router = useRouter();
  const book = progress.customBooks?.find((book) => book.id === bookId);
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词书…</div>;
  if (!book) return <section className="empty-state"><h1>无法编辑这本词书</h1><p>只能编辑当前学习空间中的自定义词书。请确认登录账号，再从词书详情打开编辑。</p><Link className="button button-primary" href="/wordbooks">返回我的词书</Link></section>;
  return <EditorForm key={`${sync.account?.id ?? "guest"}:${bookId}:${router.bfcacheId}`} original={book} displayName={progress.bookMetadata?.[bookId]?.name ?? book.name} ownerId={sync.account?.id ?? null} />;
}

function EditorForm({ original, displayName, ownerId }: { original: ImportedBook; displayName: string; ownerId: string | null }) {
  const router = useRouter();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const storageWarning = useStorageWarning();
  const [drafts, setDrafts] = useState(() => wordbookDrafts(original));
  const [name, setName] = useState(() => `${displayName.slice(0, 34)} · 新版本`);
  const [selected, setSelected] = useState(0);
  const [stage, setStage] = useState<"edit" | "preview">("edit");
  const [issues, setIssues] = useState<EditorIssue[]>([]);
  const [error, setError] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [saved, setSaved] = useState<ReturnType<typeof prepareWordbookVersion> | null>(null);
  const submitted = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const bookUrl = `/wordbooks/${original.id}`;
  const preview = stage === "preview" ? previewWordbookEdits(original, drafts) : null;
  let candidate: ReturnType<typeof prepareWordbookVersion> | null = null;
  let capacityError = "";
  if (stage === "preview") {
    try { candidate = prepareWordbookVersion(progress, original.id, drafts, name, original.importedAt); }
    catch (cause) { capacityError = (cause as Error).message; }
  }

  function focusFeedback() { requestAnimationFrame(() => feedback.current?.focus()); }
  function editField(key: keyof WordDraft, value: string) {
    setDrafts((current) => current.map((draft, index) => index === selected ? { ...draft, [key]: value } : draft));
    setIssues([]); setError(""); setAgreed(false);
  }
  function cancel() {
    setDrafts(wordbookDrafts(original)); setStage("edit"); setIssues([]); setError(""); setAgreed(false);
    router.push(bookUrl);
  }
  function showPreview() {
    const result = previewWordbookEdits(original, drafts);
    setIssues(result.issues); setError(""); setAgreed(false);
    if (!result.issues.length) {
      try {
        prepareWordbookVersion(readProgress(), original.id, drafts, name, original.importedAt);
        setStage("preview");
      } catch (cause) { setError((cause as Error).message); }
    }
    focusFeedback();
  }
  function save() {
    if (submitted.current || !agreed) return;
    setError("");
    try {
      if ((currentAccount()?.id ?? null) !== ownerId) throw new Error("学习空间已切换，请重新打开词书后编辑。");
      const result = prepareWordbookVersion(readProgress(), original.id, drafts, name, new Date().toISOString());
      // Duplicate content needs no write or sync operation, including archived versions.
      if (result.kind === "new") importWordbook(result.book);
      submitted.current = true;
      setSaved(result);
    } catch (cause) { setError((cause as Error).message); }
    focusFeedback();
  }

  if (saved) return <div className={styles.page}>
    <section className={`panel ${styles.success}`}>
      <Check size={30} />
      <h1>{saved.kind === "new" ? "新版本已加入词书" : saved.kind === "unchanged" ? "内容没有变化，已保留原版本" : "已找到相同内容的版本"}</h1>
      <p>{saved.kind === "new" ? "原书、答题历史与复习安排继续保留。新版本使用独立学习记录，从未学习开始。" : "没有创建重复词书，也没有重置学习记录。名称调整请在词书详情中使用“修改名称”。"}</p>
      {ownerId ? <p role="status">{sync.phase === "ready" && sync.pending === 0 ? "当前账号已同步。" : "内容已在当前学习空间暂存，请等待账号同步完成。"}{sync.message}</p> : <p>内容保存在当前浏览器；登录后可合并到账号。</p>}
      {storageWarning && <p className="auth-error" role="alert">{storageWarning}</p>}
      {progress.bookMetadata?.[saved.book.id]?.archived && <p>该版本已归档，可在词书详情恢复后继续学习。</p>}
      <div className={styles.actions}><Link className="button button-quiet" href={bookUrl}>查看原书</Link><Link className="button button-primary" href={`/wordbooks/${saved.book.id}`}>查看{saved.kind === "new" ? "新版本" : "已有版本"}<ArrowRight size={15} /></Link></div>
    </section>
  </div>;

  return <div className={styles.page}>
    <button className={`back-link ${styles.back}`} type="button" onClick={cancel}><ArrowLeft size={15} />取消并返回原书</button>
    <header className={styles.header}><span className="section-kicker">我的自定义词书</span><h1>编辑题目</h1><p>{displayName} · {drafts.length} 道题</p></header>
    <section className={styles.rules} aria-label="版本与学习记录规则">
      <strong>修改内容会另存为新版本</strong>
      <p>原书和它的答题历史、错题、复习安排都会保留。新版本的全部词条从未学习开始，不自动迁移进度；保存后设为当前词书。</p>
      <p>内容未变化或与已有版本相同时，直接复用该版本及进度。每个新版本占用一本词书和对应词条容量；归档也占容量。取消不会保存草稿。</p>
    </section>
    <div ref={feedback} tabIndex={-1} className={styles.feedback}>
      {!!issues.length && <div className="auth-error" role="alert"><strong>发现 {issues.length} 处需要修改的内容</strong><ul>{issues.map((issue, index) => <li key={index}>{issue.entry ? <button type="button" onClick={() => { setStage("edit"); setSelected(issue.entry - 1); }}>第 {issue.entry} 题：{issue.message}</button> : issue.message}</li>)}</ul></div>}
      {(error || capacityError) && <p className="auth-error" role="alert">{error || capacityError}</p>}
      {stage === "preview" && candidate && <p className="auth-notice" role="status">{candidate.kind === "new" ? `全部 ${drafts.length} 道题通过格式校验，将创建新版本。请逐题核对语境与选项。` : candidate.kind === "unchanged" ? "内容没有变化，将复用原书，不新增版本或重置进度。" : "该内容版本已存在，将复用已有词书与进度。"}</p>}
    </div>
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (stage === "edit") showPreview(); else save(); }}>
      {stage === "edit" ? <section className={`panel ${styles.editPanel}`}>
        <div className={styles.navigator}><h2>逐题编辑</h2><label>选择题目<select aria-label="选择编辑的题目" value={selected} onChange={(event) => setSelected(Number(event.target.value))}>{drafts.map((draft, index) => <option key={index} value={index}>{index + 1}. {draft.word || "未填写单词"}</option>)}</select></label></div>
        <div className={styles.fields}>{fields.map(({ key, label, limit, multiline }) => <label key={key} className={multiline ? styles.wide : undefined}>{label}{multiline ? <textarea value={drafts[selected][key]} onChange={(event) => editField(key, event.target.value)} maxLength={limit} rows={3} /> : <input value={drafts[selected][key]} onChange={(event) => editField(key, event.target.value)} maxLength={limit} />}</label>)}</div>
        <div className={styles.pagination}><button className="button button-quiet" type="button" disabled={selected === 0} onClick={() => setSelected(selected - 1)}><ArrowLeft size={14} />上一题</button><span>{selected + 1} / {drafts.length}</span><button className="button button-quiet" type="button" disabled={selected === drafts.length - 1} onClick={() => setSelected(selected + 1)}>下一题<ArrowRight size={14} /></button></div>
      </section> : <section className={`panel ${styles.previewPanel}`} aria-label="全部题目预览">
        <div className={styles.navigator}><div><span className="section-kicker">保存前核对</span><h2>全部 {drafts.length} 道题预览</h2></div><button type="button" className="button button-quiet" onClick={() => { setStage("edit"); setAgreed(false); setError(""); }}><Pencil size={14} />继续编辑</button></div>
        <p className={styles.muted}>格式校验不判断教学质量，请确认例句、正确释义与三个干扰项适合当前语境。</p>
        <div className={styles.previewGrid}>{preview?.words.map((word, index) => <article className={styles.question} key={index}><h3>{index + 1}. {word.word}</h3><small>{[word.phonetic, word.partOfSpeech, word.unit].filter(Boolean).join(" · ")}</small><p>{word.context}</p><strong>{word.prompt}</strong><div className={styles.choices}>{word.choices.map((choice, choiceIndex) => <span className={choiceIndex === word.answerIndex ? styles.correct : undefined} key={choiceIndex}>{String.fromCharCode(65 + choiceIndex)} · {choice}{choiceIndex === word.answerIndex && <Check size={14} />}</span>)}</div><p className={styles.explanation}>{word.explanation || "未填写解析"}</p><button className="text-link" type="button" onClick={() => { setSelected(index); setStage("edit"); setAgreed(false); setError(""); }}>修改这道题<Pencil size={13} /></button></article>)}</div>
      </section>}
      <section className={`panel ${styles.savePanel}`}>
        <label className={styles.name}>新版本名称<input value={name} onChange={(event) => { setName(event.target.value); setAgreed(false); setError(""); }} maxLength={40} /><small>仅在创建新版本时使用；复用内容时沿用已有名称。</small></label>
        <p className={styles.muted}>内容来源：{original.source}</p>
        {stage === "preview" && <label className={styles.agreement}><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} /><span>我已检查全部题目，有权使用修改后的内容，并理解上述版本与学习记录规则。</span></label>}
        <div className={styles.actions}><button className="button button-quiet" type="button" onClick={cancel}>取消，不保存</button>{stage === "edit" ? <button className="button button-primary" type="submit"><Eye size={15} />校验并预览全部题目</button> : <button className="button button-primary" type="submit" disabled={!agreed || !candidate || sync.phase === "loading"}><Save size={15} />{candidate?.kind === "new" ? "保存新版本" : "使用已有版本"}</button>}</div>
      </section>
    </form>
  </div>;
}
