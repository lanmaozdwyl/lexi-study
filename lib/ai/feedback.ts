export const MAX_TRANSLATION_LENGTH = 1200;
export const errorTypes = ["meaning", "omission", "addition", "grammar", "word_choice", "fluency"] as const;
export type ErrorType = typeof errorTypes[number];
export const errorLabels: Record<ErrorType, string> = {
  meaning: "理解偏差", omission: "信息遗漏", addition: "额外信息", grammar: "语法问题", word_choice: "用词问题", fluency: "表达流畅度",
};
export type TranslationFeedback = {
  passed: boolean;
  errorTypes: ErrorType[];
  explanation: string;
  referenceTranslation: string;
  suggestions: string[];
};
export type AiPublicMode = "auto" | "coming-soon" | "hidden" | "enabled";
export type PracticeWord = { id: string; word: string; context: string };
export type PracticeCatalog = {
  account: { id: string; displayName: string };
  configured: boolean;
  publicMode?: AiPublicMode;
  serviceMessage: string;
  words: PracticeWord[];
};

// This same schema is sent to the provider, then independently checked below.
export const feedbackSchema = {
  type: "object", additionalProperties: false,
  required: ["passed", "errorTypes", "explanation", "referenceTranslation", "suggestions"],
  properties: {
    passed: { type: "boolean" },
    errorTypes: { type: "array", items: { type: "string", enum: errorTypes }, maxItems: 6 },
    explanation: { type: "string", minLength: 1, maxLength: 1600 },
    referenceTranslation: { type: "string", minLength: 1, maxLength: 1200 },
    suggestions: { type: "array", items: { type: "string", minLength: 1, maxLength: 400 }, maxItems: 5 },
  },
} as const;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function boundedText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}
export function validateFeedback(value: unknown): TranslationFeedback {
  const invalid = () => new Error("Invalid structured AI feedback");
  if (!record(value) || Object.keys(value).sort().join(",") !== "errorTypes,explanation,passed,referenceTranslation,suggestions") throw invalid();
  if (typeof value.passed !== "boolean" || !Array.isArray(value.errorTypes) || value.errorTypes.length > 6 ||
    !value.errorTypes.every((item) => errorTypes.includes(item)) || new Set(value.errorTypes).size !== value.errorTypes.length ||
    !boundedText(value.explanation, 1600) || !boundedText(value.referenceTranslation, 1200) ||
    !Array.isArray(value.suggestions) || value.suggestions.length > 5 || !value.suggestions.every((item) => boundedText(item, 400))) throw invalid();
  if ((!value.passed && value.errorTypes.length === 0) || (value.passed && value.errorTypes.some((item) => item === "meaning" || item === "omission" || item === "addition"))) throw invalid();
  return {
    passed: value.passed, errorTypes: value.errorTypes as ErrorType[],
    explanation: value.explanation.trim(), referenceTranslation: value.referenceTranslation.trim(),
    suggestions: value.suggestions.map((item: string) => item.trim()),
  };
}
