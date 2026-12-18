"""Build the global MIT ECDICT + Tatoeba CC0 dictionary shards and staged official wordbooks."""
from __future__ import annotations

import bz2
import collections
import csv
import json
import re
import shutil
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ECDICT_CSV = ROOT / "data/m3-dict/sources/ecdict.csv"
ECDICT_LICENSE = ROOT / "data/m3-dict/sources/ECDICT-LICENSE"
TATOEBA_BZ2 = ROOT / "data/m2-018/sources/eng_sentences_CC0.tsv.bz2"
TATOEBA_ENG_ALL_BZ2 = ROOT / "data/m3-dict/sources/eng_sentences.tsv.bz2"
TATOEBA_CMN_BZ2 = ROOT / "data/m3-dict/sources/cmn_sentences.tsv.bz2"
TATOEBA_LINKS_BZ2 = ROOT / "data/m3-dict/sources/eng-cmn_links.tsv.bz2"
DICT_DIR = ROOT / "public/dict"
CATALOG_DIR = ROOT / "public/catalog"

TAG_BITS = {
    "zk": 1,
    "gk": 2,
    "cet4": 4,
    "cet6": 8,
    "ky": 16,
    "ielts": 32,
    "toefl": 64,
    "gre": 128,
}
OXFORD_BIT = 256

EXCHANGE_LABELS = {
    "p": "过去式",
    "d": "过去分词",
    "i": "现在分词",
    "3": "第三人称单数",
    "r": "比较级",
    "t": "最高级",
    "s": "复数",
    "0": "原型",
    "1": "词形",
}

STAGES = [
    ("zk", "official-zk", "中考核心词", "中学筑基 · 初中阶段高频必备", "中学筑基", "mint", "中"),
    ("gk", "official-gk", "高考核心词", "中学筑基 · 高中阶段考纲词汇", "中学筑基", "sand", "高"),
    ("cet4", "official-cet4", "大学英语四级", "大学考级 · CET-4 考纲核心", "大学考级", "lavender", "4"),
    ("cet6", "official-cet6", "大学英语六级", "大学考级 · CET-6 进阶词汇", "大学考级", "coral", "6"),
    ("ky", "official-ky", "考研英语核心", "考研深造 · 硕士入学考纲词汇", "考研深造", "blue", "研"),
    ("ielts", "official-ielts", "雅思核心词汇", "出国留学 · IELTS 高频学术生活", "出国留学", "mint", "雅思"),
    ("toefl", "official-toefl", "托福核心词汇", "出国留学 · TOEFL 学术学科核心", "出国留学", "sand", "托福"),
    ("gre", "official-gre", "GRE 进阶词汇", "出国留学 · GRE 高阶思辨词汇", "出国留学", "lavender", "GRE"),
]

PROFANE_RE = re.compile(
    r"\b(nazi|hitler|rape|sex|porn|abortion|god|allah|jesus|baptiz|jew|muslim|christian|talmud|"
    r"gestapo|algerian|trump|biden|putin|trans|uteral|suicide|fascist|antifa|aids|sti|opioid|"
    r"apartheid|swastika|shitposting|blackmail|bellend|cockfighting|poo|thug|asshole|shit|fuck|"
    r"damn|demon|hell|terrorist|zionism|mosaddegh|castrat|genital|penis|vagina|boob|queer|gay|"
    r"ephebophile|pedo|childfucking|murder|kill|heroin|cocaine)\b|“|”",
    re.I,
)
WORD_PATTERN = re.compile(r"^[a-zA-Z][a-zA-Z' -]{0,48}$")
CLEAN_SENTENCE_RE = re.compile(r"^[A-Z][A-Za-z0-9 ,'.:;-]{14,125}[.?!]$")


def fnv1a32(text: str) -> int:
    h = 0x811C9DC5
    for ch in text:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def make_slug(word: str, seen_ids: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", word.lower()).strip("-")
    if not base:
        base = f"u{fnv1a32(word):08x}"
    candidate = f"dict-{base}"
    if candidate not in seen_ids and re.fullmatch(r"dict-[a-z0-9][a-z0-9_-]{0,79}", candidate):
        seen_ids.add(candidate)
        return candidate
    suffix = f"{fnv1a32(word.lower()):08x}"
    candidate = f"dict-{base[:70]}-{suffix}"
    seen_ids.add(candidate)
    return candidate


def compact_zh(raw: str) -> str:
    text = unicodedata.normalize("NFC", raw).replace("\\n", "\n")
    parts = [line.strip() for line in text.splitlines() if line.strip()]
    joined = "；".join(parts)
    if len(joined) <= 95:
        return joined
    cut = joined[:94]
    for sep in ("；", "，", ";", ","):
        idx = cut.rfind(sep)
        if idx >= 18:
            return cut[:idx]
    return cut


def clean_zh_full(raw: str) -> str:
    text = unicodedata.normalize("NFC", raw).replace("\\n", "\n")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return "\n".join(lines)[:400]


def clean_en_def(raw: str) -> str:
    text = unicodedata.normalize("NFC", raw).replace("\\n", "\n")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return "\n".join(lines)[:280]


def extract_zh_glosses(raw_zh: str) -> list[str]:
    text = raw_zh.replace("\\n", "\n")
    glosses: list[str] = []
    for line in text.splitlines():
        line = re.sub(r"^[a-zA-Z.&/\s]+\.\s*", "", line).strip()
        line = re.sub(r"\[[^\]]*\]|\([^)]*\)|（[^）]*）|<[^>]*>", "", line)
        for piece in re.split(r"[;；,，/、]", line):
            g = piece.strip(" .。:：'\"‘’“”")
            if re.fullmatch(r"[\u4e00-\u9fff]{1,12}", g) and g not in glosses:
                glosses.append(g)
    return glosses[:5]


def parse_pos(pos_field: str, zh_raw: str) -> str:
    if pos_field:
        first = pos_field.split("/")[0].split(":")[0].strip().lower()
        mapping = {"n": "noun", "v": "verb", "j": "adjective", "a": "adjective", "r": "adverb", "p": "preposition", "c": "conjunction"}
        if first in mapping:
            return mapping[first]
    m = re.search(r"\b(n|vt|vi|v|adj|adv|prep|conj|pron|num|art)\.", zh_raw)
    if m:
        code = m.group(1)
        return {
            "n": "noun", "vt": "verb", "vi": "verb", "v": "verb",
            "adj": "adjective", "adv": "adverb", "prep": "preposition",
            "conj": "conjunction", "pron": "pronoun", "num": "numeral", "art": "article",
        }.get(code, "")
    return ""


def parse_exchange(exchange: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    if not exchange:
        return out
    for item in exchange.split("/"):
        if ":" not in item:
            continue
        k, v = item.split(":", 1)
        k = k.strip()
        v = v.strip()
        if k in EXCHANGE_LABELS and v and WORD_PATTERN.fullmatch(v):
            out.append((k, v))
    return out


def non_gb2312_count(text: str) -> int:
    cnt = 0
    for ch in text:
        if "\u4e00" <= ch <= "\u9fff":
            try:
                ch.encode("gb2312")
            except UnicodeEncodeError:
                cnt += 1
    return cnt


def load_tatoeba_zh_map() -> dict[int, str]:
    if not (TATOEBA_CMN_BZ2.exists() and TATOEBA_LINKS_BZ2.exists()):
        return {}
    cmn_raw: dict[int, str] = {}
    with bz2.open(TATOEBA_CMN_BZ2, "rt", encoding="utf-8") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 3 or parts[1] != "cmn":
                continue
            txt = unicodedata.normalize("NFC", parts[2].strip())
            if 2 <= len(txt) <= 95 and re.search(r"[\u4e00-\u9fff]", txt) and not PROFANE_RE.search(txt):
                cmn_raw[int(parts[0])] = txt

    eng_candidates: dict[int, list[str]] = collections.defaultdict(list)
    with bz2.open(TATOEBA_LINKS_BZ2, "rt", encoding="utf-8") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 2:
                continue
            eng_id, cmn_id = int(parts[0]), int(parts[1])
            if cmn_id in cmn_raw:
                eng_candidates[eng_id].append(cmn_raw[cmn_id])

    return {
        eng_id: min(
            cands,
            key=lambda t: (non_gb2312_count(t), 1 if ("「" in t or "」" in t) else 0, abs(len(t) - 18), len(t)),
        )
        for eng_id, cands in eng_candidates.items()
    }


def main() -> None:
    assert ECDICT_CSV.exists(), f"Missing {ECDICT_CSV}"
    assert TATOEBA_BZ2.exists(), f"Missing {TATOEBA_BZ2}"

    # Pass 1: Load and rank core ECDICT entries
    entries: dict[str, dict] = {}
    seen_ids: set[str] = set()
    with ECDICT_CSV.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            word = unicodedata.normalize("NFC", (row["word"] or "").strip())
            if not WORD_PATTERN.fullmatch(word):
                continue
            zh_raw = (row["translation"] or "").strip()
            if not zh_raw or not re.search(r"[\u4e00-\u9fff]", zh_raw):
                continue
            tags = [t for t in (row["tag"] or "").split() if t in TAG_BITS]
            oxford = row["oxford"] == "1"
            collins = int(row["collins"]) if (row["collins"] or "").isdigit() else 0
            bnc = int(row["bnc"]) if (row["bnc"] or "").isdigit() else 0
            frq = int(row["frq"]) if (row["frq"] or "").isdigit() else 0

            # Include all exam words, Oxford 3000, Collins 1+, or top-35k BNC/FRQ words with phonetics or clean defs
            if not (tags or oxford or collins >= 1 or (0 < bnc <= 35000) or (0 < frq <= 35000)):
                continue

            lower = word.lower()
            rank_freq = min([x for x in (bnc, frq) if x > 0] or [99999])
            score = len(tags) * 500 + collins * 200 + (300 if oxford else 0) + (50000 - min(rank_freq, 50000)) // 100
            if word == lower:
                score += 50  # Prefer lowercase base spelling over capitalized proper noun variants unless unique

            prev = entries.get(lower)
            if prev and prev["_score"] >= score:
                # Merge tags from alternate capitalization if helpful
                for t in tags:
                    if t not in prev["tags"]:
                        prev["tags"].append(t)
                continue

            phonetic = unicodedata.normalize("NFC", (row["phonetic"] or "").strip())
            if phonetic and not phonetic.startswith("/"):
                phonetic = f"/{phonetic}/"

            exch = parse_exchange(row["exchange"] or "")
            forms_map: dict[str, str] = {}
            for k, v in exch:
                if k in ("0", "1"):
                    continue
                forms_map.setdefault(k, v)

            tag_mask = (OXFORD_BIT if oxford else 0)
            for t in tags:
                tag_mask |= TAG_BITS[t]

            entries[lower] = {
                "word": lower if (word != lower and tags and not any(c.isdigit() for c in word)) else word,
                "lower": lower,
                "phonetic": phonetic,
                "pos": parse_pos(row["pos"] or "", zh_raw),
                "shortZh": compact_zh(zh_raw),
                "zh": clean_zh_full(zh_raw),
                "en": clean_en_def(row["definition"] or ""),
                "tags": tags,
                "tagMask": tag_mask,
                "collins": collins,
                "oxford": oxford,
                "rank": rank_freq,
                "exchange": exch,
                "forms": forms_map,
                "_score": score,
            }

    # Assign deterministic unique IDs sorted by score descending then word
    ordered_keys = sorted(entries.keys())
    for k in ordered_keys:
        entries[k]["id"] = make_slug(entries[k]["word"], seen_ids)

    print(f"Core dictionary entries loaded: {len(entries)}")

    # Pass 2: Match Tatoeba English sentences + Mandarin translations to dictionary words
    eng_to_zh = load_tatoeba_zh_map()
    print(f"Loaded Tatoeba Mandarin translation links: {len(eng_to_zh)}")

    entry_words_set = set(entries.keys())
    bilingual_by_word: dict[str, list[tuple[int, str]]] = collections.defaultdict(list)
    fallback_by_word: dict[str, list[tuple[int, str]]] = collections.defaultdict(list)

    if TATOEBA_ENG_ALL_BZ2.exists() and eng_to_zh:
        with bz2.open(TATOEBA_ENG_ALL_BZ2, "rt", encoding="utf-8") as fh:
            for line in fh:
                parts = line.rstrip("\n").split("\t")
                if len(parts) < 3:
                    continue
                sid = int(parts[0])
                if sid not in eng_to_zh or parts[1] != "eng":
                    continue
                text = parts[2]
                if not CLEAN_SENTENCE_RE.fullmatch(text) or PROFANE_RE.search(text):
                    continue
                tokens = set(re.findall(r"[a-zA-Z]+", text.lower())) & entry_words_set
                for tok in tokens:
                    cur = bilingual_by_word[tok]
                    if len(cur) >= 3:
                        continue
                    # Verify single exact boundary match matching lib/recall.ts
                    if len(re.findall(r"(^|[^a-zA-Z])" + re.escape(tok) + r"(?=[^a-zA-Z]|$)", text, flags=re.I)) == 1:
                        cur.append((sid, text))

    with bz2.open(TATOEBA_BZ2, "rt", encoding="utf-8") as fh:
        for line in fh:
            sid_s, lg, text, _ = line.rstrip("\n").split("\t")
            if lg != "eng" or not CLEAN_SENTENCE_RE.fullmatch(text) or PROFANE_RE.search(text):
                continue
            sid = int(sid_s)
            has_zh = sid in eng_to_zh
            tokens = set(re.findall(r"[a-zA-Z]+", text.lower())) & entry_words_set
            for tok in tokens:
                if has_zh:
                    cur_bi = bilingual_by_word[tok]
                    if len(cur_bi) < 3 and all(existing_sid != sid for existing_sid, _ in cur_bi):
                        if len(re.findall(r"(^|[^a-zA-Z])" + re.escape(tok) + r"(?=[^a-zA-Z]|$)", text, flags=re.I)) == 1:
                            cur_bi.append((sid, text))
                else:
                    if len(bilingual_by_word[tok]) >= 2:
                        continue
                    cur_fb = fallback_by_word[tok]
                    if len(cur_fb) >= 2:
                        continue
                    if len(re.findall(r"(^|[^a-zA-Z])" + re.escape(tok) + r"(?=[^a-zA-Z]|$)", text, flags=re.I)) == 1:
                        cur_fb.append((sid, text))

    # Prefer bilingual sentences with Chinese translation and moderate length (~54 chars)
    attached_examples = 0
    translated_count = 0
    for k, item in entries.items():
        combined = bilingual_by_word.get(k, []) + fallback_by_word.get(k, [])[:2]
        opts = sorted(combined, key=lambda x: (0 if x[0] in eng_to_zh else 1, abs(len(x[1]) - 54)))[:2]
        ex_list = []
        for sid, txt in opts:
            ex_obj: dict[str, object] = {"en": txt, "id": sid}
            if sid in eng_to_zh:
                ex_obj["zh"] = eng_to_zh[sid]
            ex_list.append(ex_obj)
        item["examples"] = ex_list
        if ex_list:
            attached_examples += 1
        if any("zh" in ex for ex in ex_list):
            translated_count += 1
    print(f"Words enriched with Tatoeba examples: {attached_examples} (bilingual with zh: {translated_count})")

    # Clean output directories
    for d in (DICT_DIR, CATALOG_DIR):
        if d.exists():
            shutil.rmtree(d)
    (DICT_DIR / "en").mkdir(parents=True, exist_ok=True)
    (DICT_DIR / "zh").mkdir(parents=True, exist_ok=True)
    (DICT_DIR / "entries").mkdir(parents=True, exist_ok=True)
    (CATALOG_DIR / "books").mkdir(parents=True, exist_ok=True)

    # Pass 3: Write 256 entry shards
    entry_shards: dict[str, dict[str, dict]] = collections.defaultdict(dict)
    for k, item in entries.items():
        shard = f"{fnv1a32(item['id']) & 0xff:02x}"
        compact_forms = [[EXCHANGE_LABELS[fk], fv] for fk, fv in item["forms"].items()]
        entry_shards[shard][item["id"]] = {
            "id": item["id"],
            "word": item["word"],
            "phonetic": item["phonetic"],
            "pos": item["pos"],
            "zh": item["zh"],
            "shortZh": item["shortZh"],
            "en": item["en"],
            "tags": item["tags"],
            "collins": item["collins"],
            "oxford": item["oxford"],
            "rank": item["rank"],
            "forms": compact_forms,
            "examples": item["examples"],
        }
    for shard, payload in entry_shards.items():
        (DICT_DIR / "entries" / f"{shard}.json").write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    # Pass 4: Write 26 English prefix/form shards
    en_words: dict[str, list] = collections.defaultdict(list)
    en_forms: dict[str, dict[tuple[str, str], tuple[str, str, str]]] = collections.defaultdict(dict)
    total_forms = 0
    for k, item in entries.items():
        first = k[0]
        if "a" <= first <= "z":
            en_words[first].append([item["word"], item["id"], item["phonetic"], item["shortZh"], item["tagMask"], item["rank"]])
        for fk, fv in item["exchange"]:
            fv_l = fv.lower()
            if fv_l == k or not ("a" <= fv_l[0] <= "z"):
                continue
            if fk == "0":
                # Reverse lemma pointer from inflected entry to base word if present
                base = entries.get(fv_l)
                if base and first in en_words:
                    one = dict(item["exchange"]).get("1", "")
                    lbl = " / ".join(EXCHANGE_LABELS[c] for c in one if c in EXCHANGE_LABELS and c not in ("0", "1")) or "词形变化"
                    en_forms[first][(k, base["id"])] = (item["word"], base["word"], base["id"], lbl)
            else:
                target_bucket = fv_l[0]
                prev = en_forms[target_bucket].get((fv_l, item["id"]))
                new_lbl = EXCHANGE_LABELS[fk]
                if prev and new_lbl not in prev[3]:
                    new_lbl = f"{prev[3]} / {new_lbl}"
                elif prev:
                    new_lbl = prev[3]
                en_forms[target_bucket][(fv_l, item["id"])] = (fv_l, item["word"], item["id"], new_lbl)

    for letter in "abcdefghijklmnopqrstuvwxyz":
        w_list = sorted(en_words[letter], key=lambda x: (-bin(x[4]).count("1"), x[5], x[0]))
        f_list = [list(val) for val in sorted(en_forms[letter].values(), key=lambda x: (x[0], x[1]))]
        total_forms += len(f_list)
        (DICT_DIR / "en" / f"{letter}.json").write_text(
            json.dumps({"w": w_list, "x": f_list}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    # Pass 5: Write 64 Chinese reverse-lookup buckets
    zh_buckets: dict[int, list] = collections.defaultdict(list)
    seen_zh_pairs: set[tuple[str, str]] = set()
    for k, item in entries.items():
        for gloss in extract_zh_glosses(item["zh"]):
            pair = (gloss, item["id"])
            if pair in seen_zh_pairs:
                continue
            seen_zh_pairs.add(pair)
            bucket = ord(gloss[0]) % 64
            zh_buckets[bucket].append([gloss, item["word"], item["id"], item["phonetic"], item["shortZh"], item["tagMask"], item["rank"]])
    for bucket in range(64):
        rows = sorted(zh_buckets[bucket], key=lambda x: (len(x[0]), -bin(x[5]).count("1"), x[6], x[1]))
        (DICT_DIR / "zh" / f"{bucket:02d}.json").write_text(
            json.dumps(rows, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    # Pass 6: Build 8 staged official wordbooks
    manifest_books = []
    for tag, book_id, name, subtitle, stage_label, tint, mark in STAGES:
        matched = [item for item in entries.values() if tag in item["tags"] and item["shortZh"]]
        # Sort stably by frequency rank then alphabetical so exam core words come first and List order is predictable
        matched.sort(key=lambda item: (0 if item["oxford"] else 1, -item["collins"], item["rank"], item["word"]))
        records = []
        example_cnt = 0
        for idx, item in enumerate(matched):
            unit_idx = idx // 50
            ex = item["examples"][0] if item["examples"] else None
            if ex:
                example_cnt += 1
            records.append([
                item["id"],
                item["word"],
                item["phonetic"],
                item["pos"] or "vocabulary",
                item["shortZh"],
                ex["en"] if ex else "",
                ex["id"] if ex else 0,
                unit_idx,
                item["en"].splitlines()[0][:140] if item["en"] else "",
                ex.get("zh", "") if ex else "",
            ])
        unit_count = (len(records) + 49) // 50
        (CATALOG_DIR / "books" / f"{book_id}.json").write_text(
            json.dumps({"id": book_id, "name": name, "words": records}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        manifest_books.append({
            "id": book_id,
            "tag": tag,
            "name": name,
            "subtitle": subtitle,
            "category": stage_label,
            "tint": tint,
            "mark": mark,
            "wordCount": len(records),
            "unitCount": unit_count,
            "exampleCount": example_cnt,
        })
        print(f"Book {book_id} ({name}): {len(records)} words, {unit_count} lists, {example_cnt} CC0 examples")

    (CATALOG_DIR / "manifest.json").write_text(
        json.dumps({"books": manifest_books}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # Pass 7: Build 10-band adaptive vocabulary size test pool (~35 words per band)
    # Use clean frequency bands from 1..30000 where meaning is unambiguous & has distractors
    band_ranges = [
        (1, 500), (501, 1200), (1201, 2200), (2201, 3500), (3501, 5200),
        (5201, 7500), (7501, 10500), (10501, 14500), (14501, 20000), (20001, 30000),
    ]
    bands_out = []
    # Keep distractors cleanly scoped by POS
    by_pos: dict[str, list[dict]] = collections.defaultdict(list)
    for item in entries.values():
        if item["pos"] in ("noun", "verb", "adjective") and 2 <= len(item["shortZh"]) <= 24:
            by_pos[item["pos"]].append(item)
    for band_idx, (lo, hi) in enumerate(band_ranges):
        cands = [
            item for item in entries.values()
            if lo <= item["rank"] <= hi
            and item["pos"] in ("noun", "verb", "adjective")
            and 2 <= len(item["shortZh"]) <= 24
            and re.fullmatch(r"[a-z]{3,14}", item["word"])
            and item["phonetic"]
        ]
        # Deterministic spacing across rank
        cands.sort(key=lambda x: (x["rank"], x["word"]))
        step = max(1, len(cands) // 36)
        picked = cands[::step][:34]
        pool_items = []
        d_pool = by_pos[picked[0]["pos"]] if picked else []
        for idx, item in enumerate(picked):
            same_pos = [x for x in by_pos[item["pos"]] if x["id"] != item["id"] and x["shortZh"] != item["shortZh"]]
            base_pos = fnv1a32(item["id"]) % max(1, len(same_pos) - 20)
            distractors: list[str] = []
            for j in range(1, 200):
                cand = same_pos[(base_pos + j * 131) % len(same_pos)]["shortZh"]
                if cand != item["shortZh"] and cand not in distractors:
                    distractors.append(cand)
                if len(distractors) == 3:
                    break
            if len(distractors) < 3:
                continue
            pool_items.append({
                "id": item["id"],
                "word": item["word"],
                "phonetic": item["phonetic"],
                "pos": item["pos"],
                "meaning": item["shortZh"],
                "distractors": distractors,
            })
        bands_out.append({"band": band_idx, "minRank": lo, "maxRank": hi, "words": pool_items})

    (DICT_DIR / "vocab-test-pool.json").write_text(
        json.dumps({"bands": bands_out}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    meta = {
        "entries": len(entries),
        "forms": total_forms,
        "zhGlossPairs": len(seen_zh_pairs),
        "examples": attached_examples,
        "translatedExamples": translated_count,
        "books": len(manifest_books),
        "sources": {
            "dictionary": "ECDICT (MIT License)",
            "examples": "Tatoeba English (CC0 & CC BY 2.0 FR)" if TATOEBA_ENG_ALL_BZ2.exists() else "Tatoeba English CC0",
            "exampleTranslations": "Tatoeba Mandarin (CC BY 2.0 FR)",
        },
    }
    (DICT_DIR / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Size audit
    dict_bytes = sum(f.stat().st_size for f in DICT_DIR.rglob("*") if f.is_file())
    cat_bytes = sum(f.stat().st_size for f in CATALOG_DIR.rglob("*") if f.is_file())
    print(f"Total static artifacts: public/dict={dict_bytes/1024/1024:.2f} MiB, public/catalog={cat_bytes/1024/1024:.2f} MiB")
    print("Vocab test pool sizes per band:", [len(b["words"]) for b in bands_out])


if __name__ == "__main__":
    main()