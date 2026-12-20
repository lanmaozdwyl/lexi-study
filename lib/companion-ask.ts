"use client";

import { isByokConfigured, readByokConfig, requestByokCompanionAnswer } from "./byok-ai.ts";
import type { CompanionContext } from "./companion-personas.ts";
import { contrastLabel, findContrast } from "./confusables.ts";
import {
  browserDictionaryLoader,
  isChineseQuery,
  searchDictionary,
} from "./dictionary-search.ts";
import { readDictEntry } from "./official-books-client.ts";
import { analyzeWordMorphology } from "./word-morphology.ts";

export type CompanionReplyLink = {
  href: string;
  label: string;
};

export type CompanionMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: "ai" | "local";
  links?: CompanionReplyLink[];
  note?: string;
};

export type CompanionAnswer = {
  mode: "ai" | "local";
  reply: string;
  links?: CompanionReplyLink[];
  note?: string;
};

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "what",
  "is",
  "are",
  "does",
  "mean",
  "meaning",
  "how",
  "use",
  "used",
  "this",
  "that",
  "word",
  "in",
  "of",
  "to",
  "a",
  "an",
  "it",
  "please",
]);

function extractEnglishToken(question: string): string | null {
  const trimmed = question.trim();
  if (/^[a-zA-Z][a-zA-Z'-]{0,40}$/.test(trimmed)) {
    return trimmed;
  }
  const matches = trimmed.match(/[a-zA-Z][a-zA-Z'-]{0,39}[a-zA-Z]/g);
  if (!matches) return null;
  for (const token of matches) {
    const lower = token.toLowerCase();
    if (!STOP_WORDS.has(lower)) return token;
  }
  return null;
}

function isMorphologyIntent(q: string): boolean {
  return /词根|词缀|前缀|后缀|怎么记|拆分|构词|记忆/.test(q);
}

function isCollocationIntent(q: string): boolean {
  return /搭配|短语|词组|怎么用|用法/.test(q);
}

function isExampleIntent(q: string): boolean {
  return /例句|造句|句子|语境/.test(q);
}

function isConfusableIntent(q: string): boolean {
  return /易混|辨析|区别|近义|反义|对比|区分/.test(q);
}

async function answerWithLocalBrain(
  question: string,
  context: CompanionContext,
): Promise<CompanionAnswer> {
  const trimmed = question.trim();
  const qLower = trimmed.toLowerCase();
  const currentWord = context.word?.trim() ?? "";
  const explicit = extractEnglishToken(trimmed);
  const meaning = /什么意思|什么含义|怎么理解|怎么翻译|怎么读|词义|释义|\bmean(?:ing)?\b/i.test(trimmed);
  const refersToCurrent = /这(?:个词|里|句)/.test(trimmed);
  const examples = !meaning && isExampleIntent(trimmed);
  const phrases = isCollocationIntent(trimmed);
  const target = explicit ?? currentWord;
  const active = target === currentWord ? context : undefined;

  if (target && isMorphologyIntent(trimmed)) {
    const morph = analyzeWordMorphology(target);
    const links = active?.wordId ? [{ href: `/words/${active.wordId}`, label: `查看 ${target} 完整词条` }] : [];
    if (morph && morph.segments.length > 0) {
      const parts = morph.segments.map((seg) => `${seg.part}（${seg.meaning}）`).join(" + ");
      return { mode: "local", reply: `${target} 拆解：${parts}。\n${morph.summary}`, links };
    }
    const entry = active?.wordId ? await readDictEntry(active.wordId).catch(() => null) : null;
    if (entry?.family?.length) {
      const family = entry.family.slice(0, 4).map(([, w, , zh]) => `${w}（${zh}）`).join("、");
      return { mode: "local", reply: `${target} 暂无显式前后缀拆分，建议用同族词串联记忆：${family}。`, links };
    }
    return {
      mode: "local",
      reply: `${target} 暂无可靠拆分，建议结合例句记忆。${active?.context || active?.meaning || ""}`,
      links,
    };
  }

  if (target && isConfusableIntent(trimmed)) {
    const pair = findContrast(target);
    if (pair) {
      const lines = pair.words.map((item) => `• ${item.word}：${item.cue}`).join("\n");
      return {
        mode: "local",
        reply: `易混词组「${contrastLabel(pair)}」辨析：\n${lines}`,
        links: [{ href: "/confusables", label: "前往易混词辨析专项练" }],
      };
    }
    return {
      mode: "local",
      reply: `内置易混词库暂未收录 ${target} 的对比组，可前往易混词辨析页练习高频词组。`,
      links: [{ href: "/confusables", label: "浏览易混词辨析" }],
    };
  }

  // Direct questions and quick prompts share the same sense, examples and link.
  // Keep explicit English casing until after the dictionary resolves the lemma.
  if (target && (explicit || refersToCurrent || meaning || examples || phrases)) {
    let entry = active?.wordId ? await readDictEntry(active.wordId).catch(() => null) : null;
    const best = entry ? undefined
      : (await searchDictionary(target, browserDictionaryLoader, { limit: 1 }).catch(() => []))[0];
    if (best) entry = await readDictEntry(best.id).catch(() => null);
    if (entry) {
      const { companionEntry } = await import("./companion-dictionary.ts");
      const view = companionEntry(entry, target, active);
      const links = [{ href: `/words/${entry.id}`, label: `查看 ${view.word} 详情` }];
      if (active?.context && meaning && /一句话|简短|简要/.test(trimmed)) {
        // Only claim a sentence-specific sense when it has been reviewed.
        const reply = view.cue
          ? `在「${view.cue}」中，${view.word} 指「${view.meaning}」。`
          : view.inContext ? `在这句话中，${view.word} 指「${view.meaning}」。`
            : `${view.word} 的常见意思是「${view.meaning}」。`;
        return { mode: "local", reply, links };
      }
      if (phrases && view.phrases.length) {
        return { mode: "local", reply: `${view.word} 高频搭配：${view.phrases.slice(0, 5).join(" / ")}。`, links };
      }
      if (phrases && view.fragment) {
        return { mode: "local", reply: `${view.word} 在原句中用作「${view.fragment}」，这里表示「${view.meaning}」。`, links };
      }
      if ((examples || phrases) && view.examples.length) {
        const picks = view.examples.slice(0, 2).map((ex, idx) =>
          `${idx + 1}. ${ex.en}${ex.zh ? `\n   ${ex.zh}` : ""}`).join("\n");
        return { mode: "local", reply: `${view.word} 例句精选：\n${picks}`, links };
      }
      const lemma = best?.matchType === "lemma" && best.matchedForm === target.toLowerCase();
      const head = lemma && best.lemmaNote ? best.lemmaNote
        : view.word.toLowerCase() !== target.toLowerCase() ? `相关词 · ${view.word}` : view.word;
      const lines = [`${head}${view.phonetic ? " " + view.phonetic : ""}`, `释义：${view.meaning}`];
      if (view.definition) lines.push(`英解：${view.definition}`);
      if (view.phrases.length) lines.push(`常用搭配：${view.phrases.slice(0, 3).join(" · ")}`);
      const example = view.examples[0];
      if (example) lines.push(`例句：${example.en}${example.zh ? `（${example.zh}）` : ""}`);
      const morph = analyzeWordMorphology(view.word);
      if (morph && morph.segments.length >= 2) {
        lines.push(`构词：${morph.segments.map((s) => `${s.part}(${s.meaning})`).join(" + ")}`);
      }
      return { mode: "local", reply: lines.join("\n"), links };
    }
    if (best) {
      return {
        mode: "local",
        reply: `${best.lemmaNote ?? best.word}\n释义：${best.shortZh}`,
        links: [{ href: `/words/${best.id}`, label: `查看 ${best.word} 详情` }],
      };
    }
    if (active?.context || active?.meaning) {
      return { mode: "local", reply: [target, active.meaning, active.context].filter(Boolean).join("\n") };
    }
  }

  // Chinese reverse lookup
  if (isChineseQuery(trimmed) && trimmed.length <= 12 && !/[？?怎么为什么]/.test(trimmed)) {
    const hits = await searchDictionary(trimmed, browserDictionaryLoader, { limit: 4 }).catch(
      () => [],
    );
    if (hits.length > 0) {
      const lines = hits.map((h) => `• ${h.word}${h.phonetic ? ` ${h.phonetic}` : ""}：${h.shortZh}`);
      return {
        mode: "local",
        reply: `查到与「${trimmed}」相关的词条：\n${lines.join("\n")}`,
        links: hits.slice(0, 2).map((h) => ({ href: `/words/${h.id}`, label: h.word })),
      };
    }
  }

  // Contextual fallback with crisp BYOK guidance
  if (currentWord && !qLower.includes("key")) {
    return {
      mode: "local",
      reply: `当前词「${context.word}」${context.meaning ? `（${context.meaning}）` : ""}。你可以直接输入句中任意生词（如 tore）秒查原形与释义，或点上方快捷问题查词根、搭配、例句和辨析。`,
      links: [
        ...(context.wordId
          ? [{ href: `/words/${context.wordId}`, label: `打开 ${context.word} 详情` }]
          : []),
        { href: "/ai-coach", label: "接入 API Key 解锁自由对话" },
      ],
    };
  }

  return {
    mode: "local",
    reply:
      "我可以立即帮你离线速查英文单词、不规则变形（如 tore → tear）、中文反查、词根拆解、高频搭配和易混词辨析。想聊任意开放式语法/长难句问题，接入个人 API Key 即可。",
    links: [{ href: "/ai-coach", label: "前往 AI 教练配置 Key" }],
  };
}

export async function answerCompanionQuestion(
  question: string,
  context: CompanionContext,
  history: { role: "user" | "assistant"; text: string }[] = [],
  signal?: AbortSignal,
): Promise<CompanionAnswer> {
  const trimmed = question.trim();
  if (!trimmed) {
    return {
      mode: "local",
      reply: "输入一个英文单词（如 tore）、中文词义，或点下方快捷问题开始提问吧。",
    };
  }

  const config = readByokConfig();
  if (config && isByokConfigured(config)) {
    try {
      const reply = await requestByokCompanionAnswer(
        {
          question: trimmed,
          currentWord: context.word,
          currentMeaning: context.meaning,
          currentSentence: context.context,
          history,
        },
        signal,
      );
      const links: CompanionReplyLink[] = context.wordId
        ? [{ href: `/words/${context.wordId}`, label: `查看 ${context.word ?? "当前词"} 详情` }]
        : [];
      return { mode: "ai", reply, links };
    } catch {
      const fallback = await answerWithLocalBrain(trimmed, context);
      return {
        ...fallback,
        note: "AI 接口暂时不可达，已为你切换至本地词典速答。",
      };
    }
  }

  return answerWithLocalBrain(trimmed, context);
}
