"use client";

import { ensureEntryNotes } from "#study-material";
import { entryShardOf, isOfficialWordId } from "./official-catalog.ts";
import { isByokConfigured, readByokConfig, requestByokCompanionAnswer } from "./byok-ai.ts";
import type { CompanionContext } from "./companion-personas.ts";
import {
  clarifyWord,
  concealedHint,
  extraExample,
  isConcealed,
  noMoreExamples,
  sentenceClue,
  tutorIntent,
  type TutorTurn,
  visibleHint,
} from "./companion-tutor.ts";
import { wordHref } from "./learner-gloss.ts";
import { contrastLabel, findContrast } from "./confusables.ts";
import {
  browserDictionaryLoader,
  isChineseQuery,
  searchDictionary,
} from "./dictionary-search.ts";
import { readDictEntry } from "./official-books-client.ts";
import { maskWordInSentence } from "./study-modes.ts";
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
  history: TutorTurn[],
  intent: ReturnType<typeof tutorIntent>,
): Promise<CompanionAnswer> {
  const trimmed = question.trim();
  const qLower = trimmed.toLowerCase();
  const currentWord = context.word?.trim() ?? "";
  const explicit = extractEnglishToken(trimmed);
  const meaning = intent === "simpler" || intent === "why"
    || /什么意思|什么含义|怎么理解|怎么翻译|怎么读|词义|释义|\bmean(?:ing)?\b/i.test(trimmed);
  const refersToCurrent = /这(?:个词|里|句)/.test(trimmed);
  const examples = intent === "another" || (!meaning && isExampleIntent(trimmed));
  const phrases = isCollocationIntent(trimmed);
  const target = explicit ?? currentWord;
  const active = target === currentWord ? context : undefined;

  if (intent === "hint" || intent === "next-hint") {
    return { mode: "local", reply: await visibleHint(context, history) };
  }

  if (intent === "translate") {
    const sentence = context.context?.trim();
    if (!sentence) return { mode: "local", reply: "这道题没有可翻译的例句。" };
    let zh = context.contextZh?.trim();
    if (!zh && context.wordId) {
      const entry = await readDictEntry(context.wordId).catch(() => null);
      zh = entry?.examples.find(ex => ex.en === sentence)?.zh?.trim();
    }
    return { mode: "local", reply: zh ? `整句译文：${zh}` : "这句话暂时没有收录中文译文，可以先查句中的生词。" };
  }

  if (intent === "clarify" || (intent && !target)) {
    return { mode: "local", reply: clarifyWord };
  }

  if (examples && active?.context) {
    const extra = await extraExample(active, history);
    if (extra) {
      return { mode: "local", reply: `${target} 例句精选：\n${extra.en}\n${extra.zh}` };
    }
    if (intent === "another" || extra === null) {
      return { mode: "local", reply: noMoreExamples };
    }
  }

  // The study bundle already has the reviewed sense. A short explanation
  // should still work when the learner has not cached the dictionary shard.
  const brief = active?.context && meaning && (intent || /一句话|简短|简要|怎么理解/.test(trimmed));
  if (brief && active?.wordId && active.context) {
    const senses = await import("./context-senses.ts").catch(() => null);
    const sense = senses?.contextSense(active.wordId, active.context.trim());
    if (sense) {
      const links = [{ href: wordHref("words", active.wordId, sense.word), label: `查看 ${sense.word} 详情` }];
      const cue = sense.cue ? `「${sense.cue}」` : "这句话";
      const explanation = intent === "simpler"
        ? `${sense.word} 这里指「${sense.meaning}」。`
        : `在${cue}中，${sense.word} 指「${sense.meaning}」。`;
      const clue = intent === "why" ? await sentenceClue(active) : undefined;
      return { mode: "local", reply: clue ? `${clue}\n${explanation}` : explanation, links };
    }
  }

  if (target && isMorphologyIntent(trimmed)) {
    const morph = analyzeWordMorphology(target);
    const links = active?.wordId ? [{ href: wordHref("words", active.wordId, target), label: `查看 ${target} 完整词条` }] : [];
    const senses = active?.wordId && active.context ? await import("./context-senses.ts").catch(() => null) : undefined;
    const sense = active?.wordId && active.context ? senses?.contextSense(active.wordId, active.context.trim()) : undefined;
    const recall = sense?.cue
      ? `把「${sense.cue}」连起来读，记住这里的意思是「${sense.meaning}」。遮住 ${target}，试着把短语补完整。`
      : "";
    if (morph && morph.segments.length > 0) {
      const parts = morph.segments.map((seg) => `${seg.part}（${seg.meaning}）`).join(" + ");
      const tip = recall || (active?.context ? "把这几部分连起来读一遍，再放回原句里回想它的意思。" : "先分段读，再合起来默写一遍。");
      return { mode: "local", reply: `${target} 拆解：${parts}。\n${tip}`, links };
    }
    if (recall && /怎么记|记忆/.test(trimmed) && !/词根|词缀/.test(trimmed)) {
      return { mode: "local", reply: recall, links };
    }
    const entry = active?.wordId ? await readDictEntry(active.wordId).catch(() => null) : null;
    if (entry?.family?.length) {
      const family = entry.family.slice(0, 4).map(([, w, , zh]) => `${w}（${zh}）`).join("、");
      return { mode: "local", reply: `${target} 暂无显式前后缀拆分，建议用同族词串联记忆：${family}。`, links };
    }
    return {
      mode: "local",
      reply: recall || `${target} 暂无可靠拆分，建议结合例句记忆。${active?.context || active?.meaning || ""}`,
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
      const links = [{ href: wordHref("words", entry.id, view.word), label: `查看 ${view.word} 详情` }];
      if (brief) {
        const reply = intent === "simpler"
          ? `${view.word} 常指「${view.meaning}」。`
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
        const original = active?.context && view.examples.find(ex => ex.en === active.context);
        if (examples && original) {
          const zh = active?.contextZh || original.zh;
          return { mode: "local", reply: `${view.word} 例句精选：\n目前只有这条原句可供参考。\n${original.en}${zh ? "\n" + zh : ""}`, links };
        }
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
        links: [{ href: wordHref("words", best.id, best.word), label: `查看 ${best.word} 详情` }],
      };
    }
    if (brief && !active?.meaning) {
      return { mode: "local", reply: "暂时查不到本句词义。你可以先试着根据上下文判断，稍后再查。" };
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
        links: hits.slice(0, 2).map((h) => ({ href: wordHref("words", h.id, h.word), label: h.word })),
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
          ? [{ href: wordHref("words", context.wordId, context.word), label: `打开 ${context.word} 详情` }]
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
  history: TutorTurn[] = [],
  signal?: AbortSignal,
  forceLocal = false,
): Promise<CompanionAnswer> {
  const trimmed = question.trim();
  if (!trimmed) {
    return {
      mode: "local",
      reply: "输入一个英文单词、中文词义，或点下方快捷问题开始提问吧。",
    };
  }

  // A lookup for a different word can still return the sentence being graded.
  // Before a course answer, only use the stage-specific local hint.
  if (context.courseStage && !context.resolved) return { mode: "local", reply: concealedHint(context) };
  if (context.onHint && !context.resolved) {
    return { mode: "local", reply: isConcealed(context) ? concealedHint(context) : await visibleHint(context, history) };
  }
  const intent = tutorIntent(trimmed, context, history, extractEnglishToken);
  // A hidden answer must not escape via the model prompt, a dictionary
  // example, a related word or a detail URL. Other explicit words still work.
  if (isConcealed(context)) {
    const explicit = extractEnglishToken(trimmed);
    const hidden = context.word?.trim().toLowerCase();
    if (explicit && hidden && !intent && explicit.toLowerCase() !== hidden) {
      const answer = await answerWithLocalBrain(trimmed, {}, [], undefined);
      const visible = [answer.reply, answer.note, ...(answer.links ?? []).flatMap(link => [link.href, link.label])];
      const linksToAnswer = answer.links?.some(link => link.href.split("?")[0] === `/words/${context.wordId}`);
      if (!linksToAnswer && !maskWordInSentence(visible.join(" "), hidden).matched) return answer;
    }
    return { mode: "local", reply: concealedHint(context) };
  }

  // Keep pre-answer hints local. An explicit request for the word's meaning
  // remains a separate operation, as does an open-ended online question.
  const safeHint = !context.resolved && (intent === "hint" || intent === "next-hint");
  if (intent && context.wordId && isOfficialWordId(context.wordId)) {
    // A fast follow-up can arrive before the study card's own entry request.
    await ensureEntryNotes(entryShardOf(context.wordId)).catch(() => undefined);
  }
  const config = forceLocal ? null : readByokConfig();
  if (!safeHint && config && isByokConfigured(config)) {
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
        ? [{ href: wordHref("words", context.wordId, context.word), label: `查看 ${context.word ?? "当前词"} 详情` }]
        : [];
      return { mode: "ai", reply, links };
    } catch {
      const fallback = await answerWithLocalBrain(trimmed, context, history, intent);
      return {
        ...fallback,
        note: "AI 接口暂时不可达，已为你切换至本地词典速答。",
      };
    }
  }

  return answerWithLocalBrain(trimmed, context, history, intent);
}
