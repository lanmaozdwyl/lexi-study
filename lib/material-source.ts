// Node and the pack generator keep the canonical source. The browser resolves
// #study-material to material-client.ts, with no import edge to these tables.
import senses from "../content/context-senses.json" with { type: "json" };
import originals from "../content/original-examples.json" with { type: "json" };
import corrected from "../content/corrected-examples.json" with { type: "json" };
import contrasts from "../content/contrast-examples.json" with { type: "json" };
import translations from "../content/translated-examples.json" with { type: "json" };
import replacements from "../content/study-examples.json" with { type: "json" };
import prompts from "../content/companion-supplements.json" with { type: "json" };
import readings from "../content/reviewed-phonetics.json" with { type: "json" };
import { createMaterialIndex, type Material } from "./material-index.ts";

const variants = contrasts.filter(row => row.word === "LED" || row.word === "Reading");
export const source: Material = { senses, originals, corrected, contrasts, translations, replacements, prompts, readings, variants };
export const material = createMaterialIndex();
material.install(source);
export const bookRoot: string = "";
export const ensureEntryNotes: (shard: string) => Promise<void> = () => Promise.resolve();
export const ensureSearchNotes = () => Promise.resolve();
