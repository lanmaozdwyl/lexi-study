import type { CompanionContext } from "./companion-personas.ts";
import { posLabel } from "./learner-gloss.ts";
import { readDictEntry } from "./official-books-client.ts";
import { maskWordInSentence } from "./study-modes.ts";

export type TutorTurn = { role: "user" | "assistant"; text: string };

const hint = /提示|线索|给点思路|启发一下/;
const another = /再举|举一?个例|再给.{0,5}例|换.{0,4}例|别的例|其他例|再来.{0,4}例|再来一句/;
const followUp = /^(?:那|能不能|能|可以|请)?(为什么|为啥|怎么判断的|还有|再来一个|(?:说得?|讲得?)?再?(?:简单|简短|简洁|通俗)(?:一?点|些)?)(?:吗|呢|么|呀|啊|吧)?[?？。！!]*$/;
export const clarifyWord = "你想问哪个词？请打开一道练习，或把单词写进问题里。";

// The caller scopes the last three exchanges to a single word, sentence and
// exercise. Read only the nearest topic, never copy old questions into replies.
export function tutorIntent(question: string, context: CompanionContext, history: TutorTurn[], token: (q: string) => string | null) {
  const q = question.replace(/\s/g, "");
  if (hint.test(q)) return "hint";
  if ((/翻译|译成|译为|译文|怎么翻/.test(q) && /整句|整段|这一句|整个句|这句|原句|例句|句子/.test(q))
    || /(?:整句|这句|原句|例句|句子)(?:话)?[的是]?(?:中文意思|什么意思)/.test(q)) return "translate";
  const example = another.test(q);
  const next = followUp.exec(q)?.[1];
  if (!next && !example) return;
  if (example && (token(question) || /这个词|本题|当前词/.test(q))) return "another";
  const recent = history.slice(-6).reverse();
  const topic = recent.find(
    item => item.role === "user" && !followUp.test(item.text.replace(/\s/g, "")),
  );
  const previousWord = topic && token(topic.text);
  const reply = recent.find(item => item.role === "assistant")?.text;
  // A reverse lookup can name several words, and its Chinese query has no
  // English token. Do not silently switch back to the exercise on a follow-up.
  if (!context.word || (previousWord && previousWord !== context.word)
    || reply?.startsWith("查到与「") || reply === clarifyWord) return "clarify";
  if (example || !next) return "another";
  if (topic && hint.test(topic.text) && !context.resolved) return "next-hint";
  if (!topic && history.length && !reply?.startsWith(`${context.word} 例句精选`) && reply !== noMoreExamples) {
    return "clarify";
  }
  if (/为什么|为啥|怎么判断/.test(next)) return "why";
  return /还有|再来/.test(next) ? "another" : "simpler";
}

export function isConcealed(context: CompanionContext): boolean {
  const mode = context.exerciseMode;
  return Boolean(context.wordHidden || (!context.resolved && mode && mode !== "context" && mode !== "flash"));
}

// Nothing here echoes the answer, its dictionary URL, or an unmasked sentence.
export function concealedHint(context: CompanionContext): string {
  switch (context.courseStage) {
    case "translation": return "先找出谁做了什么，再补上时间和地点。试着用自己的话把整句连起来。";
    case "dialogue": return "先判断对方在提问、建议还是请求帮助，再找能接上这句话的回应。";
    case "compose": return "先确定主语和谓语，再看时间提示选时态。最后检查每个空格的词形。";
    case "free": return "想一个今天发生的小场景，用目标词写出谁做了什么。先写短句，再补一个细节。";
  }
  switch (context.exerciseMode) {
    case "listen":
      return "再听一遍，留意开头的音和重读的音节。先在脑中复述，再看选项。";
    case "cloze":
      return "先看空格前后的词，判断需要的词性，再把候选词放回句子里读一遍。";
    case "zh-to-en":
      return "先根据中文回想一个常见搭配，再比较选项里哪个词能放进这个搭配。";
    default: {
      const letters = context.word?.match(/[a-z]/gi)?.length;
      return (letters ? `这个词有 ${letters} 个英文字母。` : "") + "试着按发音分段拼写，再检查词尾。答完后可以看完整拆解。";
    }
  }
}

export async function sentenceClue(context: CompanionContext) {
  const { wordId, context: sentence } = context;
  if (!wordId || !sentence) return;
  const material = await import("./companion-supplements.ts").catch(() => null);
  return material?.companionClue(wordId, sentence.trim());
}

export async function visibleHint(context: CompanionContext, history: TutorTurn[]) {
  const word = context.word?.trim();
  if (!word) return "先打开一道练习，或告诉我你正在学哪个词。";
  const alreadySaid = new Set(history.slice(-6).filter(item => item.role === "assistant").map(item => item.text));
  const clue = await sentenceClue(context);
  if (clue && !alreadySaid.has(clue)) return clue;

  const pos = posLabel(context.pos ?? "");
  const part = pos && pos !== context.pos ? `试着把它当作${pos}来读。` : "";
  const gap = maskWordInSentence(context.context ?? "", word);
  if (gap.matched) {
    const [left, right] = gap.masked.split("______");
    const before = left.match(/[a-z'-]+/gi)?.slice(-3).join(" ");
    const after = right.match(/[a-z'-]+/gi)?.slice(0, 3).join(" ");
    const phrase = [before, "______", after].filter(Boolean).join(" ");
    if (before || after) {
      const prompt = `读一读「${phrase}」。${part}先猜空格处的意思，再对照选项。`;
      if (!alreadySaid.has(prompt)) return prompt;
    }
  }
  const strategy = `${part}想一个用过这个词的场景，试着排除放进去读不通的意思。`;
  return alreadySaid.has(strategy) ? "把你最拿不准的两个意思分别放回原句，比较哪一个读起来更自然。" : strategy;
}

// A different example in the dictionary is only usable if both sentences
// have the same reviewed reading. E.g. "lead to" must not become pencil lead.
async function reviewedExamples(wordId: string, sentence: string) {
  const senses = await import("./context-senses.ts").catch(() => null);
  const active = senses?.contextSense(wordId, sentence);
  if (!senses || !active) return [];
  const entry = await readDictEntry(wordId).catch(() => null);
  return entry?.examples.filter(example => {
    if (!example.zh?.trim() || example.en === sentence) return false;
    return senses.sameReading(active, senses.contextSense(wordId, example.en, example.id));
  }) ?? [];
}

// Only three replies fit in history. Advance past the most recent known
// example so a fourth request cannot restart a longer list.
function nextIndex(examples: { en: string }[], seen: string) {
  for (let i = examples.length - 1; i >= 0; i--) {
    if (seen.includes(examples[i].en.toLowerCase())) return i + 1;
  }
  return 0;
}

// Undefined permits the existing dictionary preview for a quick-prompt
// lookup. Null means every supplement has already been shown.
export async function extraExample(context: CompanionContext, history: TutorTurn[]) {
  const sentence = context.context?.trim();
  if (!context.wordId || !sentence) return;
  const seen = history.slice(-6).filter(item => item.role === "assistant")
    .map(item => item.text.toLowerCase()).join("\n");
  if (seen.includes(noMoreExamples)) return null;
  const material = await import("./companion-supplements.ts").catch(() => null);
  const examples = material?.companionSupplements(context.wordId, sentence)
    .filter(({ en }) => en.trim().toLowerCase() !== sentence.toLowerCase()) ?? [];
  // Earlier messages may already contain a clue or an explanation. These
  // must not turn a bundled example into a network-dependent lookup.
  const next = nextIndex(examples, seen);
  if (next < examples.length && (next > 0 || !seen.includes(`${context.word?.toLowerCase()} 例句精选`))) {
    return examples[next];
  }
  const reviewed = await reviewedExamples(context.wordId, sentence);
  const candidates = reviewed.filter(ex => !examples.some(other => other.en === ex.en));
  if (!examples.length && !candidates.length) return;
  return candidates[nextIndex(candidates, seen)] ?? null;
}

export const noMoreExamples = "暂时没有更多符合本句词义的例句。试试把原句的主语或时间换一换，自己造一句。";
