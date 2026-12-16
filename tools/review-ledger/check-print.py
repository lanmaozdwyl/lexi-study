"""Cross-check A4 portrait summary PDFs produced by tests/review-ledger-browser.mjs."""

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
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"\s+", "", text.translate(str.maketrans("⻅⻋⻓⻔⻚⻝⻢", "见车长门页食马")))


def check_pdf(path, sample):
    rows = sample["rows"]
    stats = sample["stats"]
    per_page = sample["perPage"]
    mode_label = sample["modeLabel"]
    expected_pages = 1 + math.ceil(len(rows) / per_page)
    margins = []

    with pdfplumber.open(path) as pdf:
        count = len(pdf.pages)
        assert count == expected_pages, (path.name, count, expected_pages)

        for i, page in enumerate(pdf.pages):
            assert abs(page.width - 595) < 1 and abs(page.height - 842) < 1, (path.name, i, page.width, page.height)
            objects = page.chars + page.curves + page.rects + page.lines
            bounds = [
                min(item["x0"] for item in objects),
                min(item["top"] for item in objects),
                page.width - max(item["x1"] for item in objects),
                page.height - max(item["bottom"] for item in objects),
            ]
            # 12 mm == 34.0157 pt
            assert min(bounds) * 25.4 / 72 >= 12.0, (path.name, i, [round(b * 25.4 / 72, 2) for b in bounds])
            margins.append(bounds)

            page_text = normalized(page.extract_text() or "")
            assert not re.search(r"选择多份匿名|导出匿名|一键清空汇总|\.json", page_text), (path.name, i, "UI leak")

            range_text = sample["range"] or "无匹配题号"
            expected_scope = normalized(f"筛选范围 {len(rows)} 题 · {range_text}")
            expected_num = normalized(f"第 {i + 1} / {expected_pages} 页")
            assert expected_scope in page_text, (path.name, i, expected_scope, page_text[:180])
            assert expected_num in page_text, (path.name, i, expected_num, page_text[:180])

            if i == 0:
                header_title = normalized(f"词舟 · 人工审校记录汇总表（{mode_label}）")
                assert header_title in page_text, (path.name, header_title, page_text[:180])
                for token in [
                    "全部三册",
                    "日常生活",
                    "学习与校园",
                    "职场沟通",
                    f"已审 {stats['reviewed']} / {stats['partsTotal']}",
                    f"通过 {stats['approved']} · 需修订 {stats['revise']} · 存疑 {stats['uncertain']} · 待审 {stats['pending']} · 分歧 {stats['conflictItems']} 题",
                ]:
                    assert normalized(token) in page_text, (path.name, "summary token missing", token)
                if not rows:
                    assert normalized("当前筛选范围无匹配审校条目") in page_text, (path.name, "missing empty notice")
            else:
                detail_title = normalized(f"词舟 · 逐题分歧与修订明细（{mode_label}）")
                assert detail_title in page_text, (path.name, i, detail_title)
                expected = rows[(i - 1) * per_page : i * per_page]
                cards = sorted({
                    (round(c["top"], 1), round(c["bottom"], 1))
                    for c in (page.curves + page.rects)
                    if c["width"] > 450 and c["height"] > 45
                })
                assert len(cards) == len(expected), (path.name, i, len(cards), len(expected), cards)
                for (top, bottom), row in zip(cards, expected):
                    block = normalized(page.crop((0, top, page.width, bottom)).extract_text() or "")
                    for field in [row["code"], row["word"], row["title"], row["unit"], "原句", "第二例句", "选项"]:
                        assert normalized(field) in block, (path.name, i, row["code"], field, block)
                    if row["conflict"]:
                        assert normalized("存在分歧") in block, (path.name, i, row["code"], "missing conflict flag")
                    else:
                        assert normalized("存在分歧") not in block, (path.name, i, row["code"], "unexpected conflict flag")
            page.close()

    mm = [round(min(axis) * 25.4 / 72, 2) for axis in zip(*margins)]
    print(path.name, count, "pages,", len(rows), "items, minimum margins LTRB (mm)", mm)
    return mm


if __name__ == "__main__":
    root = Path(sys.argv[1])
    samples = json.loads((root / "samples.json").read_text(encoding="utf-8"))
    for name, sample in samples.items():
        check_pdf(root / (name + ".pdf"), sample)
