export type Accent = "en-US" | "en-GB";
export type PlaybackState = "starting" | "speaking" | "ended" | "stopped" | "error";
export type AudioSource = "local" | "online";
export type WordReading = { id: string; phonetic?: string };

// SpeechSynthesisUtterance takes text. An isolated homograph gives the
// synthesizer no context. Use a homophone only for an exact, reviewed IPA.
// The printed word, dictation target and any online request keep the spelling.
const homophones = new Map(Object.entries({
  "read/red/": "red", "read/riːd/": "reed",
  "reading/ˈriːdɪŋ/": "reeding", "reading/ˈredɪŋ/": "Redding",
  "lead/led/": "led", "bow/baʊ/": "bough", "bow/bəʊ/": "beau",
  "sow/səʊ/": "sew",
  "bowed/bəʊd/": "bode", "bowing/ˈbəʊɪŋ/": "Boeing",
  "wind/waɪnd/": "wined", "rows/raʊz/": "rouse", "rows/rəʊz/": "rose",
  "tear/teə(r)/": "tare", "tear/tɪə(r)/": "tier", "tearing/ˈtɪərɪŋ/": "tiering",
  "does/dəʊz/": "doze", "mm/ˈmɪlɪmiːtə/": "millimetre",
  "led/ˌeliːˈdiː/": "L E D",
}));

// These spellings were checked with the two named local voices. Other
// engines can interpret them as individual letters, so leave those alone.
const testedSpellings = new Map(Object.entries({
  "lead/liːd/": "leed", "leading/ˈledɪŋ/": "ledding",
  "live/laɪv/": "lyve", "close/kləʊs/": "kloce", "closer/ˈkləʊzə/": "clozer",
  "bowed/baʊd/": "boughed", "bowing/ˈbaʊɪŋ/": "boughing",
  "row/raʊ/": "rhow", "rowing/ˈraʊɪŋ/": "rouwing", "wound/waʊnd/": "wownd",
  "used/juːst/": "yewst",
  // Stress and final syllables that the voices otherwise choose from an
  // isolated spelling. Keep the key tied to the selected example's IPA.
  "record/ˈrekɔːd/": "reckord", "conduct/ˈkɒndʌkt/": "konduct",
  "construct/ˈkɒnstrʌkt/": "konstruct", "convict/ˈkɒnvɪkt/": "konvict",
  "convert/ˈkɒnvɜːt/": "konvert", "protest/ˈprəʊtest/": "prohtest",
  "compact/kəmˈpækt/": "compackt", "compact/ˈkɒmpækt/": "kompact",
  "delegate/ˈdelɪɡeɪt/": "delegait", "resume/ˈrezjuːmeɪ/": "resumé",
  "buffet/ˈbʌfɪt/": "Buffett",
  "impact/ɪmˈpækt/": "impacked", "allied/əˈlaɪd/": "uh-lied",
  "legitimate/lɪˈdʒɪtɪmeɪt/": "legitimait", "excess/ɪkˈses/": "exsess",
  "ferment/ˈfɜːment/": "fur-ment", "converse/ˈkɒnvɜːs/": "konverse",
  "articulate/ɑːˈtɪkjələt/": "articulut",
  "learned/ˈlɜːnɪd/": "learnèd",
}));

export function localWordText(text: string, reading?: WordReading, voice?: SpeechSynthesisVoice) {
  const word = text.toLowerCase();
  if (!reading?.phonetic || reading.id !== "dict-" + word) return text;
  const key = word + reading.phonetic;
  const tested = voice?.localService && (voice.name === "Daniel" && matchesAccent(voice, "en-GB")
    || voice.name === "Samantha" && matchesAccent(voice, "en-US"));
  return homophones.get(key) ?? (tested ? testedSpellings.get(key) : undefined) ?? text;
}

export const AUDIO_SOURCE_KEY = "lexi-audio-source-v1";
const AUDIO_SOURCE_EVENT = "lexi-audio-source-change";

export function subscribeAudioSource(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === AUDIO_SOURCE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(AUDIO_SOURCE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(AUDIO_SOURCE_EVENT, cb);
  };
}

export function readAudioSource(): AudioSource {
  if (typeof window === "undefined") return "local";
  try {
    return window.localStorage.getItem(AUDIO_SOURCE_KEY) === "online" ? "online" : "local";
  } catch {
    return "local";
  }
}

export function saveAudioSource(source: AudioSource): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUDIO_SOURCE_KEY, source);
    window.dispatchEvent(new Event(AUDIO_SOURCE_EVENT));
  } catch {
    // Ignore storage write failures in private browsing or restricted contexts.
  }
}

export function buildOnlineAudioUrl(word: string, accent: Accent): string {
  const type = accent === "en-GB" ? 1 : 2;
  return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word.trim())}&type=${type}`;
}

export function localEnglish(voices: SpeechSynthesisVoice[]) {
  return voices.filter(voice => voice.localService === true && /^en(?:[-_]|$)/i.test(voice.lang));
}

export function matchesAccent(voice: SpeechSynthesisVoice, accent: Accent) {
  const tag = voice.lang.replaceAll("_", "-").toLowerCase();
  return tag === accent.toLowerCase() || tag.startsWith(accent.toLowerCase() + "-");
}

export function selectVoice(voices: SpeechSynthesisVoice[], accent: Accent) {
  const english = localEnglish(voices);
  const exact = english.filter(voice => matchesAccent(voice, accent));
  const available = exact.length ? exact : english;
  // Some systems sort novelty voices ahead of the regular English readers.
  return available.find(voice => voice.default)
    ?? available.find(voice => /^(Samantha|Daniel|Alex|Microsoft .+)\b/i.test(voice.name))
    ?? available[0];
}

// speechSynthesis has one queue per window. A stale cleanup must never cancel
// a more recent request from this control or another instance.
let stopActive: (() => void) | undefined;

export function speakLocal(
  text: string,
  voice: SpeechSynthesisVoice | undefined,
  rate: number,
  update: (state: PlaybackState) => void,
  accent: Accent = "en-US",
  reading?: WordReading,
) {
  stopActive?.();
  const stop = () => finish("stopped");
  let timer: ReturnType<typeof setTimeout>;
  let speech: SpeechSynthesis | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  let waiting = false;
  function stopWaiting() {
    if (!waiting) return;
    waiting = false;
    try { speech?.removeEventListener("voiceschanged", voicesChanged); } catch { /* Disconnected engine. */ }
    window.removeEventListener?.("pagehide", stop);
    clearTimeout(timer);
  }
  function finish(state: "ended" | "stopped" | "error") {
    if (stopActive !== stop) return;
    stopActive = undefined;
    stopWaiting();
    clearTimeout(timer);
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      if (state !== "ended") {
        try { speech?.cancel(); } catch { /* The engine may already be disconnected. */ }
      }
    }
    update(state);
  }

  function start(voices: SpeechSynthesisVoice[]) {
    if (stopActive !== stop || !speech || utterance) return;
    const notified = waiting;
    const current = voice ? localEnglish(voices).find(item =>
      item.voiceURI === voice.voiceURI && item.lang === voice.lang && item.name === voice.name)
      : selectVoice(voices, accent);
    // Never let the engine pick an implicit (possibly network) default.
    if (!current) {
      if (waiting) return; // Partial voice lists can arrive before local voices.
      finish("error");
      return;
    }
    stopWaiting();
    utterance = new SpeechSynthesisUtterance(localWordText(text, reading, current));
    utterance.lang = current.lang;
    utterance.voice = current;
    utterance.rate = rate;
    utterance.onstart = () => {
      if (stopActive !== stop) return;
      clearTimeout(timer);
      timer = setTimeout(() => finish("error"), 120_000);
      update("speaking");
    };
    utterance.onend = () => finish("ended");
    utterance.onerror = () => finish("error");
    if (!notified) update("starting");
    if (stopActive !== stop) return;
    timer = setTimeout(() => finish("error"), 8000);
    speech.speak(utterance);
  }

  function voicesChanged() {
    if (!waiting || !speech) return;
    try {
      const voices = speech.getVoices();
      if (voices.length) start(voices);
    } catch { finish("error"); }
  }

  stopActive = stop;
  try {
    speech = window.speechSynthesis;
    if (!text.trim() || typeof speech?.speak !== "function" || typeof SpeechSynthesisUtterance !== "function") {
      finish("error");
      return stop;
    }
    const voices = speech.getVoices();
    if (voices.length || !speech.addEventListener || !speech.removeEventListener) {
      start(voices);
    } else {
      // Android can publish an empty first snapshot. Subscribe before re-reading
      // and make one final check for engines that never dispatch the event.
      waiting = true;
      speech.addEventListener("voiceschanged", voicesChanged);
      window.addEventListener?.("pagehide", stop);
      timer = setTimeout(() => {
        voicesChanged();
        if (waiting) finish("error");
      }, 1500);
      update("starting");
      voicesChanged();
    }
  } catch {
    finish("error");
  }
  return stop;
}

function speakGenericFallback(
  text: string,
  accent: Accent,
  rate: number,
  update: (state: PlaybackState) => void,
) {
  stopActive?.();
  let timer: ReturnType<typeof setTimeout>;
  let speech: SpeechSynthesis | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  const stop = () => finish("stopped");

  function finish(state: "ended" | "stopped" | "error") {
    if (stopActive !== stop) return;
    stopActive = undefined;
    clearTimeout(timer);
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      if (state !== "ended") {
        try { speech?.cancel(); } catch { /* Ignore disconnected speech engine. */ }
      }
    }
    update(state);
  }

  stopActive = stop;
  try {
    speech = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!speech || typeof SpeechSynthesisUtterance !== "function" || !text.trim()) {
      finish("error");
      return stop;
    }
    utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    utterance.onstart = () => {
      if (stopActive !== stop) return;
      clearTimeout(timer);
      timer = setTimeout(() => finish("error"), 120_000);
      update("speaking");
    };
    utterance.onend = () => finish("ended");
    utterance.onerror = () => finish("error");
    update("starting");
    timer = setTimeout(() => finish("error"), 8000);
    speech.speak(utterance);
  } catch {
    finish("error");
  }
  return stop;
}

export function playWordWithFallback(
  text: string,
  accent: Accent,
  rate: number,
  voice: SpeechSynthesisVoice | undefined,
  source: AudioSource,
  update: (state: PlaybackState) => void,
  reading?: WordReading,
): () => void {
  const trimmed = text.trim();
  const localText = localWordText(text, reading, voice);
  const canTryOnline =
    source === "online" &&
    typeof Audio === "function" &&
    typeof navigator !== "undefined" &&
    navigator.onLine !== false &&
    trimmed.length > 0 &&
    trimmed.length <= 60 &&
    !/[.!?]/.test(trimmed);

  if (!canTryOnline) {
    return speakLocal(text, voice, rate, update, accent, reading);
  }

  stopActive?.();
  let timer: ReturnType<typeof setTimeout>;
  let audio: HTMLAudioElement | undefined;
  let settled = false;
  let delegateStop: (() => void) | undefined;

  function cleanupAudio() {
    clearTimeout(timer);
    if (audio) {
      audio.onplaying = audio.onended = audio.onerror = null;
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {
        /* Ignore media teardown errors. */
      }
      audio = undefined;
    }
  }

  const stop = () => {
    if (delegateStop) {
      delegateStop();
      return;
    }
    if (stopActive !== stop || settled) return;
    settled = true;
    stopActive = undefined;
    cleanupAudio();
    update("stopped");
  };

  function fallback() {
    if (stopActive !== stop || settled) return;
    settled = true;
    stopActive = undefined;
    cleanupAudio();
    delegateStop = voice
      ? speakLocal(localText, voice, rate, update)
      : speakGenericFallback(localText, accent, rate, update);
  }

  stopActive = stop;
  try {
    audio = new Audio(buildOnlineAudioUrl(trimmed, accent));
    audio.preload = "auto";
    audio.playbackRate = rate;
    audio.onplaying = () => {
      if (stopActive !== stop || settled) return;
      clearTimeout(timer);
      if (audio) audio.playbackRate = rate;
      timer = setTimeout(() => fallback(), 15_000);
      update("speaking");
    };
    audio.onended = () => {
      if (stopActive !== stop || settled) return;
      settled = true;
      stopActive = undefined;
      cleanupAudio();
      update("ended");
    };
    audio.onerror = () => fallback();
    update("starting");
    timer = setTimeout(() => fallback(), 3000);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => fallback());
    }
  } catch {
    fallback();
  }

  return stop;
}

export function speakLookupWord(hit: WordReading & { word: string }) {
  return speakLocal(hit.word, undefined, 1, () => {}, "en-US", hit);
}
