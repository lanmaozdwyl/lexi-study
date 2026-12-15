"""Cross-check the A4 proofs produced by tests/choice-review-browser.mjs."""

import json
import logging
import math
from pathlib import Path
import re
import sys
import unicodedata

import pdfplumber

logging.getLogger("pdfminer").setLevel(logging.ERROR)


def normalized(text):
    # Chrome can encode some CJK components using their radical code points.
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"\s+", "", text.translate(str.maketrans("⻅⻋⻓⻔⻚⻝⻢", "见车长门页食马")))


def check_card(block, row, answers):
    text = normalized(block.extract_text())
    fields = [row["code"], row["word"], row["title"], row["unit"], row["file"], f"第 {row['line']} 行"]
    labels = [f"{letter} · {option}" for letter, option in zip("ABCD", row["choices"])]
    if answers:
        correct = labels.pop(row["answer"])
        fields += ["正确项 " + correct, "干扰项 " + " ".join(labels), row["explanation"]]
    else:
        fields += [row["context"], row["prompt"], *labels, "多解与依据", "难度", "修改意见"]
        assert "正确项" not in text and "干扰项" not in text and normalized(row["explanation"]) not in text
        rules = sorted(item["top"] for item in block.rects if item["width"] > 450)
        assert len(rules) == 3 and rules[1] - rules[0] > 35 and rules[2] - rules[1] > 55, rules
    for field in fields:
        assert normalized(field) in text, (row["code"], field, text)


def check_pdf(path, sample):
    answers, rows = sample["answers"], sample["rows"]
    size, side = (5, "答案核对页") if answers else (2, "题面")
    margins = []
    with pdfplumber.open(path) as pdf:
        count = len(pdf.pages)
        assert count == math.ceil(len(rows) / size)
        for i, page in enumerate(pdf.pages):
            assert abs(page.width - 595) < 1 and abs(page.height - 842) < 1
            objects = page.chars + page.curves + page.rects + page.lines
            bounds = [
                min(item["x0"] for item in objects),
                min(item["top"] for item in objects),
                page.width - max(item["x1"] for item in objects),
                page.height - max(item["bottom"] for item in objects),
            ]
            assert min(bounds) >= 38, (path, i, bounds)
            margins.append(bounds)
            cards = sorted({(c["top"], c["bottom"]) for c in page.curves if c["width"] > 500})
            expected = rows[i * size : (i + 1) * size]
            assert len(cards) == len(expected), (path, i, cards)
            header = page.crop((0, 0, page.width, cards[0][0])).extract_text()
            title = f"词舟 · 选择题审校 · {side} 打印范围 {len(rows)} 题 · {sample['range']} 第 {i+1} / {count} 页"
            assert normalized(title) == normalized(header), header
            for (top, bottom), row in zip(cards, expected):
                check_card(page.crop((0, top, page.width, bottom)), row, answers)
            page.close()
    mm = [round(min(axis) * 25.4 / 72, 2) for axis in zip(*margins)]
    print(path.name, count, "pages,", len(rows), "cards, minimum margins LTRB (mm)", mm)


if __name__ == "__main__":
    root = Path(sys.argv[1])
    samples = json.loads((root / "samples.json").read_text(encoding="utf-8"))
    for scope in ("all", "campus", "topic", "last", "fifth"):
        questions = samples[scope + "-questions"]
        answers = samples[scope + "-answers"]
        assert not questions["answers"] and answers["answers"]
        assert questions["rows"] == answers["rows"] and questions["range"] == answers["range"]
        for side in ("questions", "answers"):
            name = scope + "-" + side
            check_pdf(root / (name + ".pdf"), samples[name])
