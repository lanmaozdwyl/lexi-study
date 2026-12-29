"use client";

import { wordClassLabel } from "@/lib/learner-gloss";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  NotebookPen,
  PenLine,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { currentLearningScope } from "@/lib/learning-scope";
import { errorLabels, type TranslationFeedback } from "@/lib/ai/feedback";
import {
  BYOK_EXAMPLE_SCENES,
  BYOK_PROVIDER_PRESETS,
  clearByokConfig,
  DEFAULT_BYOK_STORAGE,
  isByokConfigured,
  readByokConfig,
  requestByokExamples,
  requestByokSentenceFeedback,
  requestByokTranslationFeedback,
  saveByokConfig,
  subscribeByokConfig,
  testByokConnection,
  validateByokBaseUrl,
  type ByokConfig,
  type ByokExampleScene,
  type ByokGeneratedExample,
  type ByokProviderPresetId,
  type ByokSentenceFeedback,
  type ByokStorageScope,
} from "@/lib/byok-ai";
import { useDictEntry, useOfficialBook } from "@/lib/official-books-client";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { dictEntryToWordItem } from "@/lib/question-builder";
import { catalogBooks, catalogBookWords, catalogWords } from "@/lib/study-catalog";
import type { WordItem } from "@/lib/study-data";
import { useStoredProgress } from "@/lib/study-progress";
import {
  localEnglish,
  playWordWithFallback,
  readAudioSource,
  selectVoice,
  subscribeAudioSource,
  type AudioSource,
} from "@/lib/word-audio";
import { MAX_NOTE_LENGTH, readWordNote, saveWordNote, subscribeWordNotes } from "@/lib/word-notes";
import styles from "./byok-ai-coach.module.css";

type CoachTab = "sentence" | "translation" | "examples";
type TranslationDirection = "en-to-zh" | "zh-to-en";

const subscribeNoop = () => () => {};
const MAX_DROPDOWN_OPTIONS = 120;
const MAX_TEXT_LENGTH = 1200;

function defaultConfigFromPreset(id: ByokProviderPresetId, storage: ByokStorageScope = DEFAULT_BYOK_STORAGE): ByokConfig {
  const preset = BYOK_PROVIDER_PRESETS.find((item) => item.id === id) ?? BYOK_PROVIDER_PRESETS[0];
  return {
    provider: preset.id,
    baseUrl: preset.baseUrl,
    model: preset.defaultModel,
    apiKey: "",
    storage,
  };
}

function errorMessageOf(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return "请求未完成，请检查网络与密钥设置后重试。";
}

function readEnglishVoices(): SpeechSynthesisVoice[] {
  try {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth || typeof synth.getVoices !== "function") return [];
    return localEnglish(synth.getVoices());
  } catch {
    return [];
  }
}

export function ByokAiCoach() {
  const ready = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const scope = useSyncExternalStore(subscribeByokConfig, currentLearningScope, () => null);
  if (!ready) {
    return (
      <div className="empty-state" role="status">
        正在载入 AI 私教工作台…
      </div>
    );
  }
  if (!scope) return <p role="status">请确认学习账号和浏览器存储权限后重新进入 AI 私教。</p>;
  return <ByokAiCoachClient key={scope} scope={scope} />;
}

function ByokAiCoachClient({ scope }: { scope: string }) {
  const owner = scope === "guest" ? "guest" : scope.slice("account:".length);
  const progress = useStoredProgress();
  const searchParams = useSearchParams();
  const queryWordParam = searchParams.get("word")?.trim() ?? "";

  const savedConfig = useSyncExternalStore(subscribeByokConfig, readByokConfig, () => null);
  const configured = isByokConfigured(savedConfig);
  const audioSource = useSyncExternalStore<AudioSource>(subscribeAudioSource, readAudioSource, () => "local");

  const activeBookId = progress.activeWordbook;
  const officialBookState = useOfficialBook(isOfficialBookId(activeBookId) ? activeBookId : undefined);
  const dictEntryState = useDictEntry(
    queryWordParam && isOfficialWordId(queryWordParam) ? queryWordParam : undefined,
  );

  // Config drawer state
  const [drawerOverride, setDrawerOverride] = useState<boolean | null>(null);
  const configOpen = drawerOverride ?? !configured;

  const [draft, setDraft] = useState<ByokConfig>(
    () => readByokConfig() ?? defaultConfigFromPreset("deepseek"),
  );
  const [showKey, setShowKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connFeedback, setConnFeedback] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);

  // Word selection
  const [wordFilter, setWordFilter] = useState("");
  const [manualWordId, setManualWordId] = useState<string | null>(null);

  // Coach workspace tabs & inputs
  const [activeTab, setActiveTab] = useState<CoachTab>("sentence");

  // Tab 1: sentence builder
  const [sentenceInput, setSentenceInput] = useState("");
  const [sentenceBusy, setSentenceBusy] = useState(false);
  const [sentenceError, setSentenceError] = useState("");
  const [sentenceResult, setSentenceResult] = useState<{
    wordId: string;
    input: string;
    feedback: ByokSentenceFeedback;
  } | null>(null);

  // Tab 2: contextual translation
  const [direction, setDirection] = useState<TranslationDirection>("en-to-zh");
  const [promptEditState, setPromptEditState] = useState<{ key: string; text: string } | null>(null);
  const [translationInput, setTranslationInput] = useState("");
  const [translationBusy, setTranslationBusy] = useState(false);
  const [translationError, setTranslationError] = useState("");
  const [translationResult, setTranslationResult] = useState<{
    wordId: string;
    direction: TranslationDirection;
    promptSentence: string;
    userText: string;
    feedback: TranslationFeedback;
  } | null>(null);

  // Tab 3: scene examples
  const [scene, setScene] = useState<ByokExampleScene>("daily");
  const [examplesBusy, setExamplesBusy] = useState(false);
  const [examplesError, setExamplesError] = useState("");
  const [examplesResult, setExamplesResult] = useState<{
    wordId: string;
    scene: ByokExampleScene;
    items: ByokGeneratedExample[];
  } | null>(null);
  const [savedExampleNoteIndex, setSavedExampleNoteIndex] = useState<number | null>(null);

  // TTS playback state
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => readEnglishVoices());
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState("");
  const stopAudioRef = useRef<(() => void) | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const refresh = () => setVoices(readEnglishVoices());
    const timers = [0, 400, 1600].map((ms) => window.setTimeout(refresh, ms));
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    synth?.addEventListener?.("voiceschanged", refresh);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      synth?.removeEventListener?.("voiceschanged", refresh);
    };
  }, []);

  useEffect(() => {
    const cancel = () => {
      stopAudioRef.current?.();
      stopAudioRef.current = undefined;
      setSpeakingKey(null);
    };
    const onVisibility = () => {
      if (document.hidden) cancel();
    };
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
      cancel();
      abortRef.current?.abort();
    };
  }, []);

  // Build available word list from current active book + queried dict entry
  const activeBookName = useMemo(
    () => catalogBooks(progress, true).find((book) => book.id === activeBookId)?.name ?? "当前词书",
    [progress, activeBookId],
  );

  const availableWords = useMemo<WordItem[]>(() => {
    const base = isOfficialBookId(activeBookId)
      ? officialBookState.words ?? catalogBookWords(activeBookId, progress, false)
      : catalogBookWords(activeBookId, progress, false);
    const pool = base.length > 0 ? base : catalogWords(progress, false);
    const result: WordItem[] = [];
    const seen = new Set<string>();

    if (dictEntryState.entry) {
      const queriedItem = dictEntryToWordItem(dictEntryState.entry);
      seen.add(queriedItem.id);
      result.push(queriedItem);
    }

    for (const item of pool) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
    return result;
  }, [activeBookId, officialBookState.words, progress, dictEntryState.entry]);

  const selectedWord = useMemo<WordItem | null>(() => {
    if (!availableWords.length) return null;
    if (manualWordId) {
      const manual = availableWords.find((item) => item.id === manualWordId);
      if (manual) return manual;
    }
    if (queryWordParam) {
      const lower = queryWordParam.toLowerCase();
      const matched = availableWords.find(
        (item) => item.id === queryWordParam || item.word.toLowerCase() === lower,
      );
      if (matched) return matched;
    }
    return availableWords[0];
  }, [availableWords, manualWordId, queryWordParam]);

  const filteredWords = useMemo(() => {
    const q = wordFilter.trim().toLowerCase();
    const list = q
      ? availableWords.filter(
          (item) =>
            item.word.toLowerCase().includes(q) ||
            item.meaning.toLowerCase().includes(q) ||
            item.unit.toLowerCase().includes(q),
        )
      : availableWords;
    const sliced = list.slice(0, MAX_DROPDOWN_OPTIONS);
    if (selectedWord && !sliced.some((item) => item.id === selectedWord.id)) {
      return [selectedWord, ...sliced.slice(0, MAX_DROPDOWN_OPTIONS - 1)];
    }
    return sliced;
  }, [availableWords, wordFilter, selectedWord]);

  const currentNote = useSyncExternalStore(
    subscribeWordNotes,
    () => (selectedWord ? readWordNote(owner, selectedWord.id) : ""),
    () => "",
  );

  // Derived prompt sentence for translation tab
  const defaultTranslationPrompt = useMemo(() => {
    if (!selectedWord) return "";
    if (direction === "en-to-zh") {
      return selectedWord.context;
    }
    if (selectedWord.contextZh?.trim()) {
      return selectedWord.contextZh.trim();
    }
    return `请用「${selectedWord.word}」（${selectedWord.meaning}）翻译一句贴合日常或职场场景的中文表达。`;
  }, [selectedWord, direction]);

  const promptScopeKey = `${selectedWord?.id ?? "none"}:${direction}`;
  const activePromptSentence =
    promptEditState?.key === promptScopeKey ? promptEditState.text : defaultTranslationPrompt;
  const isPromptModified =
    promptEditState?.key === promptScopeKey && promptEditState.text !== defaultTranslationPrompt;

  const activePreset =
    BYOK_PROVIDER_PRESETS.find((item) => item.id === draft.provider) ?? BYOK_PROVIDER_PRESETS[5];
  const baseUrlValidation = validateByokBaseUrl(draft.baseUrl);

  function selectPreset(id: ByokProviderPresetId) {
    const preset = BYOK_PROVIDER_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setConnFeedback(null);
    setDraft((prev) => ({
      ...prev,
      provider: preset.id,
      baseUrl: preset.id === "custom" ? prev.baseUrl : preset.baseUrl,
      model: preset.id === "custom" ? prev.model : preset.defaultModel,
    }));
  }

  async function handleTestConnection() {
    setConnFeedback(null);
    if (!baseUrlValidation.ok) {
      setConnFeedback({ kind: "err", text: baseUrlValidation.error });
      return;
    }
    if (!draft.model.trim() || !draft.apiKey.trim()) {
      setConnFeedback({ kind: "err", text: "请先填写完整的模型名称与 API Key。" });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTestingConn(true);
    try {
      const res = await testByokConnection(draft, controller.signal);
      setConnFeedback({
        kind: "ok",
        text: `连通成功 · 模型 ${res.model} · 延迟 ${res.latencyMs}ms · 回应：${res.reply}`,
      });
    } catch (error) {
      setConnFeedback({ kind: "err", text: errorMessageOf(error) });
    } finally {
      setTestingConn(false);
    }
  }

  function handleSaveConfig(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConnFeedback(null);
    try {
      const saved = saveByokConfig(draft, scope);
      setDraft(saved);
      setDrawerOverride(false);
      setConnFeedback({
        kind: "ok",
        text: `已保存配置（${saved.storage === "session" ? "仅当前会话" : "记住在此设备"}）。`,
      });
    } catch (error) {
      setConnFeedback({ kind: "err", text: errorMessageOf(error) });
    }
  }

  function handleClearConfig() {
    abortRef.current?.abort();
    clearByokConfig();
    setDraft((prev) => ({ ...prev, apiKey: "" }));
    setDrawerOverride(true);
    setConnFeedback({ kind: "info", text: "已清除本机保存的 API Key，已切回 0 成本模式。" });
  }

  function handleSpeak(text: string, key: string) {
    const clean = text.trim();
    if (!clean) return;
    setAudioNotice("");

    if (speakingKey === key) {
      stopAudioRef.current?.();
      stopAudioRef.current = undefined;
      setSpeakingKey(null);
      return;
    }

    const voice = selectVoice(voices, "en-US");
    setSpeakingKey(key);
    stopAudioRef.current = playWordWithFallback(clean, "en-US", 1, voice, audioSource, (state) => {
      if (state === "ended" || state === "stopped") {
        setSpeakingKey((curr) => (curr === key ? null : curr));
        return;
      }
      if (state === "error") {
        // Fallback when localService filter yields no voice (e.g. headless or non-local OS voices)
        const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
        if (!voice && synth && typeof SpeechSynthesisUtterance === "function") {
          try {
            const utter = new SpeechSynthesisUtterance(clean);
            utter.lang = "en-US";
            utter.onend = () => setSpeakingKey((curr) => (curr === key ? null : curr));
            utter.onerror = () => {
              setSpeakingKey((curr) => (curr === key ? null : curr));
              setAudioNotice("当前浏览器暂不支持英语语音朗读，可前往系统设置安装英语语音包。");
            };
            synth.cancel();
            synth.speak(utter);
            return;
          } catch {
            // Fall through to status notice.
          }
        }
        setSpeakingKey((curr) => (curr === key ? null : curr));
        setAudioNotice("朗读失败，请检查设备语音设置或切换发音来源。");
      }
    });
  }

  function handleWordChange(wordId: string) {
    setManualWordId(wordId);
    setSentenceError("");
    setTranslationError("");
    setExamplesError("");
    setSavedExampleNoteIndex(null);
  }

  async function handleSentenceSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || !selectedWord || sentenceBusy) return;
    setSentenceError("");
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSentenceBusy(true);
    const submitted = sentenceInput;
    try {
      const feedback = await requestByokSentenceFeedback(
        {
          word: selectedWord.word,
          meaning: selectedWord.meaning,
          pos: selectedWord.partOfSpeech,
          userSentence: submitted,
        },
        controller.signal,
      );
      setSentenceResult({ wordId: selectedWord.id, input: submitted, feedback });
    } catch (error) {
      setSentenceError(errorMessageOf(error));
    } finally {
      setSentenceBusy(false);
    }
  }

  async function handleTranslationSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || !selectedWord || translationBusy) return;
    setTranslationError("");
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTranslationBusy(true);
    const promptText = activePromptSentence;
    const userText = translationInput;
    const dir = direction;
    try {
      const feedback = await requestByokTranslationFeedback(
        {
          word: selectedWord.word,
          sentence: promptText,
          direction: dir,
          userText,
        },
        controller.signal,
      );
      setTranslationResult({
        wordId: selectedWord.id,
        direction: dir,
        promptSentence: promptText,
        userText,
        feedback,
      });
    } catch (error) {
      setTranslationError(errorMessageOf(error));
    } finally {
      setTranslationBusy(false);
    }
  }

  async function handleGenerateExamples() {
    if (!configured || !selectedWord || examplesBusy) return;
    setExamplesError("");
    setSavedExampleNoteIndex(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setExamplesBusy(true);
    const targetScene = scene;
    try {
      const items = await requestByokExamples(
        {
          word: selectedWord.word,
          meaning: selectedWord.meaning,
          pos: selectedWord.partOfSpeech,
          scene: targetScene,
        },
        controller.signal,
      );
      setExamplesResult({ wordId: selectedWord.id, scene: targetScene, items });
    } catch (error) {
      setExamplesError(errorMessageOf(error));
    } finally {
      setExamplesBusy(false);
    }
  }

  function handleSaveExampleToNote(example: ByokGeneratedExample, index: number) {
    if (!selectedWord) return;
    const snippet = `${example.en}（${example.zh}）`;
    const existing = readWordNote(owner, selectedWord.id).trim();
    let nextNote = snippet;
    if (existing && !existing.includes(example.en)) {
      if (existing.length + 1 + snippet.length <= MAX_NOTE_LENGTH) {
        nextNote = `${existing}\n${snippet}`;
      } else {
        nextNote = `${snippet}\n${existing}`.slice(0, MAX_NOTE_LENGTH);
      }
    } else if (existing && existing.includes(example.en)) {
      nextNote = existing;
    }
    saveWordNote(owner, selectedWord.id, nextNote.slice(0, MAX_NOTE_LENGTH));
    setSavedExampleNoteIndex(index);
  }

  const visibleSentenceResult =
    selectedWord && sentenceResult?.wordId === selectedWord.id ? sentenceResult.feedback : null;
  const visibleTranslationResult =
    selectedWord &&
    translationResult?.wordId === selectedWord.id &&
    translationResult.direction === direction
      ? translationResult.feedback
      : null;
  const visibleExamples =
    selectedWord && examplesResult?.wordId === selectedWord.id ? examplesResult : null;

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-label="AI 私教概览">
        <div className={styles.heroCopy}>
          <span className="section-kicker">BYOK AI 私教 · 浏览器直连</span>
          <h1 className={styles.heroTitle}>用自己的 Key，随时开口造句与精修翻译。</h1>
          <p className={styles.heroLede}>
            支持 DeepSeek、硅基流动、OpenRouter、Groq、OpenAI 及本地兼容端点。游客与登录账号均可使用，不依赖服务端额度。
          </p>
          <div className={styles.heroMeta}>
            <span
              className={`${styles.statusPill} ${configured ? styles.statusConfigured : styles.statusIdle}`}
              role="status"
            >
              <span className={styles.statusDot} aria-hidden />
              {configured && savedConfig ? `已接入 · ${savedConfig.model}` : "未配置 Key · 0 成本模式"}
            </span>
            <span className={styles.privacyBadge}>
              <ShieldCheck size={16} aria-hidden />
              <span>Key 与请求仅在当前浏览器与用户自选模型接口之间直连，不经过词舟服务器。</span>
            </span>
          </div>
        </div>
        <div className={styles.heroActions}>
          <button
            type="button"
            className={styles.settingsToggleBtn}
            aria-expanded={configOpen}
            aria-controls="byok-config-panel"
            onClick={() => setDrawerOverride(!configOpen)}
          >
            <SlidersHorizontal size={16} aria-hidden />
            <span>API 设置</span>
          </button>
        </div>
      </section>

      {configOpen && (
        <section id="byok-config-panel" className={styles.configCard} aria-label="API 连接设置">
          <div className={styles.configHeader}>
            <div>
              <h2>模型接口设置（OpenAI 兼容格式）</h2>
              <p>默认仅在当前会话保存密钥。选择记住在此设备后，退出账号或切换账号也会清除密钥。</p>
            </div>
            {configured && (
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnQuiet}`}
                onClick={() => setDrawerOverride(false)}
              >
                收起设置
              </button>
            )}
          </div>

          <div className={styles.presetGrid} role="group" aria-label="常用服务商预设">
            {BYOK_PROVIDER_PRESETS.map((preset) => {
              const active = draft.provider === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ""}`}
                  onClick={() => selectPreset(preset.id)}
                >
                  <span>{preset.label}</span>
                  <small>{preset.defaultModel || "自定义模型"}</small>
                </button>
              );
            })}
          </div>
          <p className={styles.presetHint}>{activePreset.hint}</p>

          <form onSubmit={handleSaveConfig} className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="byok-base-url">API Base URL</label>
              <input
                id="byok-base-url"
                type="url"
                className={styles.input}
                value={draft.baseUrl}
                placeholder="https://api.deepseek.com/v1"
                required
                onChange={(event) => {
                  setConnFeedback(null);
                  setDraft((prev) => ({ ...prev, baseUrl: event.target.value }));
                }}
              />
              {draft.baseUrl.trim() && !baseUrlValidation.ok && (
                <span className={styles.noticeErr}>{baseUrlValidation.error}</span>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="byok-model">模型名称（Model）</label>
              <input
                id="byok-model"
                type="text"
                className={styles.input}
                value={draft.model}
                placeholder="deepseek-chat"
                required
                onChange={(event) => {
                  setConnFeedback(null);
                  setDraft((prev) => ({ ...prev, model: event.target.value }));
                }}
              />
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label htmlFor="byok-api-key">API Key</label>
              <div className={styles.keyRow}>
                <input
                  id="byok-api-key"
                  type={showKey ? "text" : "password"}
                  className={styles.input}
                  value={draft.apiKey}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="sk-..."
                  required
                  onChange={(event) => {
                    setConnFeedback(null);
                    setDraft((prev) => ({ ...prev, apiKey: event.target.value }));
                  }}
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}
                  aria-pressed={showKey}
                  onClick={() => setShowKey((prev) => !prev)}
                >
                  {showKey ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  <span>{showKey ? "隐藏" : "显示"}</span>
                </button>
              </div>
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label>密钥保留范围</label>
              <div className={styles.storageGroup} role="group" aria-label="密钥保存方式">
                <button
                  type="button"
                  className={`${styles.storageBtn} ${draft.storage === "session" ? styles.storageBtnActive : ""}`}
                  aria-pressed={draft.storage === "session"}
                  onClick={() => setDraft((prev) => ({ ...prev, storage: "session" }))}
                >
                  <KeyRound size={15} aria-hidden />
                  <span>仅当前会话 (sessionStorage)</span>
                </button>
                <button
                  type="button"
                  className={`${styles.storageBtn} ${draft.storage === "local" ? styles.storageBtnActive : ""}`}
                  aria-pressed={draft.storage === "local"}
                  onClick={() => setDraft((prev) => ({ ...prev, storage: "local" }))}
                >
                  <ShieldCheck size={15} aria-hidden />
                  <span>记住在此设备 (localStorage)</span>
                </button>
              </div>
            </div>

            <div className={`${styles.configActions} ${styles.fieldFull}`}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnSoft}`}
                disabled={testingConn}
                onClick={() => {
                  void handleTestConnection();
                }}
              >
                <Sparkles size={15} aria-hidden />
                <span>{testingConn ? "正在测试连通…" : "测试连通"}</span>
              </button>
              <button type="submit" className={`${styles.actionBtn} ${styles.btnPrimary}`}>
                <Check size={15} aria-hidden />
                <span>保存配置</span>
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnDanger}`}
                onClick={handleClearConfig}
              >
                <Trash2 size={15} aria-hidden />
                <span>清除本机密钥</span>
              </button>
            </div>
          </form>

          {connFeedback && (
            <div
              role={connFeedback.kind === "err" ? "alert" : "status"}
              className={
                connFeedback.kind === "ok"
                  ? styles.noticeOk
                  : connFeedback.kind === "err"
                    ? styles.noticeErr
                    : styles.noticeInfo
              }
            >
              {connFeedback.text}
            </div>
          )}
        </section>
      )}

      {!configOpen && connFeedback && (
        <div
          role={connFeedback.kind === "err" ? "alert" : "status"}
          className={
            connFeedback.kind === "ok"
              ? styles.noticeOk
              : connFeedback.kind === "err"
                ? styles.noticeErr
                : styles.noticeInfo
          }
        >
          {connFeedback.text}
        </div>
      )}

      <section className={styles.wordBar} aria-label="选择练习词条">
        <div className={styles.wordPickerRow}>
          <div className={styles.field}>
            <label htmlFor="coach-word-filter">筛选当前词书（{activeBookName}）</label>
            <input
              id="coach-word-filter"
              type="search"
              className={styles.input}
              placeholder="输入英文、释义或单元…"
              value={wordFilter}
              onChange={(event) => setWordFilter(event.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="coach-word-select">练习目标词</label>
            <select
              id="coach-word-select"
              className={styles.select}
              value={selectedWord?.id ?? ""}
              disabled={!filteredWords.length}
              onChange={(event) => handleWordChange(event.target.value)}
            >
              {!filteredWords.length && <option value="">暂无匹配词条</option>}
              {filteredWords.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.word} — {item.meaning}
                </option>
              ))}
            </select>
          </div>
          <Link href="/wordbooks" className={`${styles.actionBtn} ${styles.btnQuiet}`}>
            <BookOpen size={15} aria-hidden />
            <span>切换词书</span>
          </Link>
        </div>

        {(officialBookState.loading || dictEntryState.loading) && !selectedWord && (
          <p className={styles.noticeInfo} role="status">
            正在加载当前词书词条…
          </p>
        )}

        {selectedWord ? (
          <div className={styles.wordStrip}>
            <div className={styles.wordIdentity}>
              <div className={styles.wordHeading}>
                <strong lang="en">{selectedWord.word}</strong>
                {selectedWord.phonetic && <span className={styles.phonetic}>{selectedWord.phonetic}</span>}
                {selectedWord.partOfSpeech && <span className={styles.posTag}>{wordClassLabel(selectedWord)}</span>}
              </div>
              <p className={styles.wordMeaning}>{selectedWord.meaning}</p>
              <p className={styles.wordContext} lang="en">
                {selectedWord.context}
              </p>
            </div>
            <div className={styles.wordStripActions}>
              <button
                type="button"
                className={styles.miniBtn}
                onClick={() => handleSpeak(selectedWord.word, "target-word")}
              >
                {speakingKey === "target-word" ? <Square size={14} aria-hidden /> : <Volume2 size={15} aria-hidden />}
                <span>{speakingKey === "target-word" ? "停止朗读" : "朗读单词"}</span>
              </button>
              <Link href={`/words/${selectedWord.id}`} className={styles.miniBtn}>
                <span>词条详情</span>
                <ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>
          </div>
        ) : (
          !(officialBookState.loading || dictEntryState.loading) && (
            <div className={styles.noticeInfo}>
              当前没有可选词条，请前往<Link href="/wordbooks">分阶段词书</Link>选择词书后再试。
            </div>
          )
        )}
        {audioNotice && (
          <p className={styles.noticeInfo} role="status">
            {audioNotice}
          </p>
        )}
      </section>

      <section className={styles.workspace} aria-label="AI 私教练习区">
        {!configured && (
          <div className={styles.noticeInfo} role="status">
            当前处于 <strong>0 成本预览模式</strong>。请在上方保存任意兼容 API Key（推荐开启“仅当前会话”）后，即可提交造句批改、翻译点评与场景例句生成。
          </div>
        )}

        <div className={styles.tablist} role="tablist" aria-label="私教模式">
          <button
            type="button"
            role="tab"
            id="tab-btn-sentence"
            aria-selected={activeTab === "sentence"}
            aria-controls="panel-sentence"
            className={`${styles.tabBtn} ${activeTab === "sentence" ? styles.tabBtnActive : ""}`}
            onClick={() => setActiveTab("sentence")}
          >
            <PenLine size={16} aria-hidden />
            <span>英文造句纠错</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-btn-translation"
            aria-selected={activeTab === "translation"}
            aria-controls="panel-translation"
            className={`${styles.tabBtn} ${activeTab === "translation" ? styles.tabBtnActive : ""}`}
            onClick={() => setActiveTab("translation")}
          >
            <Languages size={16} aria-hidden />
            <span>语境翻译点评</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-btn-examples"
            aria-selected={activeTab === "examples"}
            aria-controls="panel-examples"
            className={`${styles.tabBtn} ${activeTab === "examples" ? styles.tabBtnActive : ""}`}
            onClick={() => setActiveTab("examples")}
          >
            <Sparkles size={16} aria-hidden />
            <span>场景定制例句</span>
          </button>
        </div>

        {activeTab === "sentence" && (
          <div
            role="tabpanel"
            id="panel-sentence"
            aria-labelledby="tab-btn-sentence"
            className={styles.panelGrid}
          >
            <form className={styles.subCard} onSubmit={handleSentenceSubmit}>
              <h3>用目标词造句</h3>
              <div className={styles.field}>
                <label htmlFor="coach-sentence-input">
                  你的英文造句{selectedWord ? `（目标词：${selectedWord.word}）` : ""}
                </label>
                <textarea
                  id="coach-sentence-input"
                  className={styles.textarea}
                  maxLength={MAX_TEXT_LENGTH}
                  value={sentenceInput}
                  disabled={sentenceBusy}
                  placeholder={
                    selectedWord
                      ? `试着用 ${selectedWord.word}（${selectedWord.meaning}）写一句完整英文…`
                      : "请先选择练习目标词"
                  }
                  onChange={(event) => {
                    setSentenceError("");
                    setSentenceInput(event.target.value);
                  }}
                />
                <div className={styles.fieldMeta}>
                  <span>AI 会从词义匹配、语法时态与母语地道度三方面点评</span>
                  <span>
                    {sentenceInput.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
              </div>
              {sentenceError && (
                <div className={styles.noticeErr} role="alert">
                  {sentenceError}
                </div>
              )}
              <button
                type="submit"
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                disabled={!configured || !selectedWord || sentenceBusy || !sentenceInput.trim()}
              >
                <PenLine size={15} aria-hidden />
                <span>
                  {sentenceBusy
                    ? "正在批改造句…"
                    : configured
                      ? "获取 AI 批改"
                      : "请先配置 API Key"}
                </span>
              </button>
            </form>

            <section className={styles.subCard} aria-live="polite" aria-busy={sentenceBusy}>
              <h3>造句批改结果</h3>
              {visibleSentenceResult ? (
                <>
                  <div className={styles.scoreRow}>
                    <span
                      className={`${styles.scoreBadge} ${visibleSentenceResult.passed ? styles.scorePassed : styles.scoreImprove}`}
                    >
                      {visibleSentenceResult.passed ? "表达自然准确" : "建议再打磨一下"} ·{" "}
                      {visibleSentenceResult.score} 分
                    </span>
                  </div>

                  {visibleSentenceResult.issues.length > 0 && (
                    <div className={styles.tagList} aria-label="问题标签">
                      {visibleSentenceResult.issues.map((issue, idx) => (
                        <span key={idx} className={styles.issueTag}>
                          {issue}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className={styles.explanation}>{visibleSentenceResult.explanation}</p>

                  <div>
                    <h3>地道改写建议</h3>
                    <ul className={styles.rewriteList}>
                      {visibleSentenceResult.naturalRewrites.map((rewrite, idx) => {
                        const playId = `rewrite-${idx}`;
                        return (
                          <li key={idx} className={styles.rewriteItem}>
                            <div className={styles.rewriteTop}>
                              <p className={styles.enText} lang="en">
                                {rewrite}
                              </p>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                onClick={() => handleSpeak(rewrite, playId)}
                              >
                                {speakingKey === playId ? (
                                  <Square size={14} aria-hidden />
                                ) : (
                                  <Volume2 size={15} aria-hidden />
                                )}
                                <span>{speakingKey === playId ? "停止" : "朗读"}</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {visibleSentenceResult.collocationTips.length > 0 && (
                    <div>
                      <h3>高频搭配提示</h3>
                      <ul className={styles.tipList}>
                        {visibleSentenceResult.collocationTips.map((tip, idx) => (
                          <li key={idx} className={styles.tipItem}>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.emptyResult}>
                  提交英文造句后，这里会展示评分徽章、语法/搭配问题标签、中文诊断，以及带一键朗读的母语级改写示例。
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "translation" && (
          <div
            role="tabpanel"
            id="panel-translation"
            aria-labelledby="tab-btn-translation"
            className={styles.panelGrid}
          >
            <form className={styles.subCard} onSubmit={handleTranslationSubmit}>
              <h3>语境双向翻译</h3>
              <div className={styles.pillRow} role="group" aria-label="翻译方向">
                <button
                  type="button"
                  aria-pressed={direction === "en-to-zh"}
                  className={`${styles.choiceBtn} ${direction === "en-to-zh" ? styles.choiceBtnActive : ""}`}
                  onClick={() => {
                    setDirection("en-to-zh");
                    setTranslationError("");
                  }}
                >
                  英译中
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "zh-to-en"}
                  className={`${styles.choiceBtn} ${direction === "zh-to-en" ? styles.choiceBtnActive : ""}`}
                  onClick={() => {
                    setDirection("zh-to-en");
                    setTranslationError("");
                  }}
                >
                  中译英
                </button>
              </div>

              <div className={styles.field}>
                <div className={styles.fieldMeta}>
                  <label htmlFor="coach-prompt-sentence">
                    {direction === "en-to-zh" ? "待翻译英文例句（可编辑）" : "待翻译中文语义（可编辑）"}
                  </label>
                  {isPromptModified && (
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => setPromptEditState(null)}
                    >
                      <RotateCcw size={13} aria-hidden />
                      <span>恢复原句</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="coach-prompt-sentence"
                  className={styles.textarea}
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  value={activePromptSentence}
                  disabled={translationBusy}
                  onChange={(event) =>
                    setPromptEditState({ key: promptScopeKey, text: event.target.value })
                  }
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="coach-translation-input">
                  {direction === "en-to-zh" ? "你的中文译文" : "你的英文译文"}
                </label>
                <textarea
                  id="coach-translation-input"
                  className={styles.textarea}
                  maxLength={MAX_TEXT_LENGTH}
                  value={translationInput}
                  disabled={translationBusy}
                  placeholder={
                    direction === "en-to-zh"
                      ? "写下你对上面英文例句的中文翻译…"
                      : `试着将其译为包含 ${selectedWord?.word ?? "目标词"} 的自然英文…`
                  }
                  onChange={(event) => {
                    setTranslationError("");
                    setTranslationInput(event.target.value);
                  }}
                />
                <div className={styles.fieldMeta}>
                  <span>采用与词舟严格同构的结构化校验规则</span>
                  <span>
                    {translationInput.length}/{MAX_TEXT_LENGTH}
                  </span>
                </div>
              </div>

              {translationError && (
                <div className={styles.noticeErr} role="alert">
                  {translationError}
                </div>
              )}
              <button
                type="submit"
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                disabled={
                  !configured ||
                  !selectedWord ||
                  translationBusy ||
                  !activePromptSentence.trim() ||
                  !translationInput.trim()
                }
              >
                <Languages size={15} aria-hidden />
                <span>
                  {translationBusy
                    ? "正在生成点评…"
                    : configured
                      ? "提交翻译点评"
                      : "请先配置 API Key"}
                </span>
              </button>
            </form>

            <section className={styles.subCard} aria-live="polite" aria-busy={translationBusy}>
              <h3>翻译点评结果</h3>
              {visibleTranslationResult ? (
                <>
                  <div className={styles.scoreRow}>
                    <span
                      className={`${styles.scoreBadge} ${visibleTranslationResult.passed ? styles.scorePassed : styles.scoreImprove}`}
                    >
                      {visibleTranslationResult.passed ? "核心含义准确" : "需再完善表达"}
                    </span>
                  </div>

                  {visibleTranslationResult.errorTypes.length > 0 && (
                    <div className={styles.tagList} aria-label="错误类型">
                      {visibleTranslationResult.errorTypes.map((type) => (
                        <span key={type} className={styles.issueTag}>
                          {errorLabels[type]}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className={styles.explanation}>{visibleTranslationResult.explanation}</p>

                  <div className={styles.exampleCard}>
                    <div className={styles.rewriteTop}>
                      <strong>参考译文</strong>
                      {direction === "zh-to-en" && (
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() =>
                            handleSpeak(visibleTranslationResult.referenceTranslation, "ref-translation")
                          }
                        >
                          {speakingKey === "ref-translation" ? (
                            <Square size={14} aria-hidden />
                          ) : (
                            <Volume2 size={15} aria-hidden />
                          )}
                          <span>{speakingKey === "ref-translation" ? "停止" : "朗读"}</span>
                        </button>
                      )}
                    </div>
                    <p
                      className={direction === "zh-to-en" ? styles.enText : styles.zhText}
                      lang={direction === "zh-to-en" ? "en" : "zh-CN"}
                    >
                      {visibleTranslationResult.referenceTranslation}
                    </p>
                  </div>

                  {visibleTranslationResult.suggestions.length > 0 && (
                    <div>
                      <h3>改进建议</h3>
                      <ul className={styles.tipList}>
                        {visibleTranslationResult.suggestions.map((tip, idx) => (
                          <li key={idx} className={styles.tipItem}>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.emptyResult}>
                  提交译文后，这里会展示准确度判断、错误维度标签、逐句解析、参考译文与可执行改进建议。
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "examples" && (
          <div
            role="tabpanel"
            id="panel-examples"
            aria-labelledby="tab-btn-examples"
            className={styles.panelGrid}
          >
            <div className={styles.subCard}>
              <h3>定制语境例句</h3>
              <div className={styles.pillRow} role="group" aria-label="选择例句场景">
                {BYOK_EXAMPLE_SCENES.map((item) => {
                  const active = scene === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      className={`${styles.choiceBtn} ${active ? styles.choiceBtnActive : ""}`}
                      onClick={() => {
                        setScene(item.id);
                        setExamplesError("");
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <p className={styles.noteText}>
                {BYOK_EXAMPLE_SCENES.find((item) => item.id === scene)?.description}
              </p>

              {selectedWord && (
                <div className={styles.field}>
                  <span className={styles.fieldMeta}>
                    当前目标词「{selectedWord.word}」本机助记笔记（{currentNote.length}/{MAX_NOTE_LENGTH}）
                  </span>
                  <div className={styles.notePreview}>
                    {currentNote || "暂无助记笔记。右侧生成例句后，可一键写入此处并与词条详情同步。"}
                  </div>
                </div>
              )}

              {examplesError && (
                <div className={styles.noticeErr} role="alert">
                  {examplesError}
                </div>
              )}

              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                disabled={!configured || !selectedWord || examplesBusy}
                onClick={() => {
                  void handleGenerateExamples();
                }}
              >
                <Sparkles size={15} aria-hidden />
                <span>
                  {examplesBusy
                    ? "正在生成场景例句…"
                    : configured
                      ? "生成场景例句"
                      : "请先配置 API Key"}
                </span>
              </button>
            </div>

            <section className={styles.subCard} aria-live="polite" aria-busy={examplesBusy}>
              <h3>双语场景例句</h3>
              {visibleExamples ? (
                <ul className={styles.exampleList}>
                  {visibleExamples.items.map((item, idx) => {
                    const playId = `example-${idx}`;
                    const savedHere = savedExampleNoteIndex === idx || currentNote.includes(item.en);
                    return (
                      <li key={idx} className={styles.exampleCard}>
                        <p className={styles.enText} lang="en">
                          {item.en}
                        </p>
                        <p className={styles.zhText}>{item.zh}</p>
                        <p className={styles.noteText}>{item.note}</p>
                        <div className={styles.cardActions}>
                          <button
                            type="button"
                            className={styles.miniBtn}
                            onClick={() => handleSpeak(item.en, playId)}
                          >
                            {speakingKey === playId ? (
                              <Square size={14} aria-hidden />
                            ) : (
                              <Volume2 size={15} aria-hidden />
                            )}
                            <span>{speakingKey === playId ? "停止" : "朗读例句"}</span>
                          </button>
                          <button
                            type="button"
                            className={`${styles.miniBtn} ${savedHere ? styles.miniBtnDone : ""}`}
                            onClick={() => handleSaveExampleToNote(item, idx)}
                          >
                            {savedHere ? <Check size={14} aria-hidden /> : <NotebookPen size={14} aria-hidden />}
                            <span>{savedHere ? "已写入助记笔记" : "写入我的助记笔记"}</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className={styles.emptyResult}>
                  选择贴合你需要的语境（日常口语 / 职场邮件 / 学术写作 / 科技外刊），一次生成 3 组附带用法说明的双语例句，并支持朗读与写入个人助记笔记。
                </div>
              )}
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
