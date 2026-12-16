function escapePattern(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function highlightSentence(container, sentence, word) {
  const regex = new RegExp("(^|[^a-zA-Z])(" + escapePattern(word) + ")(?=[^a-zA-Z]|$)", "i");
  const match = regex.exec(sentence);
  if (!match) {
    container.textContent = sentence;
    return;
  }
  const start = match.index + match[1].length;
  const target = sentence.slice(start, start + match[2].length);
  const mark = el("mark", "", target);
  container.append(sentence.slice(0, start), mark, sentence.slice(start + target.length));
}

function renderDiff(container, ops) {
  for (const op of ops) {
    if (op.type === "eq") container.append(op.text);
    else if (op.type === "del") container.append(el("del", "", op.text));
    else container.append(el("ins", "", op.text));
  }
}

function clipText(text, max = 170) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max) + "…" : clean;
}

const IMPORT_ERRORS = {
  empty: "空文件或无有效内容（或包含 0 条纳入记录）",
  size: "文件体积超出单份上限",
  read: "本机文件读取失败",
  encoding: "无效 UTF-8 编码",
  json: "JSON 语法损坏",
  format: "格式、字段或防重键校验不符",
  version: "不兼容的格式版本（仅支持第 1 版）",
  materials: "材料 SHA-256 摘要不匹配，请确认来自同一套基线材料",
  reviewerTag: "匿名标签不合法或含控制字符",
  entries: "150 题条目结构或标识不完整",
  part: "审校状态、标记、批注或分歧标记校验失败",
  summary: "汇总计数或分组统计不自洽",
  counts: "盲测汇总计数或约束检验失败",
  drafts: "草案题号或条目结构无效",
  draftEntry: "草案决策、字段长度或非法控制字符超出限制",
};

export function startContentPatchPreview(materials, api) {
  const {
    PARTS, PART_LABELS, STATUS_LABELS, DECISIONS, DECISION_LABELS,
    DRAFT_FIELDS, FIELD_LIMITS, TRIAL_CODES,
    readLedgerSummaryFile, readTrialSummaryFile,
    createEmptyDraftEntry, createEmptyPatchDraft, hasDraftContent,
    validatePatchDraftData, serializePatchDraft, readPatchDraftFile,
    serializePatchDraftCsv, diffTokens, computePreviewStats,
    filterPreviewItems, formatCodeRanges, checkDraftHints,
  } = api;

  const get = id => document.getElementById(id);

  let ledgerSummaryReport = null;
  let trialSummaryReport = null;
  let patchDraft = createEmptyPatchDraft(materials);
  let pendingLedgerAbort = null;
  let pendingTrialAbort = null;
  let pendingDraftAbort = null;

  const filters = { book: "", status: "", query: "" };

  const bookSelect = get("filter-book");
  const statusSelect = get("filter-status");
  const queryInput = get("filter-query");

  const books = new Map(materials.items.map(item => [item.book, item.title]));
  for (const [prefix, title] of books) bookSelect.add(new Option(prefix + " · " + title, prefix));

  get("hash-info").textContent =
    "6 源总摘要 " + materials.materialsSha256.slice(0, 12) +
    " ｜ 审校汇总摘要 " + materials.ledgerMaterialsSha256.slice(0, 12);

  function setStatus(id, message, ok = false) {
    const node = get(id);
    node.textContent = message;
    node.classList.toggle("ok", Boolean(ok));
  }

  function ensureDraftEntry(code) {
    if (!patchDraft.drafts[code]) {
      patchDraft.drafts[code] = createEmptyDraftEntry();
    }
    return patchDraft.drafts[code];
  }

  function activeLedgerSummary() {
    return ledgerSummaryReport?.summary ?? null;
  }

  function renderOverviewTable() {
    const stats = computePreviewStats(materials, activeLedgerSummary(), patchDraft.drafts);
    const rows = [stats.totals, stats.byBook.D, stats.byBook.S, stats.byBook.W];
    const frag = document.createDocumentFragment();
    for (const row of rows) {
      const tr = document.createElement("tr");
      const th = el("th", "", row.label);
      th.scope = "row";
      tr.append(
        th,
        el("td", "", String(row.total)),
        el("td", "", String(row.candidates)),
        el("td", "", String(row.revise)),
        el("td", "", String(row.conflict)),
        el("td", "", String(row.needsFinal)),
        el("td", "", String(row.drafted)),
      );
      frag.append(tr);
    }
    get("overview-table").tBodies[0].replaceChildren(frag);
  }

  function renderPrintSheets(filtered, rangeText) {
    const container = get("print-sheets");
    const ledgerSummary = activeLedgerSummary();
    const stats = computePreviewStats(materials, ledgerSummary, patchDraft.drafts);
    const perPage = 2;
    const totalPages = 1 + Math.ceil(filtered.length / perPage);
    const scopeText = filtered.length + " 题 · " + (rangeText || "无匹配题号");
    const sheets = document.createDocumentFragment();

    function makeHead(title, pageIndex) {
      const head = el("div", "print-head");
      const row = el("div", "print-head-row");
      row.append(
        el("strong", "", title),
        el("span", "", "第 " + (pageIndex + 1) + " / " + totalPages + " 页"),
      );
      head.append(row, el("div", "print-head-scope", "筛选范围 " + scopeText));
      return head;
    }

    const summarySheet = el("div", "sheet print-summary-sheet");
    summarySheet.append(makeHead("词舟 · 内容修订补丁预览与草案清单", 0));

    const meta = el("div", "print-meta");
    meta.append(el("h2", "", "三册 150 词补丁预览总览"));
    const ledgerLine = ledgerSummaryReport
      ? "审校汇总：已纳入 " + ledgerSummaryReport.files.included + " 份（需修订 " +
        stats.totals.revise + " 题 · 存在分歧 " + stats.totals.conflict + " 题 · 存疑 " +
        stats.totals.uncertain + " 题）"
      : "审校汇总：未载入（仅展示原内容、11 对候选与本页内存草案）";
    const trialLine = trialSummaryReport
      ? " ｜ 盲测汇总参考：自选 " + trialSummaryReport.review.included + " 份 / 演示 " + trialSummaryReport.demo.included + " 份"
      : "";
    meta.append(
      el("p", "", ledgerLine + trialLine),
      el("p", "", "当前内存草案：已录 " + stats.totals.drafted + " 题 · 待人工定稿 " + stats.totals.needsFinal +
        " 题 · 6 源摘要 " + materials.materialsSha256.slice(0, 16) +
        " · 审校摘要 " + materials.ledgerMaterialsSha256.slice(0, 16)),
      el("p", "", "边界声明：本清单仅作人工审核参考，严禁捏造审校共识，严禁自动替换三册正式 CSV 或 content/ 文件。"),
    );

    const overviewTable = el("table", "print-table");
    overviewTable.createCaption().textContent = "按词书补丁与审校统计";
    const oHead = overviewTable.createTHead().insertRow();
    for (const h of ["范围", "题数", "11 候选", "需修订", "分歧", "待定稿", "已录草案"]) {
      const th = el("th", "", h);
      th.scope = "col";
      oHead.append(th);
    }
    const oBody = overviewTable.createTBody();
    for (const row of [stats.totals, stats.byBook.D, stats.byBook.S, stats.byBook.W]) {
      const tr = oBody.insertRow();
      const th = el("th", "", row.label);
      th.scope = "row";
      tr.append(
        th,
        el("td", "", String(row.total)),
        el("td", "", String(row.candidates)),
        el("td", "", String(row.revise)),
        el("td", "", String(row.conflict)),
        el("td", "", String(row.needsFinal)),
        el("td", "", String(row.drafted)),
      );
    }

    const candTable = el("table", "print-table compact");
    candTable.createCaption().textContent = "11 对待审候选状态速览";
    const cHead = candTable.createTHead().insertRow();
    for (const h of ["题号", "单词（释义）", "候选状态", "审校汇总", "草案意向"]) {
      const th = el("th", "", h);
      th.scope = "col";
      cHead.append(th);
    }
    const cBody = candTable.createTBody();
    for (const code of TRIAL_CODES) {
      const item = materials.items.find(row => row.code === code);
      const sItem = ledgerSummary?.items?.[code] ?? null;
      const dEntry = patchDraft.drafts[code];
      const tr = cBody.insertRow();
      const th = el("th", "", code);
      th.scope = "row";
      const reviewTxt = !sItem ? "未载入"
        : sItem.hasConflict ? "存在分歧"
          : sItem.hasRevise ? "需修订"
            : sItem.hasUncertain ? "存疑" : "无修订标记";
      const draftTxt = hasDraftContent(dEntry) ? DECISION_LABELS[dEntry.decision] : "未录草案";
      tr.append(
        th,
        el("td", "", item.word + "（" + item.meaning + "）"),
        el("td", "", item.candidate.status),
        el("td", "", reviewTxt),
        el("td", "", draftTxt),
      );
    }

    summarySheet.append(meta, overviewTable, candTable);
    if (filtered.length === 0) {
      summarySheet.append(el("p", "print-empty", "当前筛选范围无匹配题目。"));
    }
    sheets.append(summarySheet);

    for (let i = 0; i < filtered.length; i += perPage) {
      const sheet = el("div", "sheet print-detail-sheet");
      const pageIndex = 1 + i / perPage;
      sheet.append(makeHead("词舟 · 逐题原内容、候选差异与补丁草案明细", pageIndex));

      for (const item of filtered.slice(i, i + perPage)) {
        const sItem = ledgerSummary?.items?.[item.code] ?? null;
        const dEntry = patchDraft.drafts[item.code];
        const card = el("article", "print-card");

        const head = el("div", "print-card-head");
        const left = el("div", "");
        left.append(
          el("span", "print-card-title", item.code + " · " + item.word + "（" + item.meaning + "） "),
          el("span", "print-card-origin", item.title + " · " + item.unit + " · " + item.file + " 第 " + item.line + " 行"),
        );
        const flags = [];
        if (item.candidate) flags.push("11 候选");
        if (sItem?.hasConflict) flags.push("存在分歧");
        else if (sItem?.hasRevise) flags.push("需修订");
        else if (sItem?.hasUncertain) flags.push("存疑");
        if (hasDraftContent(dEntry)) flags.push(DECISION_LABELS[dEntry.decision]);
        head.append(left, el("span", "print-card-flag", flags.join(" / ") || "原题参考"));
        card.append(head);

        const origBlock = el("div", "print-block");
        const choiceSummary = item.choices.map((c, idx) =>
          (idx === item.answer ? "*" : "") + "ABCD"[idx] + "." + c).join(" ");
        origBlock.append(
          el("p", "", "原句：" + clipText(item.context, 155)),
          el("p", "", "二句：" + clipText(item.second, 155)),
          el("p", "", "选项：" + choiceSummary + " ｜ 原解析：" + clipText(item.explanation, 110)),
        );
        card.append(origBlock);

        if (item.candidate) {
          const cand = item.candidate;
          const candBlock = el("div", "print-block");
          candBlock.append(
            el("p", "", "候选句：" + clipText(cand.proposed.context, 155)),
            el("p", "", "候选干扰项：" + [cand.proposed.distractor1, cand.proposed.distractor2, cand.proposed.distractor3].join(" / ") +
              " ｜ 候选解析：" + clipText(cand.proposed.explanation, 100)),
            el("p", "", "修订依据：" + clipText(cand.reason, 130)),
          );
          card.append(candBlock);
        }

        if (sItem) {
          const sumBlock = el("div", "print-block");
          const partsRow = el("div", "print-parts");
          for (const partName of PARTS) {
            const p = sItem.parts[partName];
            const c = p.counts;
            const pBox = el("div", "print-part");
            const tagText = p.tags.length ? " 标记:" + p.tags.slice(0, 2).map(t => t.tag + "×" + t.count).join("、") : "";
            const noteText = p.notes.length
              ? " 批注:[" + p.notes[0].reviewerTag + "]" + clipText(p.notes[0].note, 34) + (p.notes.length > 1 ? " 等" + p.notes.length + "条" : "")
              : "";
            pBox.append(
              el("div", "", PART_LABELS[partName] + (p.conflict ? "【分歧】" : "") +
                " 通" + c.approved + " 修" + c.revise + " 存" + c.uncertain + " 待" + c.pending),
              el("div", "", (tagText + noteText).trim() || "无标记与批注"),
            );
            partsRow.append(pBox);
          }
          sumBlock.append(partsRow);
          card.append(sumBlock);
        }

        if (hasDraftContent(dEntry)) {
          const draftBlock = el("div", "print-block");
          const fields = [];
          if (dEntry.meaning) fields.push("释义:" + clipText(dEntry.meaning, 40));
          if (dEntry.context) fields.push("原句:" + clipText(dEntry.context, 120));
          if (dEntry.second) fields.push("二句:" + clipText(dEntry.second, 120));
          if (dEntry.explanation) fields.push("解析:" + clipText(dEntry.explanation, 100));
          const ds = [dEntry.distractor1, dEntry.distractor2, dEntry.distractor3].filter(Boolean);
          if (ds.length) fields.push("干扰项:" + ds.join(" / "));
          if (dEntry.note) fields.push("备忘:" + clipText(dEntry.note, 90));
          draftBlock.append(
            el("p", "", "草案定稿意向：" + DECISION_LABELS[dEntry.decision] + (fields.length ? " ｜ " + fields.join(" ｜ ") : "")),
          );
          card.append(draftBlock);
        }

        sheet.append(card);
      }
      sheets.append(sheet);
    }

    container.replaceChildren(sheets);
  }

  function refreshLiveSummaryAndPrint() {
    renderOverviewTable();
    const filtered = filterPreviewItems(materials, activeLedgerSummary(), patchDraft.drafts, filters);
    const rangeText = formatCodeRanges(filtered);
    const pages = 1 + Math.ceil(filtered.length / 2);
    get("count").textContent = filtered.length + " 题 · " + pages + " 页";
    get("range").textContent = rangeText || "无匹配题号";
    get("print").disabled = filtered.length === 0;
    renderPrintSheets(filtered, rangeText);
  }

  function renderItemCard(item) {
    const ledgerSummary = activeLedgerSummary();
    const sItem = ledgerSummary?.items?.[item.code] ?? null;
    const trialItem = trialSummaryReport?.review?.items?.[item.code] ?? null;
    const currentDraft = patchDraft.drafts[item.code] ?? createEmptyDraftEntry();

    const card = el("article", "card");
    card.dataset.code = item.code;

    const head = el("div", "card-head");
    const meta = el("div", "card-meta");
    meta.append(
      el("span", "number", item.code),
      el("span", "origin", item.title + " · " + item.unit),
      el("span", "line", item.file + " · 第 " + item.line + " 行"),
    );

    const badges = el("div", "card-badges");
    if (item.candidate) badges.append(el("span", "badge candidate", "11 候选待审"));
    if (sItem) {
      if (sItem.hasConflict) badges.append(el("span", "badge conflict", "存在分歧"));
      if (sItem.hasRevise) badges.append(el("span", "badge revise", "需修订"));
      if (sItem.hasUncertain) badges.append(el("span", "badge uncertain", "存疑"));
      if (!sItem.hasConflict && !sItem.hasRevise && !sItem.hasUncertain && sItem.covered && !sItem.hasPending) {
        badges.append(el("span", "badge approved", "已记录通过"));
      }
    }
    const draftBadge = el("span", "badge");
    function syncDraftBadge() {
      const stored = patchDraft.drafts[item.code];
      if (hasDraftContent(stored)) {
        draftBadge.className = "badge drafted";
        draftBadge.textContent = "已录草案 · " + DECISION_LABELS[stored.decision];
      } else {
        draftBadge.className = "badge pending";
        draftBadge.textContent = "未录草案";
      }
    }
    syncDraftBadge();
    badges.append(draftBadge);
    head.append(meta, badges);

    const wordRow = el("div", "word-row");
    const wordH = el("h3", "", item.word);
    wordH.lang = "en";
    wordRow.append(
      wordH,
      el("span", "word-phonetic", item.phonetic),
      el("span", "word-pos", item.partOfSpeech),
      el("span", "word-meaning", item.meaning),
    );

    // 1. Original Content Block
    const origSec = el("section", "section-box");
    const origHead = el("div", "section-head");
    origHead.append(el("h4", "", "原内容（正式基线）"));
    origSec.append(origHead);

    const matGrid = el("div", "materials-grid");
    const ctxBox = el("div", "mat-box");
    ctxBox.append(el("h5", "", "原句"));
    const ctxP = el("p", "sentence");
    ctxP.lang = "en";
    highlightSentence(ctxP, item.context, item.word);
    ctxBox.append(ctxP);

    const secBox = el("div", "mat-box");
    secBox.append(el("h5", "", "第二例句"));
    const secP = el("p", "sentence");
    secP.lang = "en";
    highlightSentence(secP, item.second, item.word);
    secBox.append(secP);
    matGrid.append(ctxBox, secBox);

    const ol = el("ol", "choices-list");
    item.choices.forEach((choiceText, idx) => {
      ol.append(el("li", idx === item.answer ? "is-answer" : "", "ABCD"[idx] + " · " + choiceText));
    });
    const exp = el("p", "explain", "原题解析：" + item.explanation +
      " ｜ 干扰项顺序：" + item.distractor1 + " / " + item.distractor2 + " / " + item.distractor3);
    origSec.append(matGrid, ol, exp);

    card.append(head, wordRow, origSec);

    // 2. 11 Candidate Diff Block (if present)
    if (item.candidate) {
      const cand = item.candidate;
      const candSec = el("section", "section-box candidate-box");
      const candHead = el("div", "section-head");
      candHead.append(
        el("h4", "", "11 对候选修订建议（pending-review · 旧版保留不迁移）"),
        el("span", "small", "版本策略：" + cand.versionStrategy.release),
      );
      candSec.append(candHead);

      const diffGrid = el("div", "diff-grid");

      const ctxDiff = el("div", "diff-box");
      ctxDiff.append(el("h5", "", "原句对比（旧 → 候选）"));
      const ctxDiffP = el("p", "");
      ctxDiffP.lang = "en";
      renderDiff(ctxDiffP, diffTokens(cand.original.context, cand.proposed.context));
      ctxDiff.append(ctxDiffP);

      const expDiff = el("div", "diff-box");
      expDiff.append(el("h5", "", "解析对比（旧 → 候选）"));
      const expDiffP = el("p", "");
      renderDiff(expDiffP, diffTokens(cand.original.explanation, cand.proposed.explanation));
      expDiff.append(expDiffP);

      const distDiff = el("div", "diff-box");
      distDiff.append(el("h5", "", "干扰项对比（1 / 2 / 3）"));
      for (const key of ["distractor1", "distractor2", "distractor3"]) {
        const line = el("p", "");
        if (cand.original[key] === cand.proposed[key]) {
          line.textContent = key.replace("distractor", "干扰项") + "（未改）：" + cand.proposed[key];
        } else {
          line.append(key.replace("distractor", "干扰项") + "：");
          renderDiff(line, diffTokens(cand.original[key], cand.proposed[key]));
        }
        distDiff.append(line);
      }

      const choiceBox = el("div", "diff-box");
      choiceBox.append(el("h5", "", "候选按原题顺序四选项（正确项 " + "ABCD"[item.answer] + "）"));
      choiceBox.append(el("p", "", cand.proposedChoices.map((c, idx) => "ABCD"[idx] + " · " + c).join(" ｜ ")));

      diffGrid.append(ctxDiff, expDiff, distDiff, choiceBox);
      candSec.append(diffGrid, el("p", "reason-box", "修订依据（reason）：" + cand.reason));
      card.append(candSec);
    }

    // 3. Loaded Review Ledger Summary + Optional Trial Summary
    if (sItem || (trialItem && item.candidate)) {
      const revSec = el("section", "section-box");
      const revHead = el("div", "section-head");
      revHead.append(
        el("h4", "", "已载入人工审校汇总与盲测参考"),
        el("span", "small", "如存在 2 种及以上非待审结论显式标为分歧，严禁捏造共识"),
      );
      revSec.append(revHead);

      if (sItem) {
        const partsGrid = el("div", "parts-grid");
        for (const partName of PARTS) {
          const part = sItem.parts[partName];
          const pBox = el("div", "part-card" + (part.conflict ? " is-conflict" : ""));
          const pTitle = el("div", "part-title");
          pTitle.append(el("span", "", PART_LABELS[partName]));
          if (part.conflict) pTitle.append(el("span", "badge conflict", "存在分歧"));
          else if (part.counts.revise > 0) pTitle.append(el("span", "badge revise", "需修订"));
          else if (part.counts.uncertain > 0) pTitle.append(el("span", "badge uncertain", "存疑"));
          else if (part.counts.approved > 0 && part.counts.pending === 0) pTitle.append(el("span", "badge approved", "已记录通过"));
          else pTitle.append(el("span", "badge pending", "待审/部分"));

          const c = part.counts;
          pBox.append(
            pTitle,
            el("p", "vote-line", "通过 " + c.approved + " · 需修订 " + c.revise + " · 存疑 " + c.uncertain + " · 待审 " + c.pending),
          );
          if (part.tags.length) {
            pBox.append(el("p", "small", "高频标记：" + part.tags.map(t => t.tag + "×" + t.count).join("、")));
          }
          if (part.notes.length) {
            const ul = el("ul", "notes-list");
            for (const n of part.notes) {
              ul.append(el("li", "", "[" + n.reviewerTag + " · " + STATUS_LABELS[n.status] + "] " + n.note));
            }
            pBox.append(ul);
          }
          partsGrid.append(pBox);
        }
        revSec.append(partsGrid);
      }

      if (trialItem && item.candidate) {
        const tbl = el("table", "trial-table");
        tbl.createCaption().textContent = "11 题盲测汇总参考（自选审阅组 " + trialSummaryReport.review.included + " 份）";
        const thRow = tbl.createTHead().insertRow();
        for (const h of ["版本与轮次", "计划", "已选", "单选命中", "双选含目标", "未命中", "无法判断"]) {
          const th = el("th", "", h);
          th.scope = "col";
          thRow.append(th);
        }
        const tb = tbl.createTBody();
        const ratio = (n, d) => d ? n + " / " + d : "—";
        for (const [label, cell] of [
          ["原题 · 首轮", trialItem.original.first],
          ["候选 · 首轮", trialItem.proposed.first],
          ["原题 · 复见", trialItem.original.second],
          ["候选 · 复见", trialItem.proposed.second],
        ]) {
          const tr = tb.insertRow();
          tr.append(
            el("td", "", label),
            el("td", "", String(cell.planned)),
            el("td", "", String(cell.selected)),
            el("td", "", ratio(cell.singleHit, cell.single)),
            el("td", "", ratio(cell.doubleHit, cell.double)),
            el("td", "", ratio(cell.miss, cell.selected)),
            el("td", "", ratio(cell.uncertain, cell.planned)),
          );
        }
        revSec.append(tbl);
      }

      card.append(revSec);
    }

    // 4. In-memory Patch Draft Editor Block
    const draftSec = el("section", "section-box draft-box");
    const draftHead = el("div", "section-head");
    draftHead.append(
      el("h4", "", "待定文字草案（仅本页内存，不改写正式词库）"),
    );
    draftSec.append(draftHead);

    const draftTop = el("div", "draft-top");
    const decLabel = el("label", "", "审校定稿意向");
    const decSelect = el("select", "draft-decision");
    decSelect.autocomplete = "off";
    for (const dec of DECISIONS) {
      if (dec === "adopt-candidate" && !item.candidate) continue;
      decSelect.add(new Option(DECISION_LABELS[dec], dec));
    }
    decSelect.value = currentDraft.decision;
    decLabel.append(decSelect);

    const actions = el("div", "draft-actions");
    const fieldControls = {};
    const hintsBox = el("div", "draft-hints");

    function updateHints() {
      const stored = patchDraft.drafts[item.code];
      const hints = checkDraftHints(item, stored);
      hintsBox.replaceChildren(...hints.map(h => el("p", "", h)));
    }

    function commitDraftUpdate() {
      const entry = ensureDraftEntry(item.code);
      if (!hasDraftContent(entry)) {
        delete patchDraft.drafts[item.code];
      }
      syncDraftBadge();
      updateHints();
      refreshLiveSummaryAndPrint();
    }

    decSelect.addEventListener("change", () => {
      const entry = ensureDraftEntry(item.code);
      entry.decision = decSelect.value;
      commitDraftUpdate();
    });

    if (item.candidate) {
      const fillBtn = el("button", "fill-candidate", "填入 11 候选作为草案起点");
      fillBtn.type = "button";
      fillBtn.onclick = () => {
        const entry = ensureDraftEntry(item.code);
        const prop = item.candidate.proposed;
        entry.decision = "adopt-candidate";
        entry.context = prop.context;
        entry.meaning = prop.meaning;
        entry.explanation = prop.explanation;
        entry.distractor1 = prop.distractor1;
        entry.distractor2 = prop.distractor2;
        entry.distractor3 = prop.distractor3;
        decSelect.value = entry.decision;
        for (const field of DRAFT_FIELDS) {
          fieldControls[field].value = entry[field];
        }
        commitDraftUpdate();
      };
      actions.append(fillBtn);
    }

    const clearItemBtn = el("button", "clear-item-draft", "清空本题草案");
    clearItemBtn.type = "button";
    clearItemBtn.onclick = () => {
      delete patchDraft.drafts[item.code];
      decSelect.value = "pending";
      for (const field of DRAFT_FIELDS) {
        fieldControls[field].value = "";
      }
      syncDraftBadge();
      updateHints();
      refreshLiveSummaryAndPrint();
    };
    actions.append(clearItemBtn);
    draftTop.append(decLabel, actions);

    const draftGrid = el("div", "draft-grid");
    const fieldSpecs = [
      ["context", "待定原句 (context)", true, "留空表示暂不拟定原句修订"],
      ["second", "待定第二例句 (second)", true, "留空表示暂不拟定第二例句修订"],
      ["meaning", "待定释义 (meaning)", false, "限 " + FIELD_LIMITS.meaning + " 字"],
      ["distractor1", "待定干扰项 1 (distractor1)", false, "限 " + FIELD_LIMITS.distractor1 + " 字"],
      ["distractor2", "待定干扰项 2 (distractor2)", false, "限 " + FIELD_LIMITS.distractor2 + " 字"],
      ["distractor3", "待定干扰项 3 (distractor3)", false, "限 " + FIELD_LIMITS.distractor3 + " 字"],
      ["explanation", "待定解析 (explanation)", true, "限 " + FIELD_LIMITS.explanation + " 字"],
      ["note", "人工定稿备忘 (note)", true, "限 " + FIELD_LIMITS.note + " 字，请勿填姓名/邮箱"],
    ];

    for (const [field, labelText, multiline, placeholder] of fieldSpecs) {
      const wrap = el("label", multiline ? "draft-field-full" : "", labelText);
      const ctrl = multiline ? el("textarea", "draft-input") : el("input", "draft-input");
      if (!multiline) ctrl.type = "text";
      else ctrl.rows = 2;
      ctrl.maxLength = FIELD_LIMITS[field];
      ctrl.autocomplete = "off";
      ctrl.placeholder = placeholder;
      ctrl.dataset.field = field;
      ctrl.value = currentDraft[field];
      ctrl.addEventListener("input", () => {
        const entry = ensureDraftEntry(item.code);
        entry[field] = field === "note"
          ? ctrl.value.replace(/\r/g, "")
          : ctrl.value.replace(/[\r\n\t]+/g, " ");
        if (ctrl.value !== entry[field]) ctrl.value = entry[field];
        commitDraftUpdate();
      });
      fieldControls[field] = ctrl;
      wrap.append(ctrl);
      draftGrid.append(wrap);
    }

    updateHints();
    draftSec.append(draftTop, draftGrid, hintsBox);
    card.append(draftSec);

    return card;
  }

  function updateView() {
    const ledgerSummary = activeLedgerSummary();
    renderOverviewTable();

    const filtered = filterPreviewItems(materials, ledgerSummary, patchDraft.drafts, filters);
    const rangeText = formatCodeRanges(filtered);
    const pages = 1 + Math.ceil(filtered.length / 2);

    get("count").textContent = filtered.length + " 题 · " + pages + " 页";
    get("range").textContent = rangeText || "无匹配题号";
    get("print").disabled = filtered.length === 0;

    const empty = get("empty-state");
    if (filtered.length === 0) {
      empty.hidden = false;
      empty.textContent = "当前筛选条件下没有匹配题目，可调整词书、状态筛选或清空关键词。";
    } else {
      empty.hidden = true;
    }
    get("back").hidden = filtered.length === 0;

    const cardsFrag = document.createDocumentFragment();
    for (const item of filtered) {
      cardsFrag.append(renderItemCard(item));
    }
    get("results").replaceChildren(cardsFrag);
    renderPrintSheets(filtered, rangeText);
  }

  function clearLedgerSummary() {
    pendingLedgerAbort?.abort();
    pendingLedgerAbort = null;
    ledgerSummaryReport = null;
    get("ledger-summary-file").value = "";
    get("clear-ledger-summary").hidden = true;
    get("ledger-feedback").hidden = true;
    get("ledger-counts").replaceChildren();
    get("ledger-tags").textContent = "";
    setStatus("ledger-summary-status", "已清空审校汇总。");
    updateView();
  }

  function clearTrialSummary() {
    pendingTrialAbort?.abort();
    pendingTrialAbort = null;
    trialSummaryReport = null;
    get("trial-summary-file").value = "";
    get("clear-trial-summary").hidden = true;
    setStatus("trial-summary-status", "已清空盲测汇总参考。");
    updateView();
  }

  function resetPatchDraft() {
    pendingDraftAbort?.abort();
    pendingDraftAbort = null;
    patchDraft = createEmptyPatchDraft(materials);
    get("patch-draft-file").value = "";
    setStatus("draft-status", "已清空当前内存补丁草案。");
    updateView();
  }

  function clearFilters() {
    filters.book = "";
    filters.status = "";
    filters.query = "";
    bookSelect.value = "";
    statusSelect.value = "";
    queryInput.value = "";
    updateView();
  }

  function triggerDownload(text, mimeType, filename) {
    const blob = new Blob([text], { type: mimeType });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  get("import-ledger-summary").onclick = () => get("ledger-summary-file").click();
  get("ledger-summary-file").onchange = async () => {
    const input = get("ledger-summary-file");
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    pendingLedgerAbort?.abort();
    const controller = new AbortController();
    pendingLedgerAbort = controller;
    setStatus("ledger-summary-status", "正在校验审校汇总 JSON…");
    try {
      const res = await readLedgerSummaryFile(file, materials, controller.signal);
      if (controller.signal.aborted) return;
      pendingLedgerAbort = null;
      if (res.error) {
        setStatus("ledger-summary-status", "审校汇总载入失败：" + (IMPORT_ERRORS[res.error] || res.error));
        return;
      }
      ledgerSummaryReport = res.data;
      get("clear-ledger-summary").hidden = false;
      const t = res.data.summary.totals;
      const countsFrag = document.createDocumentFragment();
      for (const [label, val] of [
        ["纳入份数", res.data.files.included],
        ["分歧题数", t.conflictItems],
        ["含需修订", t.reviseItems],
        ["含存疑", t.uncertainItems],
      ]) {
        const box = el("div");
        box.append(el("dt", "", label), el("dd", "", String(val)));
        countsFrag.append(box);
      }
      get("ledger-counts").replaceChildren(countsFrag);
      get("ledger-tags").textContent =
        "纳入文件匿名标签（仅作标记参考，不推断人数或身份）：" + res.data.reviewerTags.join("、");
      get("ledger-feedback").hidden = false;
      setStatus("ledger-summary-status",
        "已载入审校汇总（纳入 " + res.data.files.included + " 份，分歧 " + t.conflictItems + " 题，需修订 " + t.reviseItems + " 题）。",
        true,
      );
      updateView();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      pendingLedgerAbort = null;
      setStatus("ledger-summary-status", "审校汇总载入异常，请重试。");
    }
  };
  get("clear-ledger-summary").onclick = clearLedgerSummary;

  get("import-trial-summary").onclick = () => get("trial-summary-file").click();
  get("trial-summary-file").onchange = async () => {
    const input = get("trial-summary-file");
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    pendingTrialAbort?.abort();
    const controller = new AbortController();
    pendingTrialAbort = controller;
    setStatus("trial-summary-status", "正在校验盲测汇总参考 JSON…");
    try {
      const res = await readTrialSummaryFile(file, materials, controller.signal);
      if (controller.signal.aborted) return;
      pendingTrialAbort = null;
      if (res.error) {
        setStatus("trial-summary-status", "盲测汇总参考载入失败：" + (IMPORT_ERRORS[res.error] || res.error));
        return;
      }
      trialSummaryReport = res.data;
      get("clear-trial-summary").hidden = false;
      setStatus("trial-summary-status",
        "已载入盲测汇总参考（自选审阅 " + res.data.review.included + " 份 · 演示 " + res.data.demo.included + " 份）。",
        true,
      );
      updateView();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      pendingTrialAbort = null;
      setStatus("trial-summary-status", "盲测汇总参考载入异常，请重试。");
    }
  };
  get("clear-trial-summary").onclick = clearTrialSummary;

  get("import-patch-draft").onclick = () => get("patch-draft-file").click();
  get("patch-draft-file").onchange = async () => {
    const input = get("patch-draft-file");
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    pendingDraftAbort?.abort();
    const controller = new AbortController();
    pendingDraftAbort = controller;
    setStatus("draft-status", "正在校验补丁草案 JSON…");
    try {
      const res = await readPatchDraftFile(file, materials, controller.signal);
      if (controller.signal.aborted) return;
      pendingDraftAbort = null;
      if (res.error) {
        setStatus("draft-status", "草案回导失败：" + (IMPORT_ERRORS[res.error] || res.error));
        return;
      }
      patchDraft = res.data;
      const count = Object.keys(patchDraft.drafts).length;
      setStatus("draft-status", "已回导补丁草案 JSON（含 " + count + " 题待定草案）。", true);
      updateView();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      pendingDraftAbort = null;
      setStatus("draft-status", "草案回导异常，请重试。");
    }
  };

  get("export-patch-json").onclick = () => {
    const normalizedDrafts = {};
    for (const [code, entry] of Object.entries(patchDraft.drafts)) {
      const clean = { decision: entry.decision };
      for (const field of DRAFT_FIELDS) {
        clean[field] = field === "note" ? entry[field].replace(/\r/g, "").trim() : entry[field].trim();
      }
      if (hasDraftContent(clean)) normalizedDrafts[code] = clean;
    }
    const payload = { ...patchDraft, drafts: normalizedDrafts };
    const err = validatePatchDraftData(payload, materials);
    if (err) {
      setStatus("draft-status", "导出校验失败：" + (IMPORT_ERRORS[err] || err));
      return;
    }
    const jsonText = serializePatchDraft(payload, materials);
    const count = Object.keys(JSON.parse(jsonText).drafts).length;
    triggerDownload(jsonText, "application/json", "content-patch-draft.json");
    setStatus("draft-status", "已导出补丁草案 JSON（含 " + count + " 题草案，仅作人工审核）。", true);
  };

  get("export-patch-csv").onclick = () => {
    const normalizedDrafts = {};
    for (const [code, entry] of Object.entries(patchDraft.drafts)) {
      const clean = { decision: entry.decision };
      for (const field of DRAFT_FIELDS) {
        clean[field] = field === "note" ? entry[field].replace(/\r/g, "").trim() : entry[field].trim();
      }
      if (hasDraftContent(clean)) normalizedDrafts[code] = clean;
    }
    const count = Object.keys(normalizedDrafts).length;
    if (count === 0) {
      setStatus("draft-status", "当前暂无已录草案，请至少填写 1 条草案后再导出 CSV。");
      return;
    }
    const payload = { ...patchDraft, drafts: normalizedDrafts };
    const err = validatePatchDraftData(payload, materials);
    if (err) {
      setStatus("draft-status", "CSV 导出校验失败：" + (IMPORT_ERRORS[err] || err));
      return;
    }
    const csvText = serializePatchDraftCsv(payload, materials, activeLedgerSummary());
    triggerDownload(csvText, "text/csv;charset=utf-8", "content-patch-draft.csv");
    setStatus("draft-status", "已导出补丁草案 CSV（" + count + " 题，含 RFC 4180 引号与公式前缀安全转义）。", true);
  };

  get("reset-patch-draft").onclick = resetPatchDraft;

  bookSelect.addEventListener("change", () => {
    filters.book = bookSelect.value;
    updateView();
  });
  statusSelect.addEventListener("change", () => {
    filters.status = statusSelect.value;
    updateView();
  });
  queryInput.addEventListener("input", () => {
    filters.query = queryInput.value;
    updateView();
  });
  get("clear-filters").addEventListener("click", clearFilters);
  get("print").addEventListener("click", () => window.print());
  get("back").addEventListener("click", () => {
    bookSelect.focus();
    window.scrollTo(0, 0);
  });

  function wipeOnHide() {
    pendingLedgerAbort?.abort();
    pendingTrialAbort?.abort();
    pendingDraftAbort?.abort();
    pendingLedgerAbort = pendingTrialAbort = pendingDraftAbort = null;
    ledgerSummaryReport = null;
    trialSummaryReport = null;
    patchDraft = createEmptyPatchDraft(materials);
    get("ledger-summary-file").value = "";
    get("trial-summary-file").value = "";
    get("patch-draft-file").value = "";
    get("clear-ledger-summary").hidden = true;
    get("clear-trial-summary").hidden = true;
    get("ledger-feedback").hidden = true;
    get("ledger-counts").replaceChildren();
    get("ledger-tags").textContent = "";
    setStatus("ledger-summary-status", "");
    setStatus("trial-summary-status", "");
    setStatus("draft-status", "");
  }

  window.addEventListener("pagehide", wipeOnHide);
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      wipeOnHide();
      clearFilters();
    }
  });

  updateView();
}
