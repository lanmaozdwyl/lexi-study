"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorLabels, MAX_TRANSLATION_LENGTH, validateFeedback, type PracticeCatalog, type TranslationFeedback } from "@/lib/ai/feedback";
import styles from "./ai-practice.module.css";

type Draft = { wordId: string; translation: string };
type Result = Draft & { feedback: TranslationFeedback };
const draftKey = (id: string) => `lexi-ai-draft-v1:${id}`;
class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, { cache: "no-store", credentials: "same-origin", ...init });
  const data = await response.json();
  if (!response.ok) throw new RequestError(response.status, data.error ?? "操作未完成，请重试。");
  return data;
}
export function AiPractice() {
  const [catalog, setCatalog] = useState<PracticeCatalog | null>(null);
  const [draft, setDraft] = useState<Draft>({ wordId: "", translation: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const accountRef = useRef<string | null>(null);
  const loadVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true); setError("");
    try {
      const next: PracticeCatalog = await request("/api/ai/feedback");
      if (version !== loadVersion.current) return;
      if (accountRef.current !== next.account.id) {
        let restored: Draft | undefined;
        try {
          const text = sessionStorage.getItem(draftKey(next.account.id));
          if (text) {
            const saved = JSON.parse(text);
            if (typeof saved.wordId === "string" && typeof saved.translation === "string" && saved.translation.length <= MAX_TRANSLATION_LENGTH) restored = saved;
          }
        } catch { setStorageNotice("浏览器无法恢复草稿；离开前请复制译文。"); }
        setDraft(restored ?? { wordId: next.words[0]?.id ?? "", translation: "" });
        setResult(null);
      }
      accountRef.current = next.account.id;
      setCatalog(next); setNeedsLogin(false);
    } catch (cause) {
      if (version !== loadVersion.current) return;
      if (cause instanceof RequestError && cause.status === 401) {
        setNeedsLogin(true); setCatalog(null);
      } else {
        setError("暂时无法读取词条，请检查网络后刷新。");
      }
    } finally { if (version === loadVersion.current) setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    const onFocus = () => { if (!busyRef.current) void load(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  function changeDraft(next: Draft) {
    setDraft(next); setResult(null); setError("");
    const id = accountRef.current;
    if (id) {
      try { sessionStorage.setItem(draftKey(id), JSON.stringify(next)); }
      catch { setStorageNotice("浏览器无法保存草稿；本页内仍保留译文，离开前请复制。"); }
    }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || loading || !catalog?.configured || isPublicUnavailable || !selected) return;
    busyRef.current = true; setBusy(true); setError(""); setResult(null);
    const submitted = { ...draft };
    const accountId = catalog.account.id;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const data = await request("/api/ai/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ accountId, ...submitted }),
      });
      // Recheck the cookie's account before displaying an answer after another tab switched accounts.
      const current: PracticeCatalog = await request("/api/ai/feedback", { signal: controller.signal });
      if (current.account.id !== accountId) {
        setCatalog(null); setNeedsLogin(false);
        throw new RequestError(409, "账号已切换，请刷新练习后重试。原账号草稿仍保留在本标签页。");
      }
      if (data.source !== "model") throw new Error("未收到可验证的模型反馈，请重试。");
      setResult({ ...submitted, feedback: validateFeedback(data.feedback) });
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "点评未完成，请检查网络后重试。你的译文已保留。");
      if (cause instanceof RequestError && cause.status === 401) { setNeedsLogin(true); setCatalog(null); }
      if (cause instanceof RequestError && cause.status === 409) setCatalog(null);
    } finally { clearTimeout(timer); busyRef.current = false; setBusy(false); }
  }

  // Keep the visible answer bound to the exact question and translation that produced it.
  const publicMode = catalog?.publicMode;
  const isPublicUnavailable = publicMode === "coming-soon" || publicMode === "hidden";
  const selected = catalog?.words.find((word) => word.id === draft.wordId);
  const shown = selected && result && result.wordId === draft.wordId && result.translation === draft.translation ? result.feedback : null;
  return <div className={styles.page}>
    <header><span className="section-kicker">AI 翻译试用</span><h1>把理解，写成自己的话。</h1><p>阅读英文例句，写下中文翻译，获取解释和改进建议。</p></header>
    <section className={styles.service} aria-live="polite">
      <strong>{catalog ? catalog.serviceMessage : "登录后开始翻译练习"}</strong>
      {isPublicUnavailable ? (
        <p>当前提交入口已暂停，不会接收译文或产生外部模型调用。</p>
      ) : (
        <p>点评由模型生成，可能有误，可结合原句核对。本阶段仅供练习，不计入学习统计。</p>
      )}
      {catalog?.configured && <p>提交时，例句、目标词释义、解析和你的译文会发送给已配置的 AI 服务。</p>}
    </section>
    {loading && <p role="status">正在检查账号与可用词条…</p>}
    {error && <div className={styles.error} role="alert">{error}</div>}
    {needsLogin && <p><Link className="button button-primary" href="/account">前往登录</Link></p>}
    {!loading && <button type="button" className="button button-quiet" disabled={busy} onClick={() => { void load(); }}>刷新账号与词条</button>}
    {catalog && (isPublicUnavailable ? (
      <section className={styles.card} style={{ marginTop: "18px" }} aria-labelledby="ai-public-status-title">
        <span className="section-kicker">{publicMode === "coming-soon" ? "公测筹备中" : "当前未开放"}</span>
        <h2 id="ai-public-status-title">
          {publicMode === "coming-soon" ? "AI 翻译点评公测筹备中 · 暂未开放" : "AI 翻译入口当前未开放"}
        </h2>
        <p className={styles.identity} style={{ margin: "8px 0 14px" }}>当前账号：{catalog.account.displayName}</p>
        <p>
          {publicMode === "coming-soon"
            ? "我们正在完成公测限额、安全边界与模型质量核对。当前不会接收译文提交，也不会向外部模型发送请求。"
            : "当前版本暂未开放 AI 翻译点评提交，不会向外部模型发送任何译文或词条内容。"}
        </p>
        <p>你可以继续使用语境选择练习、错题复习、生词本与离线学习，既有学习进度不受影响。</p>
        <div className="account-actions">
          <Link className="button button-primary button-large" href="/study">开始语境学习</Link>
          <Link className="button button-quiet button-large" href="/app">返回学习首页</Link>
        </div>
      </section>
    ) : (
      <div className={styles.grid}>
        <form className={styles.card} onSubmit={submit}>
          <div className={styles.identity}>正在使用 {catalog.account.displayName} 的词条</div>
          <label htmlFor="ai-word">选择词条</label>
          <select id="ai-word" value={selected ? draft.wordId : ""} disabled={busy || loading} onChange={(event) => {
            // Switching explicitly replaces the current draft, as explained below the editor.
            changeDraft({ wordId: event.target.value, translation: "" });
          }}>
            {!selected && <option value="" disabled>请选择可用词条</option>}
            {catalog.words.map((word) => <option key={word.id} value={word.id}>{word.word} · {word.context}</option>)}
          </select>
          {selected ? <><span className={styles.caption}>请将整个句子译成中文</span><blockquote lang="en">{selected.context}</blockquote></> : <p role="status">{catalog.words.length ? "原词条暂不可用。请先复制需要保留的译文，再选择其他词条。" : "没有可用词条，请先同步词书后刷新。"}</p>}
          <label htmlFor="ai-translation">你的中文翻译</label>
          <textarea id="ai-translation" value={draft.translation} maxLength={MAX_TRANSLATION_LENGTH} rows={6} required disabled={busy} placeholder="写下你对整句的理解…" onChange={(event) => { changeDraft({ ...draft, translation: event.target.value }); }} aria-describedby="ai-draft-help" />
          <div id="ai-draft-help" className={styles.help}><span>草稿保存在当前标签页，按账号区分。切换词条会清空当前译文。</span><span>{draft.translation.length}/{MAX_TRANSLATION_LENGTH}</span></div>
          {storageNotice && <p role="status">{storageNotice}</p>}
          <button className="button button-primary" type="submit" disabled={busy || loading || !catalog.configured || !selected || !draft.translation.trim()}>{busy ? "正在生成点评…" : "提交并获取 AI 点评"}</button>
          {busy && <p role="status">点评需要一点时间，请保留此页面。</p>}
        </form>
        <section className={styles.card} aria-live="polite" aria-busy={busy}>
          <span className="section-kicker">翻译点评</span>
          {shown ? <>
            <h2 className={shown.passed ? styles.passed : styles.improve}>{shown.passed ? "核心含义已表达准确" : "再完善一下这份译文"}</h2>
            <p className={styles.caption}>AI 模型反馈</p>
            <div className={styles.tags}>{shown.errorTypes.map((type) => <span key={type}>{errorLabels[type]}</span>)}</div>
            <h3>为什么这样评价</h3><p className={styles.feedback}>{shown.explanation}</p>
            <h3>参考译文</h3><p className={styles.reference}>{shown.referenceTranslation}</p>
            <h3>改进建议</h3>{shown.suggestions.length ? <ul>{shown.suggestions.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>可以尝试用另一种自然的中文表达。</p>}
          </> : <div className={styles.empty}><h2>给每次练习一点启发</h2><p>提交译文后，这里会显示判断、错误类型、解释、参考译文和改进建议。</p>{catalog.configured ? <p>先表达自己的理解，再参考反馈修改。</p> : <p>尚未配置可用的 AI 服务，当前不会生成点评。</p>}</div>}
        </section>
      </div>
    ))}
  </div>;
}
