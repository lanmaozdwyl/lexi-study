"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { Check, KeyRound, Sparkles, Volume2, X } from "lucide-react";
import {
  BYOK_PROVIDER_PRESETS,
  DEFAULT_BYOK_STORAGE,
  clearByokConfig,
  isByokConfigured,
  readByokConfig,
  saveByokConfig,
  subscribeByokConfig,
  testByokConnection,
  type ByokConfig,
  type ByokProviderPresetId,
  type ByokStorageScope,
} from "@/lib/byok-ai";
import { currentLearningScope } from "@/lib/learning-scope";
import type { PolysemySense } from "@/lib/polysemy";
import type { DictExample } from "@/lib/question-builder";
import {
  buildProductionChallenge,
  evaluateProductionSubmission,
  readStudyTrack,
  saveStudyTrack,
  STUDY_TRACK_OPTIONS,
  subscribeStudyTrack,
  type ProductionGradeResult,
  type ProductionTaskKind,
  type StudyTrack,
} from "@/lib/study-ai-lesson";
import type { WordItem } from "@/lib/study-data";
import styles from "./study-ai-step.module.css";

export function useStudyTrack(): StudyTrack {
  return useSyncExternalStore(subscribeStudyTrack, readStudyTrack, () => "normal");
}

export function useByokReady(): { ready: boolean; config: ByokConfig | null } {
  const config = useSyncExternalStore(subscribeByokConfig, readByokConfig, () => null);
  return { ready: isByokConfigured(config), config };
}

export function StudyTrackSwitch() {
  const track = useStudyTrack();
  const { ready } = useByokReady();

  return (
    <div className={styles.trackSwitch} role="group" aria-label="学习轨道模式">
      {STUDY_TRACK_OPTIONS.map((opt) => {
        const active = track === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-label={opt.label}
            aria-pressed={active}
            title={opt.hint}
            className={`${styles.trackBtn} ${active ? styles.trackBtnActive : ""}`}
            onClick={() => saveStudyTrack(opt.id)}
          >
            {opt.id === "ai" && <Sparkles size={12} aria-hidden />}
            <span className={styles.trackFull}>{opt.shortLabel}</span>
            <span className={styles.trackCompact} aria-hidden>{opt.id === "ai" ? "深潜" : "普通"}</span>
            {opt.id === "ai" && ready && <span className={styles.aiReadyDot} title="AI 模型已就绪" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

export function PolysemyAndAiSection({
  word,
  track,
  otherSenses,
  dictExamples,
  dictCollocations,
  knownForms,
  onSpeakText,
}: {
  word: WordItem;
  track: StudyTrack;
  otherSenses: readonly PolysemySense[];
  dictExamples?: readonly DictExample[];
  dictCollocations?: readonly string[];
  knownForms?: readonly [string, string][];
  onSpeakText: (text: string) => void;
}) {
  const { ready: aiReady, config: aiConfig } = useByokReady();
  const [manualOpen, setManualOpen] = useState(false);
  const [kind, setKind] = useState<ProductionTaskKind>("zh-to-en");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showRef, setShowRef] = useState(false);
  const [result, setResult] = useState<ProductionGradeResult | null>(null);
  const [configModalOpen, setConfigModalOpen] = useState(false);

  const showLesson = track === "ai" || manualOpen;
  const challenge = useMemo(
    () => buildProductionChallenge(word, dictExamples, dictCollocations),
    [word, dictExamples, dictCollocations],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!draft.trim()) {
      setError(kind === "zh-to-en" ? "请先输入你的英文译句。" : `请先用 ${word.word} 写一句英文。`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const graded = await evaluateProductionSubmission({
        challenge,
        kind,
        userSentence: draft,
        knownForms,
      });
      setResult(graded);
    } catch (err) {
      // If online AI call fails (e.g. bad key or CORS), show error AND offer 1-click offline fallback
      const msg = err instanceof Error ? err.message : "AI 请求未完成，请检查网络或密钥。";
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleOfflineFallback() {
    if (!draft.trim()) return;
    const graded = await evaluateProductionSubmission({
      challenge,
      kind,
      userSentence: draft,
      knownForms,
      forceLocal: true,
    });
    setError("");
    setResult(graded);
  }

  return (
    <>
      {(otherSenses.length > 0 || !showLesson) && (
        <div
          className={`${styles.polysemyBox} ${track === "normal" ? styles.normalOnlyDesktop : ""}`}
          role="region"
          aria-label="多义拓展与造句入口"
        >
          <div className={styles.polysemyHeader}>
            <span className={styles.polysemyTag}>
              {otherSenses.length > 0 ? "常用另一义 · 熟词生义" : "主动输出强化"}
            </span>
            {!showLesson && (
              <button
                type="button"
                className={styles.trySentenceBtn}
                onClick={() => setManualOpen(true)}
              >
                用这个词中译英造句 →
              </button>
            )}
          </div>
          {otherSenses.map((sense, idx) => (
            <div key={`${sense.meaning}-${idx}`} className={styles.polysemyItem}>
              <div className={styles.polysemyMain}>
                <span className={styles.posChip}>{sense.posZh}</span>
                <strong>{sense.meaning}</strong>
                {sense.phonetic && sense.phonetic !== word.phonetic && (
                  <span lang="en">{sense.phonetic}</span>
                )}
                {sense.phrase && (
                  <button
                    type="button"
                    className={styles.phraseBtn}
                    onClick={() => onSpeakText(sense.phrase!)}
                  >
                    <Volume2 size={12} aria-hidden />
                    <span lang="en">{sense.phrase}</span>
                    {sense.phraseZh && <small>· {sense.phraseZh}</small>}
                  </button>
                )}
              </div>
              {sense.en && (
                <p className={styles.polysemyExample}>
                  <span lang="en">{sense.en}</span>
                  {sense.zh ? ` ${sense.zh}` : ""}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {showLesson && (
        <section className={styles.lessonCard} aria-label="中译英与造句练习">
          <div className={styles.lessonTop}>
            <div className={styles.kindTabs} role="tablist" aria-label="输出练习方式">
              <button
                type="button"
                role="tab"
                aria-selected={kind === "zh-to-en"}
                className={`${styles.kindTab} ${kind === "zh-to-en" ? styles.kindTabActive : ""}`}
                onClick={() => {
                  setKind("zh-to-en");
                  setResult(null);
                  setError("");
                }}
              >
                中译英造句
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kind === "free-sentence"}
                className={`${styles.kindTab} ${kind === "free-sentence" ? styles.kindTabActive : ""}`}
                onClick={() => {
                  setKind("free-sentence");
                  setResult(null);
                  setError("");
                }}
              >
                自由造句
              </button>
            </div>
            <button
              type="button"
              className={`${styles.aiConfigBtn} ${aiReady ? styles.aiConfigBtnReady : ""}`}
              onClick={() => setConfigModalOpen(true)}
            >
              <KeyRound size={13} aria-hidden />
              <span>{aiReady ? `AI 已接入 · ${aiConfig?.model}` : "接入 AI 模型实时批改"}</span>
            </button>
          </div>

          <div className={styles.promptBox}>
            {kind === "zh-to-en" ? (
              <>
                <p className={styles.promptZh}>请译成英文：{challenge.zhPrompt}</p>
                <p className={styles.promptHint}>
                  要求用上 <strong lang="en">{word.word}</strong>（{word.meaning}）
                  {challenge.collocationHint ? ` · 搭配参考：${challenge.collocationHint}` : ""}
                </p>
              </>
            ) : (
              <>
                <p className={styles.promptZh}>
                  请用 <span lang="en">{word.word}</span>（{word.meaning}）自由造一个英文句子
                </p>
                {challenge.collocationHint && (
                  <p className={styles.promptHint}>常用搭配参考：{challenge.collocationHint}</p>
                )}
              </>
            )}
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <textarea
              className={styles.textarea}
              aria-label="输入英文译句或造句"
              placeholder={
                kind === "zh-to-en"
                  ? `用 ${word.word} 把上面的中文翻译成英文…`
                  : `用 ${word.word} 写一句自然的英文…`
              }
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {error && (
              <p className={styles.errorMsg} role="alert">
                {error}{" "}
                {aiReady && draft.trim() && (
                  <button
                    type="button"
                    className={styles.trySentenceBtn}
                    onClick={() => { void handleOfflineFallback(); }}
                  >
                    改用离线参考批改
                  </button>
                )}
              </p>
            )}
            <div className={styles.actions}>
              <div className={styles.actionGroup}>
                <button type="submit" className="button button-primary" disabled={busy}>
                  {busy ? "正在批改…" : aiReady ? "AI 批改句子" : "提交批改（离线参考）"}
                </button>
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => setShowRef((v) => !v)}
                >
                  {showRef ? "收起参考句" : "看参考英文句"}
                </button>
              </div>
              {!aiReady && (
                <small style={{ color: "var(--ink-soft)", fontSize: "12px" }}>
                  未配 AI Key 时提供离线参考比对；点右上角可接入 DeepSeek / 硅基流动等模型
                </small>
              )}
            </div>
          </form>

          {showRef && !result && (
            <div className={styles.rewriteRow}>
              <strong>参考英文：</strong>
              <span lang="en">{challenge.referenceEn}</span>
              <button
                type="button"
                className={styles.speakBtn}
                onClick={() => onSpeakText(challenge.referenceEn)}
              >
                <Volume2 size={12} aria-hidden />朗读
              </button>
            </div>
          )}

          {result && (
            <div className={styles.gradeBox} role="status">
              <div className={styles.gradeHead}>
                <span className={`${styles.scoreBadge} ${result.passed ? styles.scorePass : styles.scoreReview}`}>
                  {result.passed && <Check size={13} aria-hidden />}
                  {result.source === "ai" ? "AI 实时批改" : "离线参考批改"} · {result.score} 分
                </span>
              </div>
              <p style={{ margin: 0 }}>{result.explanation}</p>
              {result.issues.length > 0 && (
                <ul className={styles.issuesList}>
                  {result.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}
              {result.naturalRewrites.map((rw, idx) => (
                <div key={idx} className={styles.rewriteRow}>
                  <strong>{result.source === "ai" ? "地道表达：" : "参考英文："}</strong>
                  <span lang="en">{rw}</span>
                  <button type="button" className={styles.speakBtn} onClick={() => onSpeakText(rw)}>
                    <Volume2 size={12} aria-hidden />朗读
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {configModalOpen && (
        <InlineByokModal
          initial={aiConfig}
          onClose={() => setConfigModalOpen(false)}
        />
      )}
    </>
  );
}

export function InlineByokModal({
  initial,
  onClose,
}: {
  initial: ByokConfig | null;
  onClose: () => void;
}) {
  const defaultPreset = BYOK_PROVIDER_PRESETS[0];
  const [draftOwner] = useState(currentLearningScope);
  const [provider, setProvider] = useState<ByokProviderPresetId>(initial?.provider ?? defaultPreset.id);
  const [baseUrl, setBaseUrl] = useState(initial?.baseUrl ?? defaultPreset.baseUrl);
  const [model, setModel] = useState(initial?.model ?? defaultPreset.defaultModel);
  const [apiKey, setApiKey] = useState(initial?.apiKey ?? "");
  const [storage, setStorage] = useState<ByokStorageScope>(initial?.storage ?? DEFAULT_BYOK_STORAGE);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");

  function selectPreset(id: ByokProviderPresetId) {
    const preset = BYOK_PROVIDER_PRESETS.find((p) => p.id === id) ?? defaultPreset;
    setProvider(id);
    setBaseUrl(preset.baseUrl || "http://127.0.0.1:11434/v1");
    setModel(preset.defaultModel || "qwen2.5:7b");
    setErr("");
    setStatus("");
  }

  async function handleTest() {
    setTesting(true);
    setErr("");
    setStatus("");
    try {
      const res = await testByokConnection({ provider, baseUrl, model, apiKey, storage });
      setStatus(`连接成功（${res.model} · ${res.latencyMs}ms）`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "连接失败，请检查地址与密钥。");
    } finally {
      setTesting(false);
    }
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErr("");
    try {
      saveByokConfig({ provider, baseUrl, model, apiKey, storage }, draftOwner);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "配置无效，请检查后重试。");
    }
  }

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="配置 AI 批改模型">
      <form className={styles.modal} onSubmit={handleSave}>
        <div className={styles.modalHeader}>
          <h3>接入 AI 实时批改模型</h3>
          <button type="button" className={styles.closeBtn} aria-label="关闭 AI 配置" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className={styles.modalHint}>
          密钥仅保存在你自己的浏览器本地，由浏览器直连所选模型接口，不经过词舟服务器。推荐使用{" "}
          <strong>DeepSeek</strong> 或 <strong>硅基流动 SiliconFlow</strong>（国内直连、极低成本甚至有免费模型），或本机{" "}
          <strong>Ollama</strong>。
        </p>
        <div className={styles.presetRow}>
          {BYOK_PROVIDER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`${styles.presetChip} ${provider === preset.id ? styles.presetChipActive : ""}`}
              onClick={() => selectPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <label className={styles.fieldLabel}>
          <span>API Base URL</span>
          <input
            className={styles.fieldInput}
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.deepseek.com/v1"
          />
        </label>
        <label className={styles.fieldLabel}>
          <span>模型名称（Model）</span>
          <input
            className={styles.fieldInput}
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="deepseek-chat"
          />
        </label>
        <label className={styles.fieldLabel}>
          <span>API Key（本机 Ollama 可随便填 ollama）</span>
          <input
            className={styles.fieldInput}
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-..."
            autoComplete="off"
          />
        </label>
        <label className={styles.fieldLabel}>
          <span>保存范围</span>
          <select
            className={styles.fieldInput}
            value={storage}
            onChange={(e) => setStorage(e.target.value as ByokStorageScope)}
          >
            <option value="session">仅本次标签页会话有效</option>
            <option value="local">保存在此浏览器，退出账号时清除</option>
          </select>
        </label>
        {err && <p className={styles.errorMsg} role="alert">{err}</p>}
        {status && <p className={styles.statusMsg} role="status">{status}</p>}
        <div className={styles.actions}>
          <div className={styles.actionGroup}>
            <button type="submit" className="button button-primary">保存并启用</button>
            <button type="button" className="button button-soft" disabled={testing} onClick={() => { void handleTest(); }}>
              {testing ? "测试中…" : "测试连接"}
            </button>
          </div>
          {initial && (
            <button
              type="button"
              className="button button-quiet"
              onClick={() => {
                clearByokConfig();
                onClose();
              }}
            >
              清除密钥
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
