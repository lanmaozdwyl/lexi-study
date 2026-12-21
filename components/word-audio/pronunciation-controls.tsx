"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { AudioLines, ListMusic, RotateCcw, Square, Volume2 } from "lucide-react";
import {
  localEnglish,
  matchesAccent,
  playWordWithFallback,
  readAudioSource,
  saveAudioSource,
  selectVoice,
  speakLocal,
  subscribeAudioSource,
  type Accent,
  type AudioSource,
  type PlaybackState,
  type WordReading,
} from "@/lib/word-audio";
import styles from "./pronunciation-controls.module.css";

type Voices = { state: "loading" | "unsupported" | "ready"; list: SpeechSynthesisVoice[] };
type Target = "word" | "sentence";

export type PronunciationProps = {
  word: string;
  reading?: WordReading;
  sentence?: string;
  round?: number;
  inline?: boolean;
  settings?: ReturnType<typeof useVoiceSettings>;
  onWordPlayed?: () => void;
};

function readVoices(): Voices {
  try {
    const engine = window.speechSynthesis;
    if (typeof window.SpeechSynthesisUtterance === "function" && typeof engine?.speak === "function" && typeof engine.cancel === "function") {
      return { state: "ready", list: localEnglish(engine.getVoices()) };
    }
  } catch { /* A browser may expose the API but block access. */ }
  return { state: "unsupported", list: [] };
}

function useLocalVoices() {
  const [voices, setVoices] = useState<Voices>({ state: "loading", list: [] });
  function refresh() { setVoices(readVoices()); }
  useEffect(() => {
    // Some browsers return [] before voiceschanged, others never send the event.
    const timers = [0, 400, 1600, 4000].map(delay => window.setTimeout(refresh, delay));
    let engine: SpeechSynthesis | undefined;
    try {
      engine = window.speechSynthesis;
      engine?.addEventListener?.("voiceschanged", refresh);
    } catch { /* The scheduled check will show the unsupported state. */ }
    window.addEventListener("pageshow", refresh);
    return () => {
      timers.forEach(id => window.clearTimeout(id));
      engine?.removeEventListener?.("voiceschanged", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return { voices, refresh };
}

const accents = { "en-US": "美式", "en-GB": "英式" } as const;
const sources: readonly { id: AudioSource; label: string }[] = [
  { id: "local", label: "本机离线" },
  { id: "online", label: "在线人声" },
];
const rates = [0.6, 0.8, 1, 1.2, 1.5];

export function useVoiceSettings(locale?: string | null, speed?: string | null) {
  const [accent, setAccent] = useState<Accent>(locale === "en-GB" ? "en-GB" : "en-US");
  const [rate, setRate] = useState(rates.includes(Number(speed)) ? Number(speed) : 1);
  return { accent, setAccent, rate, setRate };
}

export function PronunciationControls({ word, reading, sentence, round, settings, onWordPlayed, inline }: PronunciationProps) {
  const { voices, refresh } = useLocalVoices();
  const localSettings = useVoiceSettings();
  const { accent, setAccent, rate, setRate } = settings ?? localSettings;
  const source = useSyncExternalStore<AudioSource>(subscribeAudioSource, readAudioSource, () => "local");

  function changeSource(next: AudioSource) {
    saveAudioSource(next);
  }

  const voice = selectVoice(voices.list, accent);
  const choices = (Object.keys(accents) as Accent[]).map(id => ({
    id, name: accents[id], available: voices.list.some(item => matchesAccent(item, id)),
  }));
  const missing = choices.filter(item => !item.available).map(item => item.name);
  const message = source === "online"
    ? ""
    : voices.state === "loading" ? "正在读取设备语音…"
    : voices.state === "unsupported" ? "浏览器不支持语音朗读。请换用支持本机朗读的浏览器。"
    : !voice ? "未找到本机英语语音。请稍候或在系统设置中安装英语语音，再重新检测。"
    : missing.length ? `本机缺少${missing.join("和")}语音。当前使用 ${voice.lang}。` : "";

  const playback = (
    <Playback
      key={JSON.stringify([word, reading?.phonetic, sentence, round])}
      word={word}
      reading={reading}
      sentence={sentence}
      voice={voice}
      accent={accent}
      source={source}
      rate={rate}
      onWordPlayed={onWordPlayed}
      refresh={refresh}
    />
  );

  return (
    <section className={styles.audio} data-inline={inline || undefined} aria-label="发音设置与播放">
      {inline && playback}
      <div className={styles.heading}>
        <h2><AudioLines size={18} aria-hidden />听发音</h2>
        {source === "online"
          ? <span>在线人声 · {accents[accent]}</span>
          : voice && <span>本机 · {voice.name}</span>}
      </div>
      <div className={styles.settings}>
        <div className={styles.sources} role="group" aria-label="发音来源">
          {sources.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === id}
              onClick={() => changeSource(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.accents} role="group" aria-label="英语口音">
          {choices.map(({ id, name, available }) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === "online" ? accent === id : (!!voice && matchesAccent(voice, id))}
              disabled={source === "local" && !available}
              onClick={() => setAccent(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <label>语速
          <select
            value={rate}
            disabled={source === "local" && !voice}
            onChange={event => setRate(Number(event.target.value))}
          >
            {rates.map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
      </div>
      {message && <p role="status" className={styles.message}>{message}</p>}
      {source === "local" && !voice && voices.state === "ready" && (
        <button className={styles.retry} type="button" onClick={refresh}>重新检测</button>
      )}
      {!inline && playback}
    </section>
  );
}

function Playback({ word, reading, sentence, voice, accent, source, rate, onWordPlayed, refresh }: PronunciationProps & {
  voice?: SpeechSynthesisVoice;
  accent: Accent;
  source: AudioSource;
  rate: number;
  refresh: () => void;
}) {
  const [last, setLast] = useState<Target>();
  const [state, setState] = useState<PlaybackState>();
  const stop = useRef<() => void>(undefined);
  const playing = state === "speaking" || state === "starting";
  const label = last === "sentence" ? "例句" : "单词";
  const canPlayWord = Boolean(word.trim()) && (source === "online" || Boolean(voice));
  const canPlaySentence = Boolean(sentence) && Boolean(voice);
  const canReplay = last === "sentence" ? canPlaySentence : last === "word" ? canPlayWord : false;
  const status = state === "error" ? "朗读失败。请检查本机语音和播放权限，再重试。"
    : state === "starting" ? "正在准备朗读…"
    : state === "speaking" ? `正在朗读${label}…`
    : state === "ended" ? `${label}朗读完成`
    : state === "stopped" ? "已停止朗读" : "";

  // React Activity can hide a route without unmounting it.
  useLayoutEffect(() => {
    const cancel = () => stop.current?.();
    const onVisibility = () => { if (document.hidden) cancel(); };
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
      cancel();
    };
  }, [voice?.voiceURI, voice?.lang, voice?.name, accent, source, rate]);

  function play(target: Target) {
    if (target === "word") {
      if (!canPlayWord) return;
      setLast(target);
      stop.current = playWordWithFallback(word, accent, rate, voice, source, next => {
        setState(next);
        if (next === "ended") onWordPlayed?.();
        if (next === "error") refresh();
      }, reading);
      return;
    }
    if (!voice || !sentence) return;
    setLast(target);
    stop.current = speakLocal(sentence, voice, rate, next => {
      setState(next);
      if (next === "error") refresh();
    });
  }

  return (
    <>
      <div className={styles.play}>
        <button type="button" disabled={!canPlayWord} onClick={() => play("word")}>
          <Volume2 size={17} aria-hidden />朗读单词
        </button>
        {sentence && <button type="button" disabled={!canPlaySentence} onClick={() => play("sentence")}>
          <ListMusic size={17} aria-hidden />朗读例句
        </button>}
      </div>
      <div className={styles.actions}>
        <button type="button" disabled={!canReplay} onClick={() => last && play(last)}>
          <RotateCcw size={15} aria-hidden />重播
        </button>
        <button type="button" disabled={!playing} onClick={() => stop.current?.()}>
          <Square size={14} aria-hidden />停止
        </button>
      </div>
      <p className={styles.feedback} role="status">
        {status || (source === "online" ? "单词优先使用在线人声，失败自动回退本机" : voice && "只使用本机语音")}
      </p>
    </>
  );
}
