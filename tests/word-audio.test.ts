import assert from "node:assert/strict";
import { test } from "node:test";
import { localEnglish, localWordText, matchesAccent, playWordWithFallback, selectVoice, speakLocal, speakLookupWord, type PlaybackState } from "../lib/word-audio.ts";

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

function delayedEngine() {
  const { engine, spoken } = fakeEngine();
  const waiting = new Set<() => void>();
  const hide = new Set<() => void>();
  const listen = (name: string, handlers: Set<() => void>) => ({
    addEventListener(event: string, handler: () => void) { assert.equal(event, name); handlers.add(handler); },
    removeEventListener(event: string, handler: () => void) { assert.equal(event, name); handlers.delete(handler); },
  });
  Object.assign(engine, listen("voiceschanged", waiting));
  Object.assign(window, listen("pagehide", hide));
  engine.getVoices = () => [];
  return {
    engine, spoken, waiting, hide,
    publish(...voices: SpeechSynthesisVoice[]) {
      engine.getVoices = () => voices;
      for (const handler of [...waiting]) handler();
    },
    clean() { assert.equal(waiting.size, 0); assert.equal(hide.size, 0); },
  };
}

test("an initially empty voice list waits for local English and applies pronunciation cues exactly once", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { spoken, waiting, publish, clean } = delayedEngine();
  const states: PlaybackState[] = [];
  const stop = playWordWithFallback("wound", "en-GB", 0.8, undefined, "local", state => states.push(state),
    { id: "dict-wound", phonetic: "/waʊnd/" });
  assert.deepEqual(states, ["starting"]);
  assert.equal(waiting.size, 1);
  publish();
  publish(remote, voice("Other", "fr-FR"));
  assert.equal(spoken.length, 0);
  publish(remote, us, uk);
  clean();
  publish(us);
  t.mock.timers.tick(1600);
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].voice, uk);
  assert.equal(spoken[0].rate, 0.8);
  assert.equal(spoken[0].text, "wownd");
  spoken[0].onstart?.({} as SpeechSynthesisEvent);
  spoken[0].onend?.({} as SpeechSynthesisEvent);
  stop();
  assert.deepEqual(states, ["starting", "speaking", "ended"]);
});

test("lookup cancellation, replacement, pagehide and late voice notifications cannot resurrect a stale word", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { spoken, waiting, hide, publish, clean } = delayedEngine();
  const first = speakLookupWord({ id: "dict-read", word: "read", phonetic: "/red/" });
  const stale = [...waiting][0];
  const second = speakLookupWord({ id: "dict-record", word: "record", phonetic: "/ˈrekɔːd/" });
  first();
  assert.equal(waiting.size, 1);
  assert.equal(hide.size, 1);
  stale();
  for (const handler of [...hide]) handler();
  second();
  clean();
  speakLookupWord({ id: "dict-read", word: "read", phonetic: "/red/" })();
  clean();
  const last = speakLookupWord({ id: "dict-record", word: "record", phonetic: "/ˈrekɔːd/" });
  publish(us, uk);
  stale();
  assert.deepEqual(spoken.map(item => item.text), ["reckord"]);
  assert.equal(spoken[0].voice, us);
  last();
  t.mock.timers.tick(10000);
  clean();
});

test("a missing pinned voice times out once, with no remote or implicit speech and no listener leaks", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { spoken, publish, clean } = delayedEngine();
  const states: PlaybackState[] = [];
  const stop = speakLocal("Private", us, 1, value => states.push(value));
  publish(uk, { ...us, localService: false });
  t.mock.timers.tick(1500);
  clean();
  publish(us);
  stop();
  assert.equal(spoken.length, 0);
  assert.deepEqual(states, ["starting", "error"]);
});

test("initial subscription race and silent voice loading both use the current list and clean up", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const readyAt of [2, 3]) {
    const { engine, spoken, clean } = delayedEngine();
    let reads = 0;
    engine.getVoices = () => ++reads >= readyAt ? [us] : [];
    const stop = speakLocal("Text", us, 1, () => {});
    t.mock.timers.tick(1500);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].voice, us);
    clean();
    stop();
  }
});

test("errors while checking refreshed voices release both listeners and the wait timer", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { engine, waiting, clean } = delayedEngine();
  const states: PlaybackState[] = [];
  speakLocal("Local", undefined, 1, state => states.push(state));
  engine.getVoices = () => { throw new Error("speech engine closed"); };
  for (const handler of waiting) handler();
  t.mock.timers.tick(1500);
  assert.deepEqual(states, ["starting", "error"]);
  clean();
});
