"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { guestPreview } from "@/lib/guest-preview";
import { ArrowRight, Sparkles } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { browserDictionaryLoader } from "@/lib/dictionary-search";
import { readDictEntry } from "@/lib/official-books-client";
import type { StudyProgress } from "@/lib/study-engine";
import { importWordbook } from "@/lib/study-progress";
import {
  buildSmartImportWords,
  extractWordsFromText,
  type ExtractedCandidate,
  type ExtractionProgress,
  type ExtractWordsResult,
} from "@/lib/text-word-extractor";
import { hasTarget, makeImportedBook, MAX_BOOKS, MAX_WORDS } from "@/lib/wordbook-import";
import styles from "./smart-text-importer.module.css";

const ARTICLE_SAMPLE =
  "Modern cities must allocate resources wisely to build resilient infrastructure that protects the local environment. When research teams collaborate on a clear long-term strategy, sustainable innovation becomes practical rather than purely theoretical.";

const WORD_LIST_SAMPLE = [
  "allocate",
  "resilient",
  "sustainable",
  "infrastructure",
  "collaborate",
  "innovate",
  "assess",
  "retain",
].join("\n");

function previewExample(
  candidate: ExtractedCandidate,
  useSourceSentences: boolean,
): { label: string; text: string } {
  if (useSourceSentences && candidate.sourceSentence && hasTarget(candidate.sourceSentence, candidate.word)) {
    return { label: "原文例句", text: candidate.sourceSentence };
  }
  if (candidate.dictExample) {
    return { label: "词库例句", text: candidate.dictExample };
  }
  if (useSourceSentences && candidate.sourceSentence) {
    return { label: "原文语境", text: candidate.sourceSentence };
  }
  return {
    label: "语境例句",
    text: `In context, "${candidate.word}" means ${candidate.meaning}.`,
  };
}

export function SmartTextImporter({
  progress,
  owner,
  onCheckOwner,
  onSuccess,
}: {
  progress: StudyProgress;
  owner: string;
  onCheckOwner: () => boolean;
  onSuccess: (name: string, count: number) => void;
}) {
  const sync = useAccountSync();
  const [rawText, setRawText] = useState("");
  const [skipStop, setSkipStop] = useState(true);
  const [skipLearned, setSkipLearned] = useState(true);
  const [useSourceSentences, setUseSourceSentences] = useState(true);
  const [step, setStep] = useState<ExtractionProgress | null>(null);
  const extracting = step !== null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExtractWordsResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const [name, setName] = useState("阅读生词本");
  const [source, setSource] = useState("个人阅读摘录 · 词舟总词库补全");
  const [agreed, setAgreed] = useState(false);

  const mountedRef = useRef(true);
  const run = useRef<AbortController | null>(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      run.current?.abort();
    };
  }, []);

  const learnedIds = useMemo(
    () => new Set(Object.keys(progress.words ?? {})),
    [progress.words],
  );

  const selectedCandidates = useMemo(() => {
    if (!result) return [];
    return result.candidates.filter((c) => selectedIds.has(c.id)).slice(0, MAX_WORDS);
  }, [result, selectedIds]);

  function resetExtraction() {
    run.current?.abort();
    run.current = null;
    setStep(null);
    setError("");
    setResult(null);
    setSelectedIds(new Set());
  }

  function changeText(text: string) {
    resetExtraction();
    setRawText(text);
  }

  async function handleExtract() {
    if (run.current || busy || !rawText.trim()) return;
    if (!onCheckOwner()) return;
    resetExtraction();
    const controller = new AbortController();
    run.current = controller;
    try {
      const extracted = await extractWordsFromText(
        rawText,
        browserDictionaryLoader,
        readDictEntry,
        {
          signal: controller.signal,
          onProgress: setStep,
          skipStopWords: skipStop,
          skipLearnedIds: skipLearned ? learnedIds : undefined,
        },
      );
      if (!mountedRef.current || controller.signal.aborted || !onCheckOwner()) return;
      setResult(extracted);
      setSelectedIds(new Set(extracted.candidates.slice(0, MAX_WORDS).map((c) => c.id)));
    } catch {
      if (!mountedRef.current || controller.signal.aborted) return;
      setError("词典未能加载完整。原文已保留，请检查网络后重新识别。");
    } finally {
      if (mountedRef.current && run.current === controller) {
        run.current = null;
        setStep(null);
      }
    }
  }

  function selectTop100() {
    if (!result) return;
    setSelectedIds(new Set(result.candidates.slice(0, MAX_WORDS).map((c) => c.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function toggleCandidate(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (next.size >= MAX_WORDS) return prev;
      next.add(id);
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittedRef.current || extracting || busy || !selectedCandidates.length || !agreed) return;
    if (!onCheckOwner()) return;
    if ((currentAccount()?.id ?? "guest") !== owner) return;

    setBusy(true);
    setError("");
    try {
      const words = buildSmartImportWords(selectedCandidates, { useSourceSentences });
      const trimmedName = name.trim();
      const book = makeImportedBook(trimmedName, source, words, new Date().toISOString());
      importWordbook(book);
      submittedRef.current = true;
      onSuccess(trimmedName, words.length);
    } catch (err) {
      setError((err as Error).message || "生成词书失败，请稍后重试。");
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.wrapper}
      onSubmit={handleSubmit}
      data-unsaved-draft={rawText.trim() || result || agreed ? "true" : undefined}
    >
      <div className="import-step">
        <span>01</span>
        <div>
          <h2>粘贴文章或纯词单</h2>
          <p>自动识别英文词形并匹配词舟总词库，补全音标、释义与例句</p>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sampleBar}>
          <span className={styles.sampleLabel}>快速试用：</span>
          <button
            type="button"
            className={styles.sampleBtn}
            onClick={() => changeText(ARTICLE_SAMPLE)}
          >
            填入外刊段落示例
          </button>
          <button
            type="button"
            className={styles.sampleBtn}
            onClick={() => changeText(WORD_LIST_SAMPLE)}
          >
            填入纯词单示例
          </button>
        </div>

        <textarea
          className={styles.textarea}
          aria-label="粘贴英文文章或单词列表"
          value={rawText}
          onChange={(event) => changeText(event.target.value)}
          placeholder="在此粘贴英文阅读段落、外刊摘录，或每行一个单词的纯词单（最多提取 400 个不重复词形，单本词书最多选 100 词）…"
        />

        <div className={styles.optionsRow}>
          <label className={styles.optionCheck}>
            <input
              type="checkbox"
              checked={skipStop}
              onChange={(event) => { resetExtraction(); setSkipStop(event.target.checked); }}
            />
            <span>过滤基础停用词</span>
          </label>
          <label className={styles.optionCheck}>
            <input
              type="checkbox"
              checked={skipLearned}
              onChange={(event) => { resetExtraction(); setSkipLearned(event.target.checked); }}
            />
            <span>跳过已学单词</span>
          </label>
          <label className={styles.optionCheck}>
            <input
              type="checkbox"
              checked={useSourceSentences}
              onChange={(event) => setUseSourceSentences(event.target.checked)}
            />
            <span>优先保留原文例句</span>
          </label>
        </div>

        <div className={styles.extractRow}>
          <button
            type="button"
            className={`button button-primary ${styles.extractBtn}`}
            disabled={extracting || busy || !rawText.trim()}
            onClick={() => void handleExtract()}
          >
            <Sparkles size={15} />
            {extracting ? "正在检索词库…" : "智能识别词条"}
          </button>
          {step ? <>
            <button type="button" className="button button-quiet" onClick={resetExtraction}>取消识别</button>
            <span className={styles.extractProgress} role="status">
              {step.phase === "lookup" ? "匹配词形" : "补全释义与例句"} · {step.completed} / {step.total}
              <progress max={step.total || 1} value={step.completed} aria-label="词条识别进度" />
            </span>
          </> : <span className={styles.extractHint}>
            识别在浏览器中完成。编辑原文或筛选条件后，请重新识别。
          </span>}
        </div>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className={styles.section}>
          <div className={styles.summaryBanner} role="status">
            <span>
              识别到 {result.candidates.length} 个词条 · 已过滤 {result.skippedStopCount} 个停用词 · 跳过 {result.skippedLearnedCount} 个已学词 · {result.unmatchedTokens.length} 个未收录
            </span>
            <span className={styles.modeBadge}>
              {result.isWordList ? "纯词单模式" : "文章摘录模式"}
            </span>
          </div>

          {result.unmatchedTokens.length > 0 && (
            <p className={styles.unmatchedNote}>
              未收录词条：{result.unmatchedTokens.slice(0, 12).join("、")}
              {result.unmatchedTokens.length > 12
                ? ` 等共 ${result.unmatchedTokens.length} 个`
                : ""}
            </p>
          )}

          {result.candidates.length > 0 ? (
            <>
              <div className={styles.candidateToolbar}>
                <div className={styles.toolbarActions}>
                  <button
                    type="button"
                    className={styles.toolbarBtn}
                    onClick={selectTop100}
                  >
                    全选前 100 词
                  </button>
                  <button
                    type="button"
                    className={styles.toolbarBtn}
                    onClick={clearSelection}
                  >
                    清空选择
                  </button>
                </div>
                <span className={styles.selectedCount}>
                  已选 <strong>{selectedCandidates.length}</strong> / {MAX_WORDS} 词
                </span>
              </div>

              <div className={styles.candidateGrid}>
                {result.candidates.map((candidate) => {
                  const checked = selectedIds.has(candidate.id);
                  const limitReached = !checked && selectedIds.size >= MAX_WORDS;
                  const example = previewExample(candidate, useSourceSentences);
                  return (
                    <label
                      key={candidate.id}
                      className={`${styles.candidateCard} ${
                        checked ? styles.candidateCardChecked : ""
                      } ${limitReached ? styles.candidateCardDisabled : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={limitReached}
                        onChange={() => toggleCandidate(candidate.id)}
                      />
                      <div className={styles.candidateBody}>
                        <div className={styles.candidateHead}>
                          <span className={styles.candidateWord}>{candidate.word}</span>
                          {candidate.phonetic && (
                            <span className={styles.candidatePhonetic}>
                              {candidate.phonetic}
                            </span>
                          )}
                          {candidate.pos && (
                            <span className={styles.candidatePos}>{candidate.pos}</span>
                          )}
                        </div>
                        <p className={styles.candidateMeaning}>{candidate.meaning}</p>
                        <p className={styles.candidateExample}>
                          [{example.label}] {example.text}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          ) : (
            <div className={styles.emptyNotice}>
              暂未匹配到可加入词书的新词条，可尝试取消“过滤基础停用词”或“跳过已学单词”后重试。
            </div>
          )}
        </div>
      )}

      <hr className={styles.divider} />

      <div className="import-step">
        <span>02</span>
        <div>
          <h2>给词书起个名字</h2>
          <p>
            自定义词书 {progress.customBooks?.length ?? 0} / {MAX_BOOKS} 本
          </p>
        </div>
      </div>

      <div className="auth-form">
        <label>
          词书名称
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={40}
            placeholder="例如：阅读生词本"
            required
          />
        </label>
        <label>
          内容来源
          <input
            value={source}
            onChange={(event) => setSource(event.target.value)}
            maxLength={200}
            placeholder="例如：个人阅读摘录 · 词舟总词库补全"
            required
          />
        </label>
        <label className="auth-checkbox">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            required
          />
          <span>我确认有权使用这些词条、释义和例句。</span>
        </label>
      </div>

      <button
        className="button button-primary import-submit"
        disabled={
          extracting ||
          busy ||
          !selectedCandidates.length ||
          !agreed ||
          !name.trim() ||
          !source.trim() ||
          sync.phase === "loading"
        }
        type="submit"
      >
        生成词书并设为当前
        <ArrowRight size={16} />
      </button>
      <p className="import-save-note">
        {sync.account
          ? "保存到当前账号，自动同步到其他设备。"
          : guestPreview ? "词书和进度只保存在当前浏览器。" : "保存在当前浏览器；登录或注册后可合并到账号。"}
      </p>
    </form>
  );
}
