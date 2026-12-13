export type Accent = "en-US" | "en-GB";
export type PlaybackState = "starting" | "speaking" | "ended" | "stopped" | "error";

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
  voice: SpeechSynthesisVoice,
  rate: number,
  update: (state: PlaybackState) => void,
) {
  stopActive?.();
  const stop = () => finish("stopped");
  let timer: ReturnType<typeof setTimeout>;
  let speech: SpeechSynthesis | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  function finish(state: "ended" | "stopped" | "error") {
    if (stopActive !== stop) return;
    stopActive = undefined;
    clearTimeout(timer);
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      if (state !== "ended") {
        try { speech?.cancel(); } catch { /* The engine may already be disconnected. */ }
      }
    }
    update(state);
  }

  stopActive = stop;
  try {
    speech = window.speechSynthesis;
    const current = localEnglish(speech.getVoices()).find(item =>
      item.voiceURI === voice.voiceURI && item.lang === voice.lang && item.name === voice.name);
    // Never let the engine pick an implicit (possibly network) default.
    if (!current || !text.trim()) {
      finish("error");
      return stop;
    }
    utterance = new SpeechSynthesisUtterance(text);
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
    update("starting");
    timer = setTimeout(() => finish("error"), 8000);
    speech.speak(utterance);
  } catch {
    finish("error");
  }
  return stop;
}
