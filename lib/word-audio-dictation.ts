import { matchesSpelling } from "./recall.ts";

function letters(text: string) {
  return text.normalize("NFKC").match(/[a-z]/gi) ?? [];
}

export function dictationHint(word: string) {
  const chars = letters(word);
  return chars.length === 1 ? "只有 1 个字母" : `首字母是 ${chars[0]}，共 ${chars.length} 个字母`;
}

export function checkDictation(input: string, word: string) {
  if (matchesSpelling(input, word)) return { correct: true, message: "拼写正确" };
  const difference = letters(input).length - letters(word).length;
  if (difference) return {
    correct: false,
    message: `${difference < 0 ? "少" : "多"}了 ${Math.abs(difference)} 个英文字母，再听一次试试。`,
  };
  return { correct: false, message: "字母数量对了，请再检查拼写、空格和标点。" };
}
