export type WordItem = {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  context: string;
  contextZh?: string;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  unit: string;
  hasExample?: boolean;
  tatoebaId?: number;
  enDef?: string;
  tags?: string[];
  forms?: [string, string][];
};

export type Wordbook = {
  id: string;
  name: string;
  subtitle: string;
  wordIds: string[];
  category: string;
  tint: string;
  mark: string;
  official?: boolean;
  stage?: string;
  wordCount?: number;
  unitCount?: number;
};

export const demoWords: WordItem[] = [];
export const demoWordbooks: Wordbook[] = [];

export function getBookWords(bookId?: string): WordItem[] {
  void bookId;
  return [];
}

export const formatCount = (value: number) => new Intl.NumberFormat("zh-CN").format(value);
