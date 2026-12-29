// Bundled as one same-origin ES module for the opt-in offline package.
// No account sessions, remote AI calls or secondary progress writes here.
import { courseCompanionContext } from "../lib/ai-course-companion.ts";
import { buildAiLessonForWord, evaluateEnToZhStage, isSlotCorrect, parseSentenceSlots } from "../lib/ai-course-engine.ts";
import { answerCompanionQuestion } from "../lib/companion-ask.ts";
import { companionEntry } from "../lib/companion-dictionary.ts";
import type { CompanionContext } from "../lib/companion-personas.ts";
import type { TutorTurn } from "../lib/companion-tutor.ts";
import { browserDictionaryLoader, searchDictionary } from "../lib/dictionary-search.ts";
import { readDictEntry } from "../lib/official-books-client.ts";
import { packFiles, packRoot, toolsCache, type Pack } from "../lib/offline-material.ts";
import { setOfflineLexiconReader } from "../lib/public-lexicon.ts";
import { buildConsolidationWord } from "../lib/study-consolidation.ts";
import type { WordItem } from "../lib/study-data.ts";

const missing = "本机资料不完整，请联网后在离线学习中点“补齐离线资料”。";
function installReader(index: Pack) {
  packFiles(index);
  const groups = new Map<string, Promise<Record<string, unknown>>>();
  setOfflineLexiconReader(async path => {
    const hash = index.files[path];
    if (!hash) throw new Error(missing);
    let task = groups.get(hash);
    if (!task) {
      const key = packRoot + hash + ".json";
      task = caches.match(key, { cacheName: toolsCache }).then(response => {
        if (!response) throw new Error(missing);
        return response.json();
      });
      groups.set(hash, task);
      if (groups.size > 3) groups.delete(groups.keys().next().value!);
    }
    try {
      return (await task)[path];
    } catch (error) {
      groups.delete(hash);
      throw error;
    }
  });
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function action(label: string, run: () => void) {
  const button = node("button", label);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

function field(label: string) {
  const input = node("input");
  input.setAttribute("aria-label", label);
  input.placeholder = label;
  input.autocomplete = "off";
  input.maxLength = 240;
  return input;
}

function question(target: HTMLElement, label: string, submit: string, query: (value: string) => Promise<string>) {
  const form = node("form");
  const input = field(label);
  const button = node("button", submit);
  const output = node("div");
  output.setAttribute("role", "status");
  form.append(input, button);
  form.onsubmit = async event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value || button.disabled) return;
    button.disabled = true;
    try {
      output.textContent = await query(value);
    } catch {
      output.textContent = missing;
    } finally {
      button.disabled = false;
    }
  };
  target.append(form, output);
}

function ask(target: HTMLElement, context: () => CompanionContext) {
  const turns: TutorTurn[] = [];
  question(target, "向小舟提问", "提问", async value => {
    const answer = await answerCompanionQuestion(value, context(), turns.slice(-6), undefined, true);
    turns.push({ role: "user", text: value }, { role: "assistant", text: answer.reply });
    return answer.reply;
  });
}

async function lookup(value: string) {
  const hits = await searchDictionary(value, browserDictionaryLoader, { limit: 12 });
  if (!hits.length) return "没有找到匹配的词，请检查拼写或换个词义。";
  const [first, ...more] = hits;
  const entry = await readDictEntry(first.id);
  const result = entry && companionEntry(entry, first.matchedForm || first.word);
  return [first.lemmaNote || first.word, first.phonetic, first.shortZh, result?.definition,
    ...(result?.examples ?? []).slice(0, 2).map(ex => [ex.en, ex.zh].filter(Boolean).join(" ")),
    ...more.map(hit => [hit.lemmaNote || hit.word, hit.shortZh].join(" · "))].filter(Boolean).join("\n");
}

async function course(target: HTMLElement, word: WordItem) {
  const entry = await readDictEntry(word.id);
  const lesson = buildAiLessonForWord(word, entry?.examples, entry?.collocations);
  const [translation, dialogue, compose] = lesson.stages;
  function render(stage: 0 | 1 | 2) {
    const feedback = node("div");
    feedback.setAttribute("role", "status");
    const forward = node("div");
    let passed = false;
    function grade(message: string, ok: boolean) {
      passed = ok;
      feedback.textContent = message;
      forward.replaceChildren();
      if (ok) {
        if (stage === 2) forward.append(node("strong", "三步练习完成"), action("再练一次", () => render(0)));
        else forward.append(action("下一步", () => render(stage === 0 ? 1 : 2)));
      }
    }
    target.replaceChildren(node("strong", ["1 / 3 · 英译中", "2 / 3 · 对话", "3 / 3 · 中译英"][stage]));
    if (stage === 0) {
      target.append(node("blockquote", translation.sentence));
      question(target, "输入中文译文", "核对译文", async value => {
        const result = await evaluateEnToZhStage(translation, word.word, value, { forceLocal: true });
        grade(result.explanation, result.passed);
        return "参考译文 · " + result.referenceZh;
      });
    } else if (stage === 1) {
      target.append(node("blockquote", dialogue.speaker + " · " + dialogue.speakerLine), node("p", dialogue.intentZh));
      for (const option of dialogue.options) {
        target.append(action(option.text, () => grade(option.feedback, option.correct)));
      }
    } else {
      target.append(node("blockquote", compose.zhPrompt));
      const slots = parseSentenceSlots(compose.targetEn);
      const fields = slots.map((slot, i) => {
        const input = field("第 " + (i + 1) + " 个词");
        input.size = Math.max(6, slot.letterCount);
        input.lang = "en";
        input.spellcheck = false;
        const group = node("span", slot.prefix);
        group.append(input, slot.suffix);
        target.append(group);
        return input;
      });
      target.append(action("核对拼写", () => {
        const correct = fields.map((input, i) => {
          const ok = isSlotCorrect(input.value, slots[i].word);
          input.setAttribute("aria-invalid", String(!ok));
          return ok;
        });
        const ok = correct.every(Boolean);
        grade(ok ? "拼写正确 · " + compose.targetEn : "再试试标出的词。", ok);
      }), action("查看参考句", () => grade(compose.targetEn, false)));
    }
    target.append(feedback, forward);
    ask(target, () => courseCompanionContext(lesson, word.partOfSpeech, {
      stage, reviewIndex: 0, translationGraded: passed, dialoguePassed: passed,
      slotsPassed: passed, freeMode: false, freeGraded: false,
    }));
  }
  render(0);
}

export function attachTools(root: HTMLElement, snapshot: WordItem & { pick: number | null }, index: Pack) {
  installReader(index);
  // Older snapshots contain only the card and the original choice indices.
  const word = { ...snapshot, meaning: snapshot.meaning || snapshot.choices[snapshot.answerIndex], unit: snapshot.unit || "离线" };
  const bar = node("div");
  bar.className = "tool-picker";
  function tool(title: string, show: (panel: HTMLElement) => void | Promise<void>) {
    const button = action(title, () => {
      const panel = node("div");
      root.replaceChildren(bar, panel);
      for (const other of bar.querySelectorAll("button")) other.setAttribute("aria-pressed", String(button === other));
      void Promise.resolve(show(panel)).catch(() => { panel.textContent = missing; });
    });
    button.setAttribute("aria-pressed", "false");
    bar.append(button);
  }
  tool("查词", panel => question(panel, "输入英文或中文", "查询", lookup));
  tool("小舟问答", panel => ask(panel, () => ({
    word: word.word, wordId: word.id, context: word.context, contextZh: word.contextZh,
    pos: word.partOfSpeech, phonetic: word.phonetic, meaning: word.meaning, resolved: word.pick !== null,
  })));
  tool("深潜研习", panel => course(panel, word));
  tool("巩固例句", async panel => {
    const entry = await readDictEntry(word.id);
    const second = buildConsolidationWord(word, 2, entry?.examples);
    const third = buildConsolidationWord(word, 3, entry?.examples, [second.word.context]);
    const fresh = [second, third].filter(item => item.isFreshSentence).map(item => item.word);
    if (!fresh.length) panel.append(node("small", "暂无同义新句，复习原句。"));
    for (const example of fresh.length ? fresh : [word]) {
      panel.append(node("blockquote", example.context));
      if (example.contextZh) panel.append(node("p", example.contextZh));
    }
  });
  root.append(node("small", "小舟与深潜使用本机资料。拓展练习不计入待传答案。"), bar);
}
