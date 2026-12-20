"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines } from "lucide-react";
import styles from "./harbor.module.css";

// User-initiated, synthesized locally. The loop uses a short mono noise
// buffer and two slow gain envelopes, never a download or microphone input.
function surf(context: AudioContext) {
  const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = noise.getChannelData(0);
  let filtered = 0;
  for (let i = 0; i < samples.length; i++) {
    filtered = .95 * filtered + .05 * (Math.random() * 2 - 1);
    samples[i] = filtered * Math.min(1, i / 80, (samples.length - i - 1) / 80);
  }
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const volume = context.createGain();
  volume.gain.value = .12;
  for (const [frequency, depth] of [[1 / 9, .07], [1 / 6, .025]]) {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    const amount = context.createGain();
    amount.gain.value = depth;
    oscillator.connect(amount).connect(volume.gain);
    oscillator.start();
  }
  const fade = context.createGain();
  fade.gain.setValueAtTime(0, context.currentTime);
  fade.gain.linearRampToValueAtTime(1, context.currentTime + 1.35);
  source.connect(volume).connect(fade).connect(context.destination);
  source.start();
}

export function SeaSound() {
  const audio = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<"off" | "playing" | "error">("off");

  function stop() {
    const current = audio.current;
    audio.current = null;
    if (current) void current.close().catch(() => {});
    setStatus("off");
  }

  useEffect(() => {
    const onHide = () => {
      if (document.hidden || document.documentElement.dataset.theme !== "dark") stop();
    };
    const observer = new MutationObserver(onHide);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", stop);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);

  async function toggle() {
    if (audio.current) return stop();
    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      audio.current = context;
      await context.resume();
      if (context !== audio.current) return;
      surf(context);
      setStatus("playing");
    } catch {
      if (context !== audio.current) return;
      stop();
      setStatus("error");
    }
  }

  return (
    <button type="button" aria-label="海浪声" aria-pressed={status === "playing"}
      className={styles.waves} onClick={toggle}>
      <AudioLines size={17} aria-hidden />
      <span aria-live="polite">{status === "error" ? "暂时无法播放" : status === "playing" ? "关闭海浪声" : "海浪声"}</span>
    </button>
  );
}
