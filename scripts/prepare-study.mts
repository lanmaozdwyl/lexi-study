// Only public corpus data belongs in this tree. Never read application state,
// private configuration or locally imported books when compiling the packets.
import { deepStrictEqual, equal } from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { source } from "../lib/material-source.ts";
import type { Material } from "../lib/material-index.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import {
  buildOfficialBookWords, prepareOfficialBook, type OfficialBookPayload, type DictEntry,
} from "../lib/question-builder.ts";

const root = resolve(process.argv[2] || "public");
const output = join(root, "study-v1");
function save(path: string, value: unknown) {
  writeFileSync(join(output, path), JSON.stringify(value));
}
mkdirSync(join(output, "catalog/books"), { recursive: true });
mkdirSync(join(output, "notes"), { recursive: true });
let questions = 0;
for (const name of readdirSync(join(root, "catalog/books")).filter(file => file.endsWith(".json"))) {
  const book: OfficialBookPayload = JSON.parse(readFileSync(join(root, "catalog/books", name), "utf8"));
  const ready = prepareOfficialBook(book);
  deepStrictEqual(buildOfficialBookWords(JSON.parse(JSON.stringify(ready))), buildOfficialBookWords(book));
  save("catalog/books/" + name, ready);
  questions += book.words.length;
}

// Use the same 256 buckets as the dictionary. Translations are keyed by
// sentence, so include a shared sentence in every shard that references it.
const packets = new Map<string, Material>();
const translated = new Map(source.translations.map(row => [row.id, row]));
let entries = 0;
for (const name of readdirSync(join(root, "dict/entries")).filter(file => file.endsWith(".json"))) {
  const shard = name.replace(/\.json$/, "");
  const items: Record<string, DictEntry> = JSON.parse(readFileSync(join(root, "dict/entries", name), "utf8"));
  const examples = new Set<number>();
  for (const [id, item] of Object.entries(items)) {
    equal(entryShardOf(id), shard);
    for (const ex of item.examples) if (ex.id) examples.add(ex.id);
    entries++;
  }
  const replacements = source.replacements.filter(row => entryShardOf(row.id) === shard);
  for (const row of replacements) if (row.example.id) examples.add(row.example.id);
  packets.set(shard, {
    senses: [], originals: [], corrected: [], contrasts: [], prompts: [], readings: {}, variants: [],
    translations: [...examples].flatMap(id => translated.get(id) ?? []), replacements,
  });
}
equal(packets.size, 256);
const packet = (id: string) => packets.get(entryShardOf(id))!;
for (const row of source.senses) packet("dict-" + row.word.toLowerCase()).senses.push(row);
for (const row of source.originals) packet(row.id).originals.push(row);
for (const row of source.corrected) packet(row.id).corrected.push(row);
for (const row of source.contrasts) packet(row.id).contrasts.push(row);
for (const row of source.prompts) packet(row.wordId).prompts.push(row);
for (const row of source.variants) packet(row.id).variants.push(row);
for (const [id, pair] of Object.entries(source.readings)) packet(id).readings[id] = pair;
for (const [shard, data] of packets) save("notes/" + shard + ".json", { shard, ...data });
save("readings.json", { readings: source.readings, variants: source.variants });
console.log("PASS", questions, "identical book cards,", entries, "dictionary entries,", packets.size, "note shards");

// The guest site has no account-based offline preparation. Keep the large
// opt-in packs out of that deployment and out of all normal page loads.
if (!process.argv.includes("--guest")) {
  const { build } = await import("esbuild");
  const { createHash } = await import("node:crypto");
  const { materialGroups, packFiles } = await import("../lib/offline-material.ts");
  const { outputFiles } = await build({
    entryPoints: ["scripts/offline-tools.ts"], format: "esm", target: "es2022", platform: "browser",
    minify: true, bundle: true, write: false, define: {
      "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW": '"0"',
    },
  });
  if (outputFiles[0].text.includes("process.env.")) throw Error("离线模块含未替换的环境变量。");
  mkdirSync(join(output, "pack"), { recursive: true });
  function asset(value: Uint8Array | string, ext: string) {
    const hash = createHash("sha256").update(value).digest("hex");
    writeFileSync(join(output, "pack", hash + ext), value);
    return hash;
  }
  const files: Record<string, string> = {};
  for (const group of materialGroups()) {
    const data = Object.fromEntries(group.map(path => [path, JSON.parse(readFileSync(join(root, path), "utf8"))]));
    const hash = asset(JSON.stringify(data), ".json");
    for (const path of group) files[path] = hash;
  }
  const index = { version: 1 as const, module: asset(outputFiles[0].contents, ".js"), files };
  console.log("PASS", Object.keys(files).length, "public resources in", packFiles(index).length, "verified offline assets");
  save("pack/index.json", index);
}
