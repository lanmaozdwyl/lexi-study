export const SOUND_FX_STORAGE_KEY = "lexi-sound-fx-v1";
export const SOUND_FX_CHANGE_EVENT = "lexi-sound-fx-change";

export type SoundEffectKind = "correct" | "wrong" | "complete" | "tap";

type ToneSpec = {
  type: OscillatorType;
  frequency: number;
  startOffset: number;
  duration: number;
  peakGain: number;
};

const MAX_SOUND_FX_GAIN = 0.08;

const TONE_PATTERNS: Record<SoundEffectKind, readonly ToneSpec[]> = {
  correct: [
    { type: "sine", frequency: 523.25, startOffset: 0, duration: 0.12, peakGain: 0.06 },
    { type: "sine", frequency: 659.25, startOffset: 0.08, duration: 0.18, peakGain: 0.065 },
  ],
  wrong: [
    { type: "triangle", frequency: 220, startOffset: 0, duration: 0.13, peakGain: 0.055 },
    { type: "triangle", frequency: 175, startOffset: 0.1, duration: 0.18, peakGain: 0.05 },
  ],
  complete: [
    { type: "sine", frequency: 523.25, startOffset: 0, duration: 0.15, peakGain: 0.055 },
    { type: "sine", frequency: 659.25, startOffset: 0.09, duration: 0.16, peakGain: 0.06 },
    { type: "sine", frequency: 783.99, startOffset: 0.18, duration: 0.28, peakGain: 0.07 },
  ],
  tap: [
    { type: "sine", frequency: 600, startOffset: 0, duration: 0.045, peakGain: 0.04 },
  ],
};

type AudioContextCtor = new () => AudioContext;

let sharedAudioCtx: AudioContext | null = null;
let sharedAudioCtor: AudioContextCtor | null = null;

/** Reads whether study sound effects are enabled (SSR-safe, defaults to true). */
export function readSoundFxEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const value = window.localStorage?.getItem(SOUND_FX_STORAGE_KEY);
    if (value === "0" || value === "false") return false;
  } catch {
    // Ignore blocked storage contexts
  }
  return true;
}

/** Persists sound effects preference and notifies subscribers. */
export function saveSoundFxEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.setItem(SOUND_FX_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore blocked storage contexts
  }
  try {
    if (typeof window.dispatchEvent === "function" && typeof Event === "function") {
      window.dispatchEvent(new Event(SOUND_FX_CHANGE_EVENT));
    }
  } catch {
    // Ignore event dispatch failures in constrained contexts
  }
}

/** Subscribes to sound effect preference changes across same-tab and storage events. */
export function subscribeSoundFx(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === SOUND_FX_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener(SOUND_FX_CHANGE_EVENT, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SOUND_FX_CHANGE_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== "function") return null;

  if (sharedAudioCtx && sharedAudioCtor === Ctor && sharedAudioCtx.state !== "closed") {
    return sharedAudioCtx;
  }
  try {
    sharedAudioCtx = new Ctor();
    sharedAudioCtor = Ctor;
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function scheduleTone(ctx: AudioContext, tone: ToneSpec): void {
  const startTime = ctx.currentTime + tone.startOffset;
  const peak = Math.min(tone.peakGain, MAX_SOUND_FX_GAIN);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = tone.type;
  osc.frequency.setValueAtTime(tone.frequency, startTime);

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.exponentialRampToValueAtTime(peak, startTime + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + tone.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + tone.duration + 0.02);
}

/** Plays a subtle synthesized Web Audio cue when sound effects are enabled. */
export function playSoundEffect(kind: SoundEffectKind): boolean {
  if (typeof window === "undefined" || !readSoundFxEnabled()) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      ctx.resume?.().catch(() => {});
    }
    const pattern = TONE_PATTERNS[kind];
    for (const tone of pattern) {
      scheduleTone(ctx, tone);
    }
    return true;
  } catch {
    return false;
  }
}
