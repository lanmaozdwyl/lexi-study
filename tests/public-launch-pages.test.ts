import test from "node:test";
import assert from "node:assert/strict";
import { validateFeedback } from "../lib/ai/feedback.ts";
import { AiError, aiConfigurationStatus, assertAiPubliclyEnabled, readAiConfig, readAiPublicMode } from "../lib/server/ai-config.ts";
import { AiRequestLimiter } from "../lib/server/ai-limits.ts";
import { submitTranslation } from "../lib/server/ai-service.ts";
import { readFileSync } from "node:fs";
import { createProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const sampleBook = makeImportedBook("测试词书", "模板", previewWordbook(readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8")).words, "2026-12-01T00:00:00.000Z");
const sampleProgress = { ...createProgress(), customBooks: [sampleBook] };
const sampleWordId = sampleBook.wordIds[0];

const account = { id: "public-launch-test", username: "public_test", displayName: "公测验证" };
const configuredEnv = {
  LEXI_AI_API_KEY: "test-only-key",
  LEXI_AI_MODEL: "test-only-model",
};
const sampleFeedback = {
  passed: true,
  errorTypes: [],
  explanation: "模拟点评反馈。",
  referenceTranslation: "委员会决定向当地图书馆拨付更多资金。",
  suggestions: ["表达自然"],
};

const isAiError = (code: string, status: number, message?: string) => (error: unknown) =>
  error instanceof AiError &&
  error.code === code &&
  error.status === status &&
  (!message || error.message === message);

test("readAiPublicMode defaults unknown or empty values to auto and normalizes valid modes", () => {
  assert.equal(readAiPublicMode({}), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "" }), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "   " }), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "auto" }), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "AUTO" }), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "unknown" }), "auto");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "coming-soon" }), "coming-soon");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: " Coming-Soon " }), "coming-soon");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "hidden" }), "hidden");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: " HIDDEN " }), "hidden");
  assert.equal(readAiPublicMode({ LEXI_AI_PUBLIC_MODE: "enabled" }), "enabled");
});

test("aiConfigurationStatus reflects auto, enabled, coming-soon and hidden modes accurately", () => {
  assert.deepEqual(aiConfigurationStatus({}), {
    configured: false,
    publicMode: "auto",
    serviceMessage: "尚未配置 AI 服务",
  });
  assert.deepEqual(aiConfigurationStatus({ LEXI_AI_PUBLIC_MODE: "auto" }), {
    configured: false,
    publicMode: "auto",
    serviceMessage: "尚未配置 AI 服务",
  });
  assert.deepEqual(aiConfigurationStatus({ LEXI_AI_PUBLIC_MODE: "invalid-value" }), {
    configured: false,
    publicMode: "auto",
    serviceMessage: "尚未配置 AI 服务",
  });
  assert.deepEqual(aiConfigurationStatus(configuredEnv), {
    configured: true,
    publicMode: "enabled",
    serviceMessage: "AI 服务已配置，提交后由模型生成点评。",
  });
  assert.deepEqual(aiConfigurationStatus({ ...configuredEnv, LEXI_AI_PUBLIC_MODE: "enabled" }), {
    configured: true,
    publicMode: "enabled",
    serviceMessage: "AI 服务已配置，提交后由模型生成点评。",
  });
  assert.deepEqual(aiConfigurationStatus({ LEXI_AI_PUBLIC_MODE: "enabled" }), {
    configured: false,
    publicMode: "enabled",
    serviceMessage: "尚未配置 AI 服务",
  });
  assert.deepEqual(aiConfigurationStatus({ ...configuredEnv, LEXI_AI_PUBLIC_MODE: "coming-soon" }), {
    configured: false,
    publicMode: "coming-soon",
    serviceMessage: "AI 翻译点评公测筹备中 · 暂未开放",
  });
  assert.deepEqual(aiConfigurationStatus({ LEXI_AI_PUBLIC_MODE: "coming-soon" }), {
    configured: false,
    publicMode: "coming-soon",
    serviceMessage: "AI 翻译点评公测筹备中 · 暂未开放",
  });
  assert.deepEqual(aiConfigurationStatus({ ...configuredEnv, LEXI_AI_PUBLIC_MODE: "hidden" }), {
    configured: false,
    publicMode: "hidden",
    serviceMessage: "AI 翻译入口当前未开放，可继续使用语境练习、错题本与专项复习。",
  });
  assert.deepEqual(aiConfigurationStatus({ LEXI_AI_PUBLIC_MODE: "hidden" }), {
    configured: false,
    publicMode: "hidden",
    serviceMessage: "AI 翻译入口当前未开放，可继续使用语境练习、错题本与专项复习。",
  });
});

test("coming-soon and hidden modes reject before model invocation even when keys and generator are provided", async () => {
  for (const [mode, code, message] of [
    ["coming-soon", "AI_COMING_SOON", "AI 翻译点评公测筹备中，暂未开放。"],
    ["hidden", "AI_DISABLED", "AI 翻译入口当前未开放。"],
  ] as const) {
    const env = { ...configuredEnv, LEXI_AI_PUBLIC_MODE: mode };
    assert.throws(() => assertAiPubliclyEnabled(env), isAiError(code, 503, message));
    assert.throws(() => readAiConfig(env), isAiError(code, 503, message));

    let generated = false;
    const limiter = new AiRequestLimiter();
    for (let i = 0; i < 15; i++) {
      await assert.rejects(
        submitTranslation(
          account,
          sampleProgress,
          { accountId: account.id, wordId: sampleWordId, translation: "我们适应变化。" },
          {
            readConfig: () => readAiConfig(env),
            limiter,
            generate: async () => {
              generated = true;
              return validateFeedback(sampleFeedback);
            },
          },
        ),
        isAiError(code, 503, message),
      );
    }
    assert.equal(generated, false);

    // Turning the mode back to auto with valid config confirms limiter budget was untouched.
    const feedback = await submitTranslation(
      account,
      sampleProgress,
      { accountId: account.id, wordId: sampleWordId, translation: "我们适应变化。" },
      {
        readConfig: () => readAiConfig({ ...configuredEnv, LEXI_AI_PUBLIC_MODE: "auto" }),
        limiter,
        generate: async () => {
          generated = true;
          return validateFeedback(sampleFeedback);
        },
      },
    );
    assert.equal(generated, true);
    assert.deepEqual(feedback, sampleFeedback);
  }
});
