"""Build the global MIT ECDICT + Tatoeba CC0 dictionary shards and staged official wordbooks."""
from __future__ import annotations

import bz2
import collections
import csv
import json
import re
import shutil
import sys
import unicodedata
from graphlib import TopologicalSorter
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
TOKEN_ALPHA_RE = re.compile(r"[a-zA-Z]+")
CLAUSE_SPLIT_RE = re.compile(r"[,.;:!?()\"-]+")

IDEAL_EXAMPLE_LEN = 58
EXAMPLE_BILINGUAL_CAP = 8
EXAMPLE_FALLBACK_CAP = 4
MAX_EXAMPLES_PER_WORD = 4
MAX_FAMILY_MEMBERS = 6
MAX_COLLOCATIONS_PER_WORD = 6

FAMILY_PREFIXES = ("inter", "under", "over", "pre", "sub", "dis", "non", "un", "in", "im", "re")
FAMILY_SUFFIXES = (
    "ization", "isation", "ational", "fulness", "ability", "ibility", "ication", "icative", "icable",
    "less", "ness", "ment", "tion", "sion", "ation", "ition", "able", "ible", "ance", "ence", "ancy", "ency",
    "ally", "ical", "ious", "eous", "ator", "itor",
    "ity", "ize", "ise", "ful", "ous", "ive", "ary", "ory", "ist", "ism", "ant", "ent",
    "ic", "al", "ly", "er", "or", "ry",
)
HIGH_CONF_3CHAR_SUFFIXES = frozenset({
    "ion", "ive", "or", "tion", "ment", "ness", "ity", "able", "ible", "ful", "less", "ize", "ise",
})
CJK_FAMILY_STOP = frozenset(
    "的了地得和与及或在是有为一中大上下来出个对把被使让将成作当去到以从给向于等而之这那着过很太更最某样种些性化者"
    "东西南北前后左右多老小好坏新旧男女长短高低"
)

COLLOC_PREPS = frozenset({
    "to", "for", "with", "of", "in", "on", "at", "from", "into", "about", "by", "over", "up", "out",
})
COLLOC_ARTS = frozenset({"the", "a", "an"})
COLLOC_NOISE = frozenset({
    # Tatoeba persona / common proper name / place noise
    "tom", "mary", "john", "sami", "layla", "alice", "bob", "boston", "jack", "jane", "kate", "dan",
    "ken", "mike", "paul", "peter", "jim", "joe", "ann", "anna", "lisa", "sara", "sarah", "mark",
    "bill", "fred", "alex", "nick", "sam", "ben", "tim", "lucy", "amy", "emily", "david", "george",
    "frank", "steve", "chris", "laura", "linda", "susan", "helen", "maria", "carlos", "paris", "london",
    "tokyo", "japan", "china", "france",
    # Pronouns & determiners
    "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them",
    "my", "your", "his", "its", "our", "their", "mine", "yours", "hers", "ours", "theirs",
    "myself", "yourself", "himself", "herself", "itself", "ourselves", "themselves",
    "this", "that", "these", "those", "what", "which", "who", "whom", "whose", "where", "when", "why", "how",
    # Auxiliaries, conjunctions, filler adverbs, quantifiers, temporal particles
    "is", "am", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "having", "do", "does", "did", "doing", "done",
    "will", "would", "shall", "should", "can", "could", "may", "might", "must", "ought",
    "the", "and", "but", "or", "nor", "so", "yet", "because", "although", "though", "while", "since",
    "until", "unless", "if", "whether", "than", "as", "not", "no", "yes",
    "here", "there", "then", "now", "today", "yesterday", "tomorrow", "tonight", "soon", "later",
    "already", "still", "again", "too", "also", "even", "only", "just", "very", "really", "quite",
    "rather", "pretty", "almost", "nearly", "always", "never", "often", "sometimes", "usually",
    "ever", "seldom", "once", "twice", "before", "after", "during", "ago", "away", "back",
    "all", "any", "both", "each", "every", "either", "neither", "few", "many", "more", "most",
    "much", "other", "another", "several", "some", "such", "none", "enough", "own", "same", "else",
    "above", "across", "against", "along", "among", "around", "behind", "below", "beneath", "beside",
    "between", "beyond", "despite", "except", "inside", "near", "outside", "regarding", "throughout",
    "toward", "towards", "under", "underneath", "upon", "via", "within", "without",
    "nothing", "something", "anything", "everything", "someone", "anyone", "everyone", "nobody",
    "somebody", "anybody", "everybody", "one", "two", "three", "four", "five", "six", "seven",
    "eight", "nine", "ten", "lot", "lots", "bit", "thing", "things",
}) | COLLOC_PREPS | COLLOC_ARTS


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
    m = re.search(r"\b(n|vt|vi|v|a|adj|adv|prep|conj|pron|num|art|pl|interj|int|abbr|aux)\.", zh_raw)
    if m:
        code = m.group(1)
        return {
            "n": "noun", "vt": "verb", "vi": "verb", "v": "verb",
            "a": "adjective", "adj": "adjective", "adv": "adverb", "prep": "preposition",
            "pl": "noun", "interj": "interjection", "int": "interjection",
            "abbr": "abbreviation", "aux": "auxiliary verb",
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


def jaccard_similarity(a: frozenset[str], b: frozenset[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def is_single_exact_match(tok: str, text: str) -> bool:
    return len(re.findall(r"(^|[^a-zA-Z])" + re.escape(tok) + r"(?=[^a-zA-Z]|$)", text, flags=re.I)) == 1


def insert_diverse_candidate(
    pool: list[tuple[int, int, str, tuple[str, ...], frozenset[str]]],
    seen_sids: set[int],
    tok: str,
    sid: int,
    text: str,
    cap: int,
) -> None:
    """Insert a diverse example candidate while keeping pool capped and near ideal length."""
    if sid in seen_sids:
        return
    badness = abs(len(text) - IDEAL_EXAMPLE_LEN)
    worst_i = -1
    if len(pool) >= cap:
        worst_i = max(range(len(pool)), key=lambda i: (pool[i][0], pool[i][1]))
        if badness >= pool[worst_i][0]:
            return

    tokens = tuple(TOKEN_ALPHA_RE.findall(text.lower()))
    opening = tokens[:3]
    tok_set = frozenset(tokens)
    conflicts = [
        i for i, existing in enumerate(pool)
        if existing[3] == opening or jaccard_similarity(existing[4], tok_set) >= 0.55
    ]

    if not conflicts:
        if not is_single_exact_match(tok, text):
            return
        seen_sids.add(sid)
        entry_tuple = (badness, sid, text, opening, tok_set)
        if len(pool) < cap:
            pool.append(entry_tuple)
        else:
            pool[worst_i] = entry_tuple
    elif len(conflicts) == 1:
        ci = conflicts[0]
        if badness < pool[ci][0] and is_single_exact_match(tok, text):
            seen_sids.add(sid)
            pool[ci] = (badness, sid, text, opening, tok_set)


def select_diverse_examples(
    bilingual: list[tuple[int, int, str, tuple[str, ...], frozenset[str]]],
    fallback: list[tuple[int, int, str, tuple[str, ...], frozenset[str]]],
    eng_to_zh: dict[int, str],
    limit: int = MAX_EXAMPLES_PER_WORD,
) -> list[dict[str, object]]:
    """Select up to 4 diverse sentences (Mandarin-translated first, ~58 chars, deduplicated)."""
    combined = sorted(
        bilingual + fallback,
        key=lambda item: (0 if item[1] in eng_to_zh else 1, item[0], item[1]),
    )
    selected: list[tuple[int, str, tuple[str, ...], frozenset[str]]] = []
    for _, sid, txt, opening, tok_set in combined:
        if any(s[2] == opening or jaccard_similarity(s[3], tok_set) >= 0.55 for s in selected):
            continue
        selected.append((sid, txt, opening, tok_set))
        if len(selected) >= limit:
            break
    out: list[dict[str, object]] = []
    for sid, txt, _, _ in selected:
        ex_obj: dict[str, object] = {"en": txt, "id": sid}
        if sid in eng_to_zh:
            ex_obj["zh"] = eng_to_zh[sid]
        out.append(ex_obj)
    return out


def extract_pos_set(zh_raw: str, parsed_pos: str) -> set[str]:
    pos_set: set[str] = set()
    if parsed_pos == "verb":
        pos_set.add("v")
    elif parsed_pos == "noun":
        pos_set.add("n")
    elif parsed_pos == "adjective":
        pos_set.add("adj")
    for line in unicodedata.normalize("NFC", zh_raw).replace("\\n", "\n").splitlines():
        m = re.match(r"^(n|vt|vi|v|a|adj)\.", line.strip())
        if m:
            code = m.group(1)
            if code in ("vt", "vi", "v"):
                pos_set.add("v")
            elif code in ("a", "adj"):
                pos_set.add("adj")
            elif code == "n":
                pos_set.add("n")
    return pos_set


def scan_sentence_for_collocations(
    text: str,
    entries: dict[str, dict],
    bigram_counts: collections.Counter[tuple[str, str]],
    prep_counts: collections.Counter[tuple[str, str]],
    van_counts: collections.Counter[tuple[str, str, str]],
    non_counts: collections.Counter[tuple[str, str, str]],
) -> None:
    """Count content bigrams, verb/adj+prep bigrams, and 3-word collocation patterns."""
    for clause in CLAUSE_SPLIT_RE.split(text):
        raw_toks = clause.strip().split()
        if len(raw_toks) < 2:
            continue
        toks: list[str] = []
        valid: list[bool] = []
        for idx, rt in enumerate(raw_toks):
            if rt.isalpha() and (idx == 0 or rt.islower()):
                lw = rt.lower()
                toks.append(lw)
                entry = entries.get(lw)
                valid.append(
                    len(lw) >= 3
                    and entry is not None
                    and entry["word"].islower()
                    and lw not in COLLOC_NOISE
                )
            else:
                toks.append("")
                valid.append(False)

        n = len(toks)
        for i in range(n - 1):
            w1, w2 = toks[i], toks[i + 1]
            if not (w1 and w2):
                continue
            if valid[i] and valid[i + 1]:
                bigram_counts[(w1, w2)] += 1
            elif valid[i] and w2 in COLLOC_PREPS:
                p1 = entries[w1]["_pos_set"]
                if "v" in p1 or "adj" in p1:
                    prep_counts[(w1, w2)] += 1
        for i in range(n - 2):
            w1, w2, w3 = toks[i], toks[i + 1], toks[i + 2]
            if not (w1 and w2 and w3) or not (valid[i] and valid[i + 2]):
                continue
            if w2 in COLLOC_ARTS:
                if "v" in entries[w1]["_pos_set"] and "n" in entries[w3]["_pos_set"]:
                    van_counts[(w1, w2, w3)] += 1
            elif w2 == "of":
                if "n" in entries[w1]["_pos_set"] and "n" in entries[w3]["_pos_set"]:
                    non_counts[(w1, w2, w3)] += 1


def build_collocations(
    entries: dict[str, dict],
    bigram_counts: collections.Counter[tuple[str, str]],
    prep_counts: collections.Counter[tuple[str, str]],
    van_counts: collections.Counter[tuple[str, str, str]],
    non_counts: collections.Counter[tuple[str, str, str]],
) -> int:
    """Deduplicate and attach up to 6 natural collocations per matching entry."""
    lemma_map: dict[str, str] = {}
    for w, item in entries.items():
        zb = item["_zero_base"]
        if zb and zb != w and zb in entries:
            lemma_map[w] = zb
    for w, item in entries.items():
        for fv in item["_forms_set"]:
            if fv != w and (fv not in entries or entries[fv]["_zero_base"] == w):
                lemma_map.setdefault(fv, w)

    by_word: dict[str, list[tuple[int, str]]] = collections.defaultdict(list)
    for (w1, w2), cnt in bigram_counts.items():
        if cnt >= 3:
            phrase = f"{w1} {w2}"
            by_word[w1].append((cnt, phrase))
            by_word[w2].append((cnt, phrase))
    for (w1, prep), cnt in prep_counts.items():
        if cnt >= 5:
            by_word[w1].append((cnt, f"{w1} {prep}"))
    for counts_map in (van_counts, non_counts):
        for (w1, w2, w3), cnt in counts_map.items():
            if cnt >= 5:
                phrase = f"{w1} {w2} {w3}"
                by_word[w1].append((cnt, phrase))
                by_word[w3].append((cnt, phrase))

    colloc_words = 0
    for w, item in entries.items():
        raw_cands = by_word.get(w)
        if not raw_cands:
            item["collocations"] = []
            continue

        grouped: dict[tuple[str, ...], list[tuple[int, str]]] = collections.defaultdict(list)
        for cnt, phrase in raw_cands:
            key = tuple(
                lemma_map.get(tok, tok) if tok not in COLLOC_PREPS else tok
                for tok in phrase.split()
                if tok not in COLLOC_ARTS
            )
            grouped[key].append((cnt, phrase))

        deduped: list[tuple[int, int, str]] = []
        for variants in grouped.values():
            total_cnt = sum(c for c, _ in variants)
            max_cnt = max(c for c, _ in variants)
            uninflected = [
                (c, p) for c, p in variants
                if all(tok not in lemma_map for tok in p.split()) and c >= max(3, max_cnt // 3)
            ]
            best_cnt, best_phrase = max(
                uninflected or variants,
                key=lambda x: (x[0], -len(x[1]), x[1]),
            )
            deduped.append((total_cnt, best_cnt, best_phrase))

        deduped.sort(key=lambda x: (-x[0], -x[1], len(x[2]), x[2]))
        chosen: list[str] = []
        for _, _, phrase in deduped:
            if any(
                re.search(r"\b" + re.escape(phrase) + r"\b", existing)
                or re.search(r"\b" + re.escape(existing) + r"\b", phrase)
                for existing in chosen
            ):
                continue
            chosen.append(phrase)
            if len(chosen) >= MAX_COLLOCATIONS_PER_WORD:
                break

        item["collocations"] = chosen
        if chosen:
            colloc_words += 1
    return colloc_words


def clean_cjk_chars(zh_raw: str, max_lines: int) -> frozenset[str]:
    text = unicodedata.normalize("NFC", zh_raw).replace("\\n", "\n")
    chars: set[str] = set()
    for line in text.splitlines()[:max_lines]:
        line = re.sub(r"\[[^\]]*\]|\([^)]*\)|（[^）]*）|<[^>]*>", "", line)
        line = re.sub(r"^[a-zA-Z.&/\s]+\.\s*", "", line)
        for ch in re.findall(r"[\u4e00-\u9fff]", line):
            if ch not in CJK_FAMILY_STOP:
                chars.add(ch)
    return frozenset(chars)


def semantically_related(a: dict, b: dict, min_cjk: int = 2, line1_only: bool = False) -> bool:
    ca = a["_cjk1"] if line1_only else a["_cjk2"]
    cb = b["_cjk1"] if line1_only else b["_cjk2"]
    if len(ca & cb) >= min_cjk:
        return True
    wa, wb = a["lower"], b["lower"]
    if wa in b["_en_words"] or wb in a["_en_words"]:
        return True
    if len(wa) >= 5 and wa.endswith("e") and (
        wa[:-1] in b["_en_words"] or (wa + "d") in b["_en_words"] or (wa + "s") in b["_en_words"]
    ):
        return True
    if len(wb) >= 5 and wb.endswith("e") and (
        wb[:-1] in a["_en_words"] or (wb + "d") in a["_en_words"] or (wb + "s") in a["_en_words"]
    ):
        return True
    return False


def strip_suffix_candidates(w: str, entries: dict[str, dict]) -> list[str]:
    out: list[str] = []
    for suf in FAMILY_SUFFIXES:
        if not w.endswith(suf):
            continue
        stem = w[:-len(suf)]
        if len(stem) < 3:
            continue
        if suf in ("ability", "ibility") and len(stem) >= 3:
            out.append(stem + ("able" if suf == "ability" else "ible"))
        if suf in ("ication", "icative", "icable") and len(stem) >= 3:
            out.append(stem + "y")
        if len(stem) >= 4:
            out.append(stem)
            if suf[0] in "aeiouy":
                out.append(stem + "e")
            if stem.endswith("i"):
                out.append(stem[:-1] + "y")
            if len(stem) >= 5 and stem[-1] == stem[-2] and stem[-1] not in "lsfz":
                out.append(stem[:-1])
            if suf in ("ion", "ive", "or", "ory", "ible", "able"):
                if stem.endswith("s"):
                    out.append(stem[:-1] + "d")
                    out.append(stem[:-1] + "de")
                    if stem.endswith("ss"):
                        out.append(stem[:-2] + "t")
                if stem.endswith("t"):
                    out.append(stem[:-1] + "te")
            if suf in ("tion", "sion", "ation", "ator"):
                if suf in ("ation", "ator"):
                    out.append(stem + "ate")
                    out.append(stem + "e")
                if suf == "tion":
                    out.append(stem + "te")
                if suf == "sion":
                    out.append(stem + "d")
                    out.append(stem + "de")
                    out.append(stem + "t")
                    out.append(stem + "se")
            if suf == "able" and not stem.endswith("e"):
                out.append(stem + "ate")
            if suf in ("ance", "ancy"):
                out.append(stem + "ant")
            if suf in ("ence", "ency"):
                out.append(stem + "ent")
            if suf in ("ant", "ent"):
                out.append(stem + suf)
        elif suf in HIGH_CONF_3CHAR_SUFFIXES and stem in entries:
            base = entries[stem]
            if base["tags"] or base["oxford"] or base["collins"] >= 1:
                out.append(stem)
    return out


def build_word_families(entries: dict[str, dict]) -> int:
    """Cluster dictionary entries into high-precision derivational word families."""
    for item in entries.values():
        item["_cjk1"] = clean_cjk_chars(item["zh"], 1)
        item["_cjk2"] = clean_cjk_chars(item["zh"], 2)
        en_top = " ".join(item["en"].splitlines()[:2]).lower()
        item["_en_words"] = frozenset(re.findall(r"[a-z]+", en_top))

    parent = {w: w for w in entries}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            if len(ra) <= len(rb):
                parent[rb] = ra
            else:
                parent[ra] = rb

    # 1. ECDICT exchange 0: base lemma pointers
    for w, item in entries.items():
        zb = item["_zero_base"]
        if zb and zb in entries and zb != w:
            union(w, zb)

    # 2. Derivational suffix links to existing base words
    for w, item in entries.items():
        if not w.isalpha():
            continue
        for cand in strip_suffix_candidates(w, entries):
            if cand in entries and cand != w and semantically_related(entries[cand], item, min_cjk=2):
                union(w, cand)

    # 3. Derivational prefix links to existing base words
    for w, item in entries.items():
        if not w.isalpha():
            continue
        for pref in FAMILY_PREFIXES:
            if w.startswith(pref):
                rest = w[len(pref):]
                if len(rest) >= 4 and rest in entries and rest != w:
                    transparent = pref in ("un", "non")
                    ok = semantically_related(
                        entries[rest],
                        item,
                        min_cjk=1 if transparent else 2,
                        line1_only=not transparent,
                    )
                    if ok:
                        union(w, rest)

    # 4. Sibling words sharing a >=4 char bound root stem
    stem_buckets: dict[str, list[str]] = collections.defaultdict(list)
    for w in entries:
        if not w.isalpha():
            continue
        for cand in strip_suffix_candidates(w, entries):
            if cand not in entries and len(cand) >= 4:
                stem_buckets[cand].append(w)
    for words in stem_buckets.values():
        if 2 <= len(words) <= 10:
            anchor = min(words, key=len)
            for w in words:
                if w != anchor and semantically_related(entries[anchor], entries[w], min_cjk=2):
                    union(anchor, w)

    clusters: dict[str, list[str]] = collections.defaultdict(list)
    for w in entries:
        clusters[find(w)].append(w)

    def is_pure_inflection(item: dict) -> bool:
        zb = item["_zero_base"]
        return bool(zb and zb != item["lower"] and zb in entries and item["lower"] in entries[zb]["_forms_set"])

    family_words = 0
    for w, item in entries.items():
        members = [
            m for m in clusters[find(w)]
            if m != w and m not in item["_forms_set"] and not is_pure_inflection(entries[m])
        ]
        members.sort(
            key=lambda m: (
                -len(entries[m]["tags"]),
                0 if entries[m]["oxford"] else 1,
                -entries[m]["collins"],
                entries[m]["rank"],
                entries[m]["word"],
            )
        )
        family_tuples = [
            [entries[m]["id"], entries[m]["word"], entries[m]["pos"], entries[m]["shortZh"]]
            for m in members[:MAX_FAMILY_MEMBERS]
        ]
        item["family"] = family_tuples
        if family_tuples:
            family_words += 1
    return family_words


def write_membership() -> None:
    """Let the shelf count shared words without downloading eight books of examples."""
    books = json.loads((CATALOG_DIR / "manifest.json").read_text(encoding="utf-8"))["books"]
    rows = {}
    # Merge the eight subsequences of the same frequency order. Filtering the
    # result by one bit must reproduce that book, including its list order.
    order = TopologicalSorter()
    for index, book in enumerate(books):
        book_id = book["id"]
        payload = json.loads((CATALOG_DIR / "books" / f"{book_id}.json").read_text(encoding="utf-8"))
        if payload["id"] != book_id or len(payload["words"]) != book["wordCount"]:
            raise ValueError(f"Manifest mismatch: {book_id}")
        bit = 1 << index
        previous = None
        for word_id, word, *_ in payload["words"]:
            if not word_id.startswith("dict-"):
                raise ValueError(f"Invalid dictionary ID: {word_id}")
            suffix = word_id[5:]
            if previous is None:
                order.add(suffix)
            else:
                order.add(suffix, previous)
            previous = suffix
            row = rows.setdefault(suffix, [suffix, 0] if suffix == word else [suffix, 0, word])
            if row[1] & bit or (row[2] if len(row) == 3 else suffix) != word:
                raise ValueError(f"Conflicting dictionary entry: {word_id}")
            row[1] |= bit
    data = {"version": 1, "books": [b["id"] for b in books], "words": [rows[k] for k in order.static_order()]}
    (CATALOG_DIR / "membership.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    print(f"Membership: {len(rows)} unique words across {len(books)} books")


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
            zero_base = ""
            for k, v in exch:
                if k == "0":
                    zero_base = v.lower()
                    continue
                if k == "1":
                    continue
                forms_map.setdefault(k, v)
            forms_set = {fv.lower() for fv in forms_map.values()}

            tag_mask = (OXFORD_BIT if oxford else 0)
            for t in tags:
                tag_mask |= TAG_BITS[t]

            parsed_pos = parse_pos(row["pos"] or "", zh_raw)
            entries[lower] = {
                "word": lower if (word != lower and tags and not any(c.isdigit() for c in word)) else word,
                "lower": lower,
                "phonetic": phonetic,
                "pos": parsed_pos,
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
                "_forms_set": forms_set,
                "_zero_base": zero_base,
                "_pos_set": extract_pos_set(zh_raw, parsed_pos),
                "_score": score,
            }

    # Assign deterministic unique IDs sorted by score descending then word
    ordered_keys = sorted(entries.keys())
    for k in ordered_keys:
        entries[k]["id"] = make_slug(entries[k]["word"], seen_ids)

    print(f"Core dictionary entries loaded: {len(entries)}")

    # Pass 2: Match Tatoeba English sentences + Mandarin translations and mine collocations
    eng_to_zh = load_tatoeba_zh_map()
    print(f"Loaded Tatoeba Mandarin translation links: {len(eng_to_zh)}")

    entry_words_set = set(entries.keys())
    bilingual_by_word: dict[str, list[tuple[int, int, str, tuple[str, ...], frozenset[str]]]] = collections.defaultdict(list)
    fallback_by_word: dict[str, list[tuple[int, int, str, tuple[str, ...], frozenset[str]]]] = collections.defaultdict(list)
    seen_sids_by_word: dict[str, set[int]] = collections.defaultdict(set)
    scanned_colloc_sids: set[int] = set()

    bigram_counts: collections.Counter[tuple[str, str]] = collections.Counter()
    prep_counts: collections.Counter[tuple[str, str]] = collections.Counter()
    van_counts: collections.Counter[tuple[str, str, str]] = collections.Counter()
    non_counts: collections.Counter[tuple[str, str, str]] = collections.Counter()

    def process_tatoeba_sentence(sid: int, text: str, record_sid: bool = False) -> None:
        if not CLEAN_SENTENCE_RE.fullmatch(text) or PROFANE_RE.search(text):
            return
        if record_sid:
            scanned_colloc_sids.add(sid)
        elif sid in scanned_colloc_sids:
            return

        scan_sentence_for_collocations(text, entries, bigram_counts, prep_counts, van_counts, non_counts)
        has_zh = sid in eng_to_zh
        tok_counts = collections.Counter(TOKEN_ALPHA_RE.findall(text.lower()))
        target_map = bilingual_by_word if has_zh else fallback_by_word
        cap = EXAMPLE_BILINGUAL_CAP if has_zh else EXAMPLE_FALLBACK_CAP
        for tok, cnt in tok_counts.items():
            if cnt == 1 and tok in entry_words_set:
                insert_diverse_candidate(target_map[tok], seen_sids_by_word[tok], tok, sid, text, cap)

    with bz2.open(TATOEBA_BZ2, "rt", encoding="utf-8") as fh:
        for line in fh:
            sid_s, lg, text, _ = line.rstrip("\n").split("\t")
            if lg == "eng":
                process_tatoeba_sentence(int(sid_s), text, record_sid=True)

    if TATOEBA_ENG_ALL_BZ2.exists():
        with bz2.open(TATOEBA_ENG_ALL_BZ2, "rt", encoding="utf-8") as fh:
            for line in fh:
                parts = line.rstrip("\n").split("\t")
                if len(parts) >= 3 and parts[1] == "eng":
                    process_tatoeba_sentence(int(parts[0]), parts[2])

    # Prefer up to 4 diverse bilingual sentences centered ~58 chars, falling back to English-only
    attached_examples = 0
    translated_count = 0
    multi_example_words = 0
    for k, item in entries.items():
        ex_list = select_diverse_examples(
            bilingual_by_word.get(k, []),
            fallback_by_word.get(k, []),
            eng_to_zh,
            limit=MAX_EXAMPLES_PER_WORD,
        )
        item["examples"] = ex_list
        if ex_list:
            attached_examples += 1
        if len(ex_list) >= 2:
            multi_example_words += 1
        if any("zh" in ex for ex in ex_list):
            translated_count += 1
    print(
        f"Words enriched with Tatoeba examples: {attached_examples} "
        f"(>=2 examples: {multi_example_words}, bilingual with zh: {translated_count})"
    )

    collocation_words = build_collocations(entries, bigram_counts, prep_counts, van_counts, non_counts)
    print(f"Words enriched with natural collocations: {collocation_words}")

    family_words = build_word_families(entries)
    print(f"Words enriched with derivational word families: {family_words}")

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
        payload_item: dict[str, object] = {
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
        if item["family"]:
            payload_item["family"] = item["family"]
        if item["collocations"]:
            payload_item["collocations"] = item["collocations"]
        entry_shards[shard][item["id"]] = payload_item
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

    write_membership()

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
        "multiExampleWords": multi_example_words,
        "translatedExamples": translated_count,
        "familyWords": family_words,
        "collocationWords": collocation_words,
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
    if sys.argv[1:] == ["--membership-only"]:
        write_membership()
    else:
        main()
