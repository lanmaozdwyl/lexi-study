import { createMaterialIndex, type Material, type ReadingIndex } from "./material-index.ts";
import { entryShardOf } from "./official-catalog.ts";
import { cachedLexiconPart, fetchLexiconJson } from "./public-lexicon.ts";

export const material = createMaterialIndex();
export const bookRoot = "/study-v1";
const unavailable = "学习资料加载失败，请检查网络后重试。";

function validReadings(data: ReadingIndex) {
  return Array.isArray(data.variants) && data.variants.every(row => row?.id && row.word && row.en) &&
    !!data.readings && typeof data.readings === "object" && !Array.isArray(data.readings) &&
    Object.values(data.readings).every(pair => Array.isArray(pair) && pair.every(value => typeof value === "string"));
}

// Resolve and cache only successful reads. The shared dictionary loader awaits
// the matching notes before publishing any entry, never a partially fixed row.
export const ensureEntryNotes = cachedLexiconPart(async (shard: string) => {
  if (!/^[a-f0-9]{2}$/.test(shard)) throw new Error("无效的语料分片。");
  const data = await fetchLexiconJson<Material & { shard: string }>(
    bookRoot + "/notes/" + shard + ".json",
    item => item.shard === shard && validReadings(item) && [
      item.senses, item.originals, item.corrected, item.contrasts, item.translations, item.replacements, item.prompts,
    ].every(Array.isArray), unavailable,
  );
  // Reject the entire response before mutating the shared maps. A retry of
  // a malformed response must not double any context senses or examples.
  const belongs = (id: string) => typeof id === "string" && entryShardOf(id) === shard;
  if (![...data.originals, ...data.corrected, ...data.contrasts, ...data.variants].every(row => belongs(row?.id) && row.en) ||
      !data.senses.every(row => typeof row?.word === "string" && belongs("dict-" + row.word.toLowerCase())) ||
      !data.replacements.every(row => belongs(row?.id) && row.example?.en) ||
      !data.translations.every(row => Number.isInteger(row?.id) && row.en && row.zh) ||
      !data.prompts.every(row => belongs(row?.wordId) && row.context && Array.isArray(row.examples)) ||
      !Object.keys(data.readings).every(belongs)) throw new Error(unavailable);
  material.install(data);
});
const search = cachedLexiconPart(async path => {
  material.installReadings(await fetchLexiconJson<ReadingIndex>(path, validReadings, unavailable));
});
export const ensureSearchNotes = () => search(bookRoot + "/readings.json");
