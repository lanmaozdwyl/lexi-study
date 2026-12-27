import assert from "node:assert/strict";
import { test } from "node:test";
import { localEnglish, localWordText, matchesAccent, playWordWithFallback, selectVoice, speakLocal, type PlaybackState } from "../lib/word-audio.ts";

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

test("local homophones require a reviewed dictionary word and its exact current IPA", () => {
  const past = { id: "dict-read", phonetic: "/red/" };
  const wound = { id: "dict-wound", phonetic: "/waʊnd/" };
  assert.equal(localWordText("read", past), "red");
  assert.equal(localWordText("read", { ...past, phonetic: "/riːd/" }), "reed");
  assert.equal(localWordText("read", { ...past, phonetic: "/red/ 或 /riːd/" }), "read");
  assert.equal(localWordText("read", { ...past, id: "custom-read" }), "read");
  assert.equal(localWordText("Read a book.", past), "Read a book.");
  assert.equal(localWordText("reading", past), "reading");
  const sow = { id: "dict-sow", phonetic: "/səʊ/" };
  assert.equal(localWordText("sow", sow), "sew");
  assert.equal(localWordText("sow", { ...sow, phonetic: "/saʊ/" }), "sow");
  assert.equal(localWordText("sow", { ...sow, phonetic: "/səʊ/ 或 /saʊ/" }), "sow");
  assert.equal(localWordText("sow", { ...sow, id: "custom-sow" }), "sow");
  assert.equal(localWordText("I sow seeds.", sow), "I sow seeds.");
  assert.equal(localWordText("LED", { id: "dict-led", phonetic: "/ˌeliːˈdiː/" }), "L E D");
  for (const v of [us, uk]) assert.equal(localWordText("wound", wound, v), "wownd");
  for (const v of [undefined, remote, voice("Daniel", "en-US"), voice("Samantha", "en-US", false), voice("Other", "en-GB")]) {
    assert.equal(localWordText("wound", wound, v), "wound");
  }
});

test("stress cues belong to the exact local voice and a single reviewed reading", () => {
  for (const [word, ipa, cue, other, alternate] of [
    ["record", "/ˈrekɔːd/", "reckord", "/rɪˈkɔːd/"],
    ["conduct", "/ˈkɒndʌkt/", "konduct", "/kənˈdʌkt/"],
    ["construct", "/ˈkɒnstrʌkt/", "konstruct", "/kənˈstrʌkt/"],
    ["convict", "/ˈkɒnvɪkt/", "konvict", "/kənˈvɪkt/"],
    ["convert", "/ˈkɒnvɜːt/", "konvert", "/kənˈvɜːt/"],
    ["protest", "/ˈprəʊtest/", "prohtest", "/prəˈtest/"],
    ["delegate", "/ˈdelɪɡeɪt/", "delegait", "/ˈdelɪɡət/"],
    ["resume", "/ˈrezjuːmeɪ/", "resumé", "/rɪˈzjuːm/"],
    ["buffet", "/ˈbʌfɪt/", "Buffett", "/ˈbʊfeɪ/"],
    ["compact", "/ˈkɒmpækt/", "kompact", "/kəmˈpækt/", "compackt"],
    ["impact", "/ɪmˈpækt/", "impacked", "/ˈɪmpækt/"],
    ["allied", "/əˈlaɪd/", "uh-lied", "/ˈælaɪd/"],
    ["legitimate", "/lɪˈdʒɪtɪmeɪt/", "legitimait", "/lɪˈdʒɪtɪmət/"],
    ["excess", "/ɪkˈses/", "exsess", "/ˈekses/"],
    ["ferment", "/ˈfɜːment/", "fur-ment", "/fəˈment/"],
    ["converse", "/ˈkɒnvɜːs/", "konverse", "/kənˈvɜːs/"],
    ["articulate", "/ɑːˈtɪkjələt/", "articulut", "/ɑːˈtɪkjəleɪt/"],
    ["learned", "/ˈlɜːnɪd/", "learnèd", "/lɜːnd/"],
  ]) {
    const id = "dict-" + word;
    const reading = { id, phonetic: ipa };
    for (const v of [uk, us]) {
      assert.equal(localWordText(word, reading, v), cue);
      assert.equal(localWordText(word, { id, phonetic: other }, v), alternate ?? word);
      assert.equal(localWordText(word, { id, phonetic: ipa + " 或 " + other }, v), word);
      assert.equal(localWordText(word, { ...reading, id: "custom-" + word }, v), word);
      assert.equal(localWordText("Say " + word + ".", reading, v), "Say " + word + ".");
    }
    for (const v of [undefined, voice("Daniel", "en-GB", false), voice("Samantha", "en-GB"), voice("Other", "en-US")]) {
      assert.equal(localWordText(word, reading, v), word);
    }
  }
});

test("online playback sends the original spelling and a failed request falls back to the local reading", () => {
  const { spoken } = fakeEngine();
  let url = "";
  class FakeAudio {
    constructor(src: string) { url = src; }
    onerror?: () => void;
    play() { this.onerror?.(); }
    pause() {}
    load() {}
    removeAttribute() {}
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, "Audio");
  Object.assign(globalThis, { Audio: FakeAudio });
  try {
    for (const [word, phonetic, local] of [
      ["read", "/red/", "red"],
      ["articulate", "/ɑːˈtɪkjələt/", "articulut"],
    ]) {
      const stop = playWordWithFallback(word, "en-GB", 1, uk, "online", () => {}, { id: "dict-" + word, phonetic });
      assert.equal(new URL(url).searchParams.get("audio"), word);
      assert.equal(spoken.at(-1)?.text, local);
      stop();
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "Audio", original);
    else Reflect.deleteProperty(globalThis, "Audio");
  }
});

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
