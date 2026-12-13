import assert from "node:assert/strict";
import { test } from "node:test";
import { localEnglish, matchesAccent, selectVoice, speakLocal, type PlaybackState } from "../lib/word-audio.ts";

function voice(name: string, lang: string, localService = true, preferred = false): SpeechSynthesisVoice {
  return { name, lang, voiceURI: name, localService, default: preferred };
}
const us = voice("Samantha", "en-US");
const uk = voice("Daniel", "en_GB");
const remote = voice("Network", "en-US", false, true);

test("local accent matching tolerates locale variants and never picks remote or non-English voices", () => {
  const available = [remote, voice("Français", "fr-FR"), voice("Bells", "en-us"), us, uk];
  assert.deepEqual(localEnglish(available), available.slice(2));
  assert.equal(selectVoice(available, "en-US"), us);
  assert.equal(selectVoice(available, "en-GB"), uk);
  assert.equal(selectVoice([remote], "en-US"), undefined);
  assert.equal(selectVoice([], "en-GB"), undefined);
  assert.equal(selectVoice([uk, remote], "en-US"), uk);
  const other = voice("Other", "en-AU");
  assert.equal(selectVoice([other], "en-GB"), other);
  assert.equal(matchesAccent(other, "en-GB"), false);
  assert.equal(matchesAccent(voice("US", "en-US-x-local"), "en-US"), true);
});

function fakeEngine() {
  const spoken: SpeechSynthesisUtterance[] = [];
  const engine = {
    getVoices: () => [us, uk, remote],
    cancelCount: 0,
    cancel() { this.cancelCount++; },
    speak(item: SpeechSynthesisUtterance) { spoken.push(item); },
  };
  class Utterance {
    text: string;
    constructor(text: string) { this.text = text; }
  }
  // Node runs this file in its own test process.
  Object.assign(globalThis, { window: { speechSynthesis: engine }, SpeechSynthesisUtterance: Utterance });
  return { engine, spoken };
}

test("new playback cancels the last request once and ignores stale events and cleanup", () => {
  const { engine, spoken } = fakeEngine();
  const states: PlaybackState[] = [];
  const stop = speakLocal("First", us, 1, value => states.push(value));
  const lateEnd = spoken[0].onend!;
  const later = speakLocal("Second sentence.", uk, 0.8, value => states.push(value));
  stop();
  lateEnd.call(spoken[0], {} as SpeechSynthesisEvent);
  const second = spoken[1];
  assert.equal(second.text, "Second sentence.");
  assert.equal(second.rate, 0.8);
  assert.equal(second.voice, uk);
  assert.equal(second.lang, uk.lang);
  second.onstart?.({} as SpeechSynthesisEvent);
  second.onend?.({} as SpeechSynthesisEvent);
  later();
  assert.equal(engine.cancelCount, 1);
  assert.deepEqual(states, ["starting", "stopped", "starting", "speaking", "ended"]);
});

test("stop and engine errors terminate a request and allow retry", () => {
  const { engine, spoken } = fakeEngine();
  const states: PlaybackState[] = [];
  const play = () => speakLocal("Test", us, 1, value => states.push(value));
  const cancel = play();
  cancel();
  cancel();
  play();
  spoken[1].onerror?.({} as SpeechSynthesisErrorEvent);
  engine.speak = () => { throw new Error("disabled"); };
  play();
  assert.equal(engine.cancelCount, 3);
  assert.deepEqual(states, ["starting", "stopped", "starting", "error", "starting", "error"]);
});

test("voice removal or a remote replacement fails closed before speaking", () => {
  const { engine, spoken } = fakeEngine();
  const states: PlaybackState[] = [];
  engine.getVoices = () => [{ ...us, localService: false }, remote];
  for (const selected of [us, uk, remote]) {
    speakLocal("Private", selected, 1, value => states.push(value));
  }
  assert.deepEqual(spoken, []);
  assert.deepEqual(states, ["error", "error", "error"]);
});
