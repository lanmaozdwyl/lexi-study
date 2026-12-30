import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  playSoundEffect,
  readSoundFxEnabled,
  saveSoundFxEnabled,
  SOUND_FX_CHANGE_EVENT,
  SOUND_FX_STORAGE_KEY,
  subscribeSoundFx,
} from "../lib/sound-effects.ts";
import {
  FOCUS_MODE_CHANGE_EVENT,
  readFocusMode,
  setFocusMode,
  subscribeFocusMode,
  toggleFocusMode,
} from "../lib/focus-mode.ts";

function installMockWindow(options?: { audioContext?: unknown; throwStorage?: boolean }) {
  const store = new Map<string, string>();
  const target = new EventTarget();
  const dispatchedEvents: string[] = [];

  const mockWindow = Object.assign(target, {
    localStorage: {
      getItem: (key: string) => {
        if (options?.throwStorage) throw new Error("storage blocked");
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options?.throwStorage) throw new Error("storage blocked");
        store.set(key, value);
      },
    },
    ...(options?.audioContext ? { AudioContext: options.audioContext } : {}),
  });

  const origDispatch = target.dispatchEvent.bind(target);
  mockWindow.dispatchEvent = (event: Event) => {
    dispatchedEvents.push(event.type);
    return origDispatch(event);
  };

  Object.defineProperty(globalThis, "window", {
    value: mockWindow,
    configurable: true,
    writable: true,
  });

  return { store, mockWindow, dispatchedEvents };
}

function installMockDocument() {
  const dataset: Record<string, string | undefined> = {};
  Object.defineProperty(globalThis, "document", {
    value: {
      documentElement: { dataset },
    },
    configurable: true,
    writable: true,
  });
  return { dataset };
}

afterEach(() => {
  setFocusMode(false);
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "document");
});

describe("lib/sound-effects", () => {
  it("handles SSR safely when window is undefined", () => {
    assert.equal(SOUND_FX_STORAGE_KEY, "lexi-sound-fx-v1");
    assert.equal(SOUND_FX_CHANGE_EVENT, "lexi-sound-fx-change");
    assert.equal(readSoundFxEnabled(), true);
    assert.doesNotThrow(() => saveSoundFxEnabled(false));
    const unsubscribe = subscribeSoundFx(() => {});
    assert.equal(typeof unsubscribe, "function");
    unsubscribe();
    assert.equal(playSoundEffect("correct"), false);
  });

  it("defaults to enabled, persists toggles, and treats '0' or 'false' as disabled", () => {
    const { store, dispatchedEvents } = installMockWindow();

    assert.equal(readSoundFxEnabled(), true);

    saveSoundFxEnabled(false);
    assert.equal(store.get(SOUND_FX_STORAGE_KEY), "0");
    assert.equal(readSoundFxEnabled(), false);
    assert.ok(dispatchedEvents.includes(SOUND_FX_CHANGE_EVENT));

    store.set(SOUND_FX_STORAGE_KEY, "false");
    assert.equal(readSoundFxEnabled(), false);

    saveSoundFxEnabled(true);
    assert.equal(store.get(SOUND_FX_STORAGE_KEY), "1");
    assert.equal(readSoundFxEnabled(), true);
  });

  it("notifies subscribers on custom change and matching storage events", () => {
    const { mockWindow } = installMockWindow();
    let notifications = 0;
    const unsubscribe = subscribeSoundFx(() => {
      notifications += 1;
    });

    saveSoundFxEnabled(false);
    assert.equal(notifications, 1);

    const matchingStorage = Object.assign(new Event("storage"), {
      key: SOUND_FX_STORAGE_KEY,
    });
    mockWindow.dispatchEvent(matchingStorage);
    assert.equal(notifications, 2);

    const unrelatedStorage = Object.assign(new Event("storage"), {
      key: "unrelated-key",
    });
    mockWindow.dispatchEvent(unrelatedStorage);
    assert.equal(notifications, 2);

    unsubscribe();
    saveSoundFxEnabled(true);
    assert.equal(notifications, 2);
  });

  it("safely returns false without throwing when AudioContext is unavailable", () => {
    installMockWindow();
    assert.equal(readSoundFxEnabled(), true);
    assert.equal(playSoundEffect("correct"), false);
    assert.equal(playSoundEffect("wrong"), false);
    assert.equal(playSoundEffect("complete"), false);
    assert.equal(playSoundEffect("tap"), false);
  });

  it("synthesizes subtle tones when AudioContext exists and stays silent when disabled", () => {
    let createdCount = 0;
    let resumeCount = 0;
    const recordedPeaks: number[] = [];
    const recordedFreqs: number[] = [];

    class FakeAudioContext {
      state: AudioContextState = "suspended";
      currentTime = 1;
      destination = {};
      constructor() {
        createdCount += 1;
      }
      resume() {
        resumeCount += 1;
        this.state = "running";
        return Promise.resolve();
      }
      createOscillator() {
        return {
          type: "sine" as OscillatorType,
          frequency: {
            setValueAtTime: (freq: number) => {
              recordedFreqs.push(freq);
            },
          },
          connect: () => {},
          start: () => {},
          stop: () => {},
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: () => {},
            exponentialRampToValueAtTime: (value: number) => {
              if (value > 0.001) recordedPeaks.push(value);
            },
          },
          connect: () => {},
        };
      }
    }

    installMockWindow({ audioContext: FakeAudioContext });

    assert.equal(playSoundEffect("correct"), true);
    assert.equal(playSoundEffect("wrong"), true);
    assert.equal(playSoundEffect("complete"), true);
    assert.equal(playSoundEffect("tap"), true);

    assert.equal(createdCount, 1);
    assert.equal(resumeCount, 1);
    assert.ok(recordedPeaks.length > 0);
    for (const peak of recordedPeaks) {
      assert.ok(peak <= 0.08, `Expected peak gain <= 0.08, got ${peak}`);
    }
    assert.ok(recordedFreqs.includes(523.25));
    assert.ok(recordedFreqs.includes(659.25));
    assert.ok(recordedFreqs.includes(783.99));
    assert.ok(recordedFreqs.includes(220));
    assert.ok(recordedFreqs.includes(175));
    assert.ok(recordedFreqs.includes(600));

    saveSoundFxEnabled(false);
    assert.equal(playSoundEffect("correct"), false);
  });
});

describe("lib/focus-mode", () => {
  it("defaults to false, syncs document.documentElement.dataset.focusMode, and toggles cleanly", () => {
    const { dataset } = installMockDocument();

    assert.equal(FOCUS_MODE_CHANGE_EVENT, "lexi-focus-mode-change");
    assert.equal(readFocusMode(), false);
    assert.equal("focusMode" in dataset, false);

    setFocusMode(true);
    assert.equal(readFocusMode(), true);
    assert.equal(dataset.focusMode, "true");

    setFocusMode(false);
    assert.equal(readFocusMode(), false);
    assert.equal("focusMode" in dataset, false);

    assert.equal(toggleFocusMode(), true);
    assert.equal(readFocusMode(), true);
    assert.equal(dataset.focusMode, "true");

    assert.equal(toggleFocusMode(), false);
    assert.equal(readFocusMode(), false);
    assert.equal("focusMode" in dataset, false);
  });

  it("fires subscribers, dispatches window event when present, and unsubscribes properly", () => {
    installMockDocument();
    const { dispatchedEvents } = installMockWindow();

    let calls = 0;
    const unsubscribe = subscribeFocusMode(() => {
      calls += 1;
    });

    setFocusMode(true);
    assert.equal(calls, 1);
    assert.equal(dispatchedEvents.filter((e) => e === FOCUS_MODE_CHANGE_EVENT).length, 1);

    toggleFocusMode();
    assert.equal(calls, 2);
    assert.equal(dispatchedEvents.filter((e) => e === FOCUS_MODE_CHANGE_EVENT).length, 2);

    unsubscribe();
    setFocusMode(true);
    assert.equal(calls, 2);
  });
});
