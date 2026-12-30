"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Sparkles, Volume2, X } from "lucide-react";
import styles from "./hero-sandbox.module.css";

type GlossEntry = {
  key: string;
  word: string;
  lemma?: string;
  pos: string;
  meaning: string;
};

type SentenceSegment =
  | { kind: "text"; value: string }
  | { kind: "token"; value: string; glossKey: string; isTarget?: boolean };

type SampleWord = {
  word: string;
  phonetic: string;
  pos: string;
  segments: SentenceSegment[];
  glosses: Record<string, GlossEntry>;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
};

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const SAMPLE_WORDS: SampleWord[] = [
  {
    word: "resilient",
    phonetic: "/rɪˈzɪliənt/",
    pos: "adjective",
    segments: [
      { kind: "text", value: "After a difficult year, the " },
      { kind: "token", value: "community", glossKey: "community" },
      { kind: "text", value: " proved to be " },
      { kind: "token", value: "remarkably", glossKey: "remarkably" },
      { kind: "text", value: " " },
      { kind: "token", value: "resilient", glossKey: "resilient", isTarget: true },
      { kind: "text", value: "." },
    ],
    glosses: {
      community: {
        key: "community",
        word: "community",
        pos: "n.",
        meaning: "社区；群体",
      },
      remarkably: {
        key: "remarkably",
        word: "remarkably",
        pos: "adv.",
        meaning: "显著地；非凡地",
      },
      resilient: {
        key: "resilient",
        word: "resilient",
        pos: "adj.",
        meaning: "有韧性的；能恢复的",
      },
    },
    options: ["容易改变的", "有韧性的，能恢复的", "沉默寡言的", "犹豫不决的"],
    answerIndex: 1,
    explanation:
      "resilient 表示在经历压力或困难后能迅速恢复、保持韧性；句中 remarkably resilient 意为“展现出非凡的韧性”。",
  },
  {
    word: "allocate",
    phonetic: "/ˈæləkeɪt/",
    pos: "verb",
    segments: [
      { kind: "text", value: "The " },
      { kind: "token", value: "committee", glossKey: "committee" },
      { kind: "text", value: " decided to " },
      { kind: "token", value: "allocate", glossKey: "allocate", isTarget: true },
      { kind: "text", value: " extra funding to " },
      { kind: "token", value: "renewable", glossKey: "renewable" },
      { kind: "text", value: " energy research." },
    ],
    glosses: {
      committee: {
        key: "committee",
        word: "committee",
        pos: "n.",
        meaning: "委员会",
      },
      allocate: {
        key: "allocate",
        word: "allocate",
        pos: "v.",
        meaning: "分配；划拨（资源、资金）",
      },
      renewable: {
        key: "renewable",
        word: "renewable",
        pos: "adj.",
        meaning: "可再生的；可续期的",
      },
    },
    options: ["分配，划拨", "推迟，延期", "削减，缩减", "合并，兼并"],
    answerIndex: 0,
    explanation:
      "allocate sth to sth 意为“把……分配/划拨给……”；本句指委员会决定向可再生能源研究划拨额外经费。",
  },
  {
    word: "sustainable",
    phonetic: "/səˈsteɪnəbl/",
    pos: "adjective",
    segments: [
      { kind: "text", value: "Cities are " },
      { kind: "token", value: "investing", glossKey: "investing" },
      { kind: "text", value: " in " },
      { kind: "token", value: "sustainable", glossKey: "sustainable", isTarget: true },
      { kind: "text", value: " transit to reduce daily " },
      { kind: "token", value: "emissions", glossKey: "emissions" },
      { kind: "text", value: "." },
    ],
    glosses: {
      investing: {
        key: "investing",
        word: "investing",
        lemma: "invest",
        pos: "v.",
        meaning: "投资；投入",
      },
      sustainable: {
        key: "sustainable",
        word: "sustainable",
        pos: "adj.",
        meaning: "可持续的；能长期维持的",
      },
      emissions: {
        key: "emissions",
        word: "emissions",
        lemma: "emission",
        pos: "n.",
        meaning: "排放（物）；散发",
      },
    },
    options: ["暂时性的", "极其昂贵的", "可持续的", "难以预测的"],
    answerIndex: 2,
    explanation:
      "sustainable 由 sustain（维持）衍生而来，意为“可持续的、不透支未来资源的”，常与 transit、energy 搭配。",
  },
];

export function HeroSandbox() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [openGlossKey, setOpenGlossKey] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speakTimerRef = useRef<number | null>(null);

  const current = SAMPLE_WORDS[activeIndex];
  const openGloss = openGlossKey ? current.glosses[openGlossKey] ?? null : null;
  const hasAnswered = selectedIndex !== null;
  const isCorrectChoice = selectedIndex === current.answerIndex;

  useEffect(() => {
    return () => {
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openGlossKey) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenGlossKey(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openGlossKey]);

  function handleSwitchWord(index: number) {
    setActiveIndex(index);
    setSelectedIndex(null);
    setWrongCount(0);
    setOpenGlossKey(null);
  }

  function handleSelectOption(index: number) {
    setSelectedIndex(index);
    if (index !== current.answerIndex) {
      setWrongCount((count) => count + 1);
    }
  }

  function handleToggleGloss(glossKey: string) {
    setOpenGlossKey((prev) => (prev === glossKey ? null : glossKey));
  }

  function handleSpeakWord() {
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }

    try {
      if (typeof window === "undefined") return;
      const synth = window.speechSynthesis;
      if (
        !synth ||
        typeof window.SpeechSynthesisUtterance !== "function" ||
        typeof synth.speak !== "function"
      ) {
        return;
      }

      if (typeof synth.cancel === "function") {
        synth.cancel();
      }

      const utterance = new window.SpeechSynthesisUtterance(current.word);
      utterance.lang = "en-US";
      utterance.rate = 0.95;

      setIsSpeaking(true);
      const finish = () => {
        setIsSpeaking(false);
        if (speakTimerRef.current !== null) {
          window.clearTimeout(speakTimerRef.current);
          speakTimerRef.current = null;
        }
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      speakTimerRef.current = window.setTimeout(finish, 1600);
      synth.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }

  return (
    <div className={styles.sandboxShell} data-testid="hero-sandbox">
      <div className={`${styles.visualOrbit} ${styles.orbitOne}`} aria-hidden="true" />
      <div className={`${styles.visualOrbit} ${styles.orbitTwo}`} aria-hidden="true" />

      <div
        className={`${styles.sandboxSurface} ${
          hasAnswered || openGloss ? styles.sandboxSurfaceActive : ""
        }`}
      >
        <div className={styles.topBar}>
          <span className={styles.topBadge}>
            <span className={styles.sparkBox} aria-hidden="true">
              <Sparkles size={14} />
            </span>
            <span>今日语境学习</span>
          </span>
          <span className={styles.counter}>
            0{activeIndex + 1} / 0{SAMPLE_WORDS.length}
          </span>
        </div>

        <div className={styles.switcher} role="group" aria-label="切换示例单词">
          {SAMPLE_WORDS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.word}
                type="button"
                className={`${styles.wordPill} ${isActive ? styles.wordPillActive : ""}`}
                aria-pressed={isActive}
                onClick={() => handleSwitchWord(idx)}
              >
                {item.word}
              </button>
            );
          })}
        </div>

        <div className={styles.wordBlock}>
          <span className={styles.wordPrompt}>结合句子，推断词义</span>
          <strong className={styles.headword} lang="en">
            {current.word}
          </strong>
          <div className={styles.metaRow}>
            <span className={styles.phoneticText}>{current.phonetic}</span>
            <span className={styles.posChip}>{current.pos}</span>
            <button
              type="button"
              className={`${styles.audioBtn} ${isSpeaking ? styles.audioBtnActive : ""}`}
              aria-label="朗读示例单词"
              onClick={handleSpeakWord}
            >
              <Volume2 size={14} aria-hidden="true" />
              <span>朗读</span>
            </button>
          </div>
        </div>

        <div className={styles.sentenceBox}>
          <p className={styles.sentenceText} lang="en">
            {current.segments.map((segment, idx) => {
              if (segment.kind === "text") {
                return <span key={idx}>{segment.value}</span>;
              }
              const isOpen = openGlossKey === segment.glossKey;
              return (
                <button
                  key={`${current.word}-${segment.glossKey}-${idx}`}
                  type="button"
                  aria-expanded={isOpen}
                  className={`${styles.tokenBtn} ${
                    segment.isTarget ? styles.tokenBtnTarget : ""
                  } ${isOpen ? styles.tokenBtnOpen : ""}`}
                  onClick={() => handleToggleGloss(segment.glossKey)}
                >
                  {segment.value}
                </button>
              );
            })}
          </p>

          <p className={styles.sentenceHint}>点击带下划线单词，体验句内点词即查</p>

          {openGloss ? (
            <div
              className={`${styles.glossPopover} lexi-pop-in`}
              role="note"
              aria-label={`${openGloss.word} 句内词义卡片`}
            >
              <div className={styles.glossTop}>
                <div className={styles.glossTitle}>
                  <strong lang="en">{openGloss.word}</strong>
                  <span className={styles.glossPos}>{openGloss.pos}</span>
                  {openGloss.lemma ? (
                    <span className={styles.glossLemma}>词形还原：{openGloss.lemma}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className={styles.glossCloseBtn}
                  aria-label="关闭释义提示"
                  onClick={() => setOpenGlossKey(null)}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <p className={styles.glossMeaning}>{openGloss.meaning}</p>
            </div>
          ) : null}
        </div>

        <div className={styles.optionsGrid} role="group" aria-label="选择词义">
          {current.options.map((option, idx) => {
            const isSelected = selectedIndex === idx;
            const isCorrect = idx === current.answerIndex;
            const showCorrect = hasAnswered && isCorrect;
            const showWrong = isSelected && !isCorrect;

            return (
              <button
                key={`${current.word}-${idx}-${showWrong ? wrongCount : 0}`}
                type="button"
                aria-pressed={isSelected}
                className={`${styles.choiceBtn} ${
                  showCorrect ? `${styles.choiceCorrect} lexi-pop-in` : ""
                } ${showWrong ? `${styles.choiceWrong} lexi-shake` : ""}`}
                onClick={() => handleSelectOption(idx)}
              >
                <span className={styles.choiceLetter}>{OPTION_LETTERS[idx]}</span>
                <span className={styles.choiceLabel}>{option}</span>
                {showCorrect ? (
                  <Check size={15} className={styles.choiceMark} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        {hasAnswered ? (
          <div
            className={`${styles.feedbackBox} ${
              isCorrectChoice ? "lexi-pop-in" : styles.feedbackBoxWrong
            }`}
            aria-live="polite"
          >
            <strong>
              {isCorrectChoice
                ? "回答正确 · 已匹配语境词义"
                : `参考释义：${OPTION_LETTERS[current.answerIndex]}. ${current.options[current.answerIndex]}`}
            </strong>
            <p>{current.explanation}</p>
          </div>
        ) : null}

        <div className={styles.cardFooter}>
          <span className={styles.cardFooterLeft}>
            <span className={styles.dot} aria-hidden="true" />
            <span>支持点词即查与英美朗读</span>
          </span>
          <span>点击选项可即时试答</span>
        </div>
      </div>

      <div className={`${styles.floatingBadge} lexi-float`}>
        <span className={styles.floatingBadgeIcon} aria-hidden="true">
          <Check size={14} />
        </span>
        <span className={styles.floatingBadgeText}>
          <strong>记忆曲线已校准</strong>
          <small>下次复习自动排期</small>
        </span>
      </div>
    </div>
  );
}
