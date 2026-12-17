"""Offline verification of selected lexicon entries and exact, unmodified CC0 sentences."""
import bz2
import csv
import gzip
import hashlib
import sys
import xml.etree.ElementTree as etree
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]) if len(sys.argv) == 2 else root / "data/m2-018/sources"
lexicon = source / "english-wordnet-2026.xml.gz"
corpus = source / "eng_sentences_CC0.tsv.bz2"
for path, expected in [
    (lexicon, "4be64823834af267cb311995bcd46fca7a64f1c7d5b5f21c3fd747f78b861c5c"),
    (corpus, "5f618742ccf2485934b2f56573d6b4f61bc7a6ccc6e87e0c12ddb6a47f554cfa"),
]:
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise SystemExit(f"Source snapshot changed. Review the release before use: {path.name}")

terms, sentences = set(), {}
for file in (root / "public/wordbooks").glob("*-50.csv"):
    with file.open(encoding="utf-8", newline="") as stream:
        for item in csv.DictReader(stream):
            if "lexiconSource" not in item:
                continue
            terms.add((item["word"], {"adjective": "a", "noun": "n", "verb": "v"}[item["partOfSpeech"]]))
            if item["exampleSource"].startswith("Tatoeba CC0 "):
                sentences[item["exampleSource"].split("/")[-1]] = item["secondContext"]

if len(terms) != 200 or len(sentences) != 135:
    raise SystemExit("Unexpected number of selected items")
with gzip.open(lexicon) as stream:
    for _, element in etree.iterparse(stream):
        if element.tag == "LexicalEntry":
            lemma = element.find("Lemma")
            terms.discard((lemma.get("writtenForm"), lemma.get("partOfSpeech")))
            element.clear()
        elif element.tag == "Synset":
            element.clear()
with bz2.open(corpus, "rt", encoding="utf-8") as stream:
    for line in stream:
        sid, lang, text, _ = line.rstrip("\n").split("\t")
        if lang == "eng" and sentences.get(sid) == text:
            del sentences[sid]
if terms or sentences:
    raise SystemExit(f"Unverified entries: {sorted(terms)} / {list(sentences)}")
print("Open English Wordnet 2026: 200/200 word + POS pairs. Tatoeba English CC0: 135/135 exact sentence IDs and texts.")
