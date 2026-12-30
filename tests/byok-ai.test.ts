import assert from "node:assert/strict";
import test from "node:test";
import {
  BYOK_CONFIG_EVENT,
  BYOK_PROVIDER_PRESETS,
  BYOK_STORAGE_KEY,
  ByokError,
  clearByokConfig,
  extractJsonObject,
  isByokConfigured,
  readByokConfig,
  requestByokExamples,
  requestByokSentenceFeedback,
  requestByokTranslationFeedback,
  saveByokConfig,
  subscribeByokConfig,
  testByokConnection,
  validateByokBaseUrl,
  validateByokExamples,
  validateByokSentenceFeedback,
  type ByokConfig,
} from "../lib/byok-ai.ts";

function installFakeWindow(t: test.TestContext) {
  const localMap = new Map<string, string>();
  const sessionMap = new Map<string, string>();
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const dispatched: string[] = [];

  const makeStorage = (map: Map<string, string>) => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  });

  const fakeWindow = {
    localStorage: makeStorage(localMap),
    sessionStorage: makeStorage(sessionMap),
    addEventListener: (type: string, cb: (event: unknown) => void) => {
      const set = listeners.get(type) ?? new Set();
      set.add(cb);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, cb: (event: unknown) => void) => {
      listeners.get(type)?.delete(cb);
    },
    dispatchEvent: (event: { type: string }) => {
      dispatched.push(event.type);
      for (const cb of listeners.get(event.type) ?? []) {
        cb(event);
      }
      return true;
    },
  };

  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevFetch = globalThis.fetch;

  Object.assign(globalThis, { window: fakeWindow });
  clearByokConfig();
  dispatched.length = 0;

  t.after(() => {
    clearByokConfig();
    Object.assign(globalThis, { window: prevWindow, fetch: prevFetch });
  });

  return { localMap, sessionMap, dispatched, fakeWindow };
}

test("BYOK_PROVIDER_PRESETS covers required providers with valid https endpoints", () => {
  const ids = BYOK_PROVIDER_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ["deepseek", "siliconflow", "openrouter", "groq", "openai", "custom"]);
  for (const preset of BYOK_PROVIDER_PRESETS) {
    if (preset.id !== "custom") {
      const checked = validateByokBaseUrl(preset.baseUrl);
      assert.equal(checked.ok, true, `${preset.id} baseUrl should be valid`);
      assert.ok(preset.defaultModel.length > 0);
    }
  }
});

test("validateByokBaseUrl accepts https & loopback http, normalizes slashes, and rejects insecure/invalid urls", () => {
  assert.deepEqual(validateByokBaseUrl("https://api.deepseek.com/v1///"), {
    ok: true,
    url: "https://api.deepseek.com/v1",
  });
  assert.deepEqual(validateByokBaseUrl("  http://127.0.0.1:11434/v1/ "), {
    ok: true,
    url: "http://127.0.0.1:11434/v1",
  });
  assert.deepEqual(validateByokBaseUrl("http://localhost:8080/v1/"), {
    ok: true,
    url: "http://localhost:8080/v1",
  });

  for (const bad of [
    "",
    "   ",
    "not-a-url",
    "http://api.openai.com/v1",
    "ftp://api.openai.com/v1",
    "https://user:secret@api.openai.com/v1",
    "https://api.openai.com/v1?key=123",
    "https://api.openai.com/v1#hash",
    "https://api.openai.com/v1?",
  ]) {
    const res = validateByokBaseUrl(bad);
    assert.equal(res.ok, false, `Expected ${bad} to be rejected`);
  }
});

test("storage supports local vs session scopes, broadcasts events, and clears cleanly", (t) => {
  const { localMap, sessionMap, dispatched, fakeWindow } = installFakeWindow(t);

  assert.equal(readByokConfig(), null);
  assert.equal(isByokConfigured(), false);

  let notifications = 0;
  const unsubscribe = subscribeByokConfig(() => {
    notifications += 1;
  });

  const localCfg: ByokConfig = {
    provider: "deepseek",
    baseUrl: "https://api.deepseek.com/v1/",
    model: "deepseek-chat",
    apiKey: "sk-local-test",
    storage: "local",
  };
  saveByokConfig(localCfg);

  assert.ok(localMap.has(BYOK_STORAGE_KEY));
  assert.equal(sessionMap.has(BYOK_STORAGE_KEY), false);
  assert.equal(readByokConfig()?.baseUrl, "https://api.deepseek.com/v1");
  assert.equal(isByokConfigured(), true);
  assert.ok(dispatched.includes(BYOK_CONFIG_EVENT));
  assert.equal(notifications, 1);

  // Switching to session removes localStorage copy and writes sessionStorage.
  saveByokConfig({ ...localCfg, apiKey: "sk-session-test", storage: "session" });
  assert.equal(localMap.has(BYOK_STORAGE_KEY), false);
  assert.ok(sessionMap.has(BYOK_STORAGE_KEY));
  assert.equal(readByokConfig()?.apiKey, "sk-session-test");
  assert.equal(notifications, 2);

  // Cross-tab storage events trigger subscription only for BYOK key or null key.
  fakeWindow.dispatchEvent({ type: "storage", key: "unrelated-key" } as unknown as Event);
  assert.equal(notifications, 2);
  fakeWindow.dispatchEvent({ type: "storage", key: BYOK_STORAGE_KEY } as unknown as Event);
  assert.equal(notifications, 3);

  clearByokConfig();
  assert.equal(localMap.has(BYOK_STORAGE_KEY), false);
  assert.equal(sessionMap.has(BYOK_STORAGE_KEY), false);
  assert.equal(readByokConfig(), null);
  assert.equal(isByokConfigured(), false);
  assert.equal(notifications, 4);

  unsubscribe();
  saveByokConfig(localCfg);
  assert.equal(notifications, 4);
});

test("extractJsonObject handles clean JSON, markdown fences, think tags, and embedded braces", () => {
  assert.deepEqual(extractJsonObject('{"a":1,"b":"ok"}'), { a: 1, b: "ok" });
  assert.deepEqual(
    extractJsonObject('思考过程：<think>hidden</think>\n```json\n{"passed": true, "score": 92}\n```'),
    { passed: true, score: 92 },
  );
  assert.deepEqual(
    extractJsonObject('Here are the examples:\n```\n[{"en":"Hello {world}.","zh":"你好。","note":"问候"}]\n```\nHope it helps!'),
    [{ en: "Hello {world}.", zh: "你好。", note: "问候" }],
  );
  assert.deepEqual(
    extractJsonObject('Prefix prose {"explanation":"Avoid {raw} brackets."} suffix'),
    { explanation: "Avoid {raw} brackets." },
  );

  assert.throws(
    () => extractJsonObject("This response contains no structured data at all."),
    (err: unknown) => err instanceof ByokError && err.code === "INVALID_RESPONSE",
  );
});

test("validateByokSentenceFeedback and validateByokExamples enforce strict bounds", () => {
  const validSentence = {
    passed: true,
    score: 88.4,
    issues: ["轻微时态可优化"],
    explanation: "  整体语法正确，目标词使用贴切。  ",
    naturalRewrites: ["We allocated more resources to the project."],
    collocationTips: ["allocate funds to + 名词"],
  };
  assert.deepEqual(validateByokSentenceFeedback(validSentence), {
    passed: true,
    score: 88,
    issues: ["轻微时态可优化"],
    explanation: "整体语法正确，目标词使用贴切。",
    naturalRewrites: ["We allocated more resources to the project."],
    collocationTips: ["allocate funds to + 名词"],
  });

  for (const bad of [
    null,
    { ...validSentence, passed: "yes" },
    { ...validSentence, score: 101 },
    { ...validSentence, score: -1 },
    { ...validSentence, explanation: "   " },
    { ...validSentence, explanation: "a".repeat(1201) },
    { ...validSentence, naturalRewrites: [] },
    { ...validSentence, naturalRewrites: ["a", "b", "c", "d"] },
    { ...validSentence, issues: ["1", "2", "3", "4", "5", "6"] },
    { ...validSentence, collocationTips: ["1", "2", "3", "4", "5"] },
  ]) {
    assert.throws(() => validateByokSentenceFeedback(bad), ByokError);
  }

  const ex = { en: "They allocate time carefully.", zh: "他们合理分配时间。", note: "常见动宾搭配" };
  assert.deepEqual(validateByokExamples({ examples: [ex] }), [ex]);
  assert.deepEqual(validateByokExamples([ex, ex]), [ex, ex]);

  for (const badEx of [
    [],
    { examples: [] },
    [ex, ex, ex, ex],
    [{ en: "", zh: "中文", note: "说明" }],
    [{ en: "English", zh: "中文", note: "" }],
  ]) {
    assert.throws(() => validateByokExamples(badEx), ByokError);
  }
});

test("mocked fetch handles connection test, sentence, translation, examples, and error states", async (t) => {
  installFakeWindow(t);

  // Unconfigured calls fail immediately without invoking fetch
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response("{}");
  };
  await assert.rejects(
    requestByokSentenceFeedback({ word: "allocate", meaning: "分配", pos: "v.", userSentence: "We allocate funds." }),
    (err: unknown) => err instanceof ByokError && err.code === "NOT_CONFIGURED",
  );
  assert.equal(fetchCalled, false);

  const cfg: ByokConfig = {
    provider: "openrouter",
    baseUrl: "https://openrouter.ai/api/v1/",
    model: "openai/gpt-4o-mini",
    apiKey: "sk-mock-123",
    storage: "session",
  };

  // 1. testByokConnection
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(init?.method, "POST");
    const headers = init?.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer sk-mock-123");
    return new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), { status: 200 });
  };
  const conn = await testByokConnection(cfg);
  assert.equal(conn.ok, true);
  assert.equal(conn.model, "openai/gpt-4o-mini");
  assert.equal(conn.reply, "OK");

  saveByokConfig(cfg);

  // 2. requestByokSentenceFeedback
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                '```json\n{"passed":true,"score":91,"issues":[],"explanation":"搭配自然准确。","naturalRewrites":["The team allocated extra time for review."],"collocationTips":["allocate time for"]}\n```',
            },
          },
        ],
      }),
    );
  const sentRes = await requestByokSentenceFeedback({
    word: "allocate",
    meaning: "分配",
    pos: "v.",
    userSentence: "The team allocated time to review.",
  });
  assert.equal(sentRes.passed, true);
  assert.equal(sentRes.score, 91);

  // 3. requestByokTranslationFeedback (both en-to-zh and zh-to-en, validated via validateFeedback)
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                passed: false,
                errorTypes: ["word_choice"],
                explanation: "建议把资金译为拨付或分配。",
                referenceTranslation: "委员会决定拨付更多资金。",
                suggestions: ["注意 allocate 的正式语境用词。"],
              }),
            },
          },
        ],
      }),
    );
  const transRes = await requestByokTranslationFeedback({
    word: "allocate",
    sentence: "The committee decided to allocate more funds.",
    direction: "en-to-zh",
    userText: "委员会决定给更多钱。",
  });
  assert.equal(transRes.passed, false);
  assert.deepEqual(transRes.errorTypes, ["word_choice"]);

  // Invalid translation schema triggers INVALID_RESPONSE
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                passed: true,
                errorTypes: ["meaning"],
                explanation: "contradictory",
                referenceTranslation: "ref",
                suggestions: [],
              }),
            },
          },
        ],
      }),
    );
  await assert.rejects(
    requestByokTranslationFeedback({
      word: "allocate",
      sentence: "分配资金。",
      direction: "zh-to-en",
      userText: "Allocate funds.",
    }),
    (err: unknown) => err instanceof ByokError && err.code === "INVALID_RESPONSE",
  );

  // 4. requestByokExamples
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                examples: [
                  { en: "Please allocate two hours for sprint planning.", zh: "请为迭代规划留出两小时。", note: "allocate + 时间 + for" },
                ],
              }),
            },
          },
        ],
      }),
    );
  const examples = await requestByokExamples({
    word: "allocate",
    meaning: "分配",
    pos: "v.",
    scene: "work",
  });
  assert.equal(examples.length, 1);
  assert.match(examples[0].en, /allocate/);

  // 5. 401 / 403 / 429 / CORS TypeError / Abort / Timeout error handling
  for (const status of [401, 403]) {
    globalThis.fetch = async () => new Response("Unauthorized", { status });
    await assert.rejects(
      testByokConnection(cfg),
      (err: unknown) => err instanceof ByokError && err.code === "UNAUTHORIZED" && err.message.includes("API Key 无效"),
    );
  }

  globalThis.fetch = async () => new Response("Rate limit", { status: 429 });
  await assert.rejects(
    testByokConnection(cfg),
    (err: unknown) => err instanceof ByokError && err.code === "RATE_LIMITED" && err.message.includes("429"),
  );

  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(
    testByokConnection(cfg),
    (err: unknown) => err instanceof ByokError && err.code === "NETWORK_OR_CORS" && err.message.includes("CORS"),
  );

  const ac = new AbortController();
  globalThis.fetch = async (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });
    });
  const pending = testByokConnection(cfg, ac.signal);
  ac.abort();
  await assert.rejects(
    pending,
    (err: unknown) => err instanceof ByokError && err.code === "ABORTED",
  );
});

test("30s timeout aborts slow request and throws TIMEOUT ByokError", async (t) => {
  installFakeWindow(t);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.after(() => t.mock.timers.reset());

  const cfg: ByokConfig = {
    provider: "custom",
    baseUrl: "http://127.0.0.1:11434/v1/",
    model: "qwen2.5:7b",
    apiKey: "ollama",
    storage: "session",
  };

  globalThis.fetch = async (url, init) => {
    assert.equal(url, "http://127.0.0.1:11434/v1/chat/completions");
    return new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });
    });
  };

  const pending = testByokConnection(cfg);
  t.mock.timers.tick(30_000);
  await assert.rejects(
    pending,
    (err: unknown) => err instanceof ByokError && err.code === "TIMEOUT" && err.message.includes("超时"),
  );
});
