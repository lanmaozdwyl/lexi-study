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

function safeDownloadTag(tag) {
  const cleaned = String(tag || "").trim().replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned ? "-" + cleaned.slice(0, 24) : "";
}

function formatPrintNotes(notes) {
  if (!notes.length) return "批注：无";
  const shown = notes.slice(0, 2).map(n => {
    const clean = n.note.replace(/\s+/g, " ").trim();
    const snippet = clean.length > 52 ? clean.slice(0, 52) + "…" : clean;
    return "[" + n.reviewerTag + "] " + snippet;
  });
  const suffix = notes.length > 2 ? " 等 " + notes.length + " 条" : "";
  return "批注：" + shown.join("；") + suffix;
}

const IMPORT_ERRORS = {
  empty: "空文件或无有效内容",
  size: "单份超过 768 KiB",
  read: "本机读取失败",
  encoding: "无效 UTF-8 编码",
  json: "JSON 语法损坏",
  format: "格式、字段或防重键校验不符",
  version: "不兼容的格式版本（仅支持第 1 版）",
  materials: "材料 SHA-256 摘要不匹配",
  reviewerTag: "匿名标签缺失、超长或含非法控制字符",
  entries: "150 题条目结构或题号不完整",
  part: "审校状态、标记数量/长度或批注超出限制",
};

export function startReviewLedger(materials, api) {
  const {
    PARTS, PART_LABELS, STATUSES, STATUS_LABELS, PRESET_TAGS, limits,
    createEmptyDraft, validateLedgerData, serializeLedger, readLedgerFile,
    summarizeLedgers, aggregateLedgers, filterLedgerItems, formatCodeRanges,
  } = api;

  const get = id => document.getElementById(id);
  const itemByCode = new Map(materials.items.map(item => [item.code, item]));

  let mode = "editor"; // "editor" | "summary"
  let draft = createEmptyDraft(materials, "");
  let draftReport = aggregateLedgers([draft], materials);
  let batchReport = null;
  let pendingRead = null;

  const filters = { book: "", topic: "", status: "", conflict: "", code: "" };

  const bookSelect = get("filter-book");
  const topicSelect = get("filter-topic");
  const statusSelect = get("filter-status");
  const conflictSelect = get("filter-conflict");
  const codeInput = get("filter-code");
  const reviewerTagInput = get("reviewer-tag");

  const books = new Map(materials.items.map(item => [item.book, item.title]));
  for (const [prefix, title] of books) bookSelect.add(new Option(prefix + " · " + title, prefix));

  function syncTopicOptions() {
    const previous = filters.topic;
    const available = new Set(
      materials.items.filter(item => !filters.book || item.book === filters.book).map(item => item.unit),
    );
    topicSelect.replaceChildren(new Option("全部主题", ""));
    for (const unit of available) topicSelect.add(new Option(unit, unit));
    filters.topic = available.has(previous) ? previous : "";
    topicSelect.value = filters.topic;
  }

  function activeSummary() {
    if (mode === "editor") return draftReport;
    return batchReport?.summary || aggregateLedgers([], materials);
  }

  function renderProgressTables(summary) {
    const isBatch = mode === "summary";
    get("overview-title").textContent = isBatch
      ? "多份匿名汇总进度（已纳入 " + summary.included + " 份）"
      : "当前草稿审校进度（150 题 · 450 部分）";
    get("overview-note").textContent = isBatch
      ? "按纳入文件客观统计，严禁推断审校者身份或捏造共识；任何部分存在 2 种及以上非待审结论即标为分歧。"
      : "每题含原句、第二例句、选项 3 个部分；修改决定后实时统计进度。";

    function fillRows(tbody, rows) {
      const frag = document.createDocumentFragment();
      for (const { label, bucket } of rows) {
        const tr = document.createElement("tr");
        const th = el("th", "", label);
        th.scope = "row";
        tr.append(
          th,
          el("td", "", bucket.coveredItems + " / " + bucket.items),
          el("td", "", bucket.reviewed + " / " + bucket.partsTotal),
          el("td", "", String(bucket.approved)),
          el("td", "", String(bucket.revise)),
          el("td", "", String(bucket.uncertain)),
          el("td", "", String(bucket.pending)),
          el("td", "", String(bucket.conflictItems)),
        );
        frag.append(tr);
      }
      tbody.replaceChildren(frag);
    }

    fillRows(get("book-progress").tBodies[0], [
      { label: "全部三册", bucket: summary.totals },
      ...["D", "S", "W"].map(prefix => ({
        label: prefix + " · " + summary.byBook[prefix].title,
        bucket: summary.byBook[prefix],
      })),
    ]);
    fillRows(get("topic-progress").tBodies[0], summary.byTopic.map(topic => ({
      label: topic.unit + "（" + topic.book + "）",
      bucket: topic,
    })));
  }

  function renderEditorCard(item) {
    const entry = draft.entries[item.code];
    const card = el("article", "card");
    const head = el("div", "card-head");
    const meta = el("div", "card-meta");
    meta.append(
      el("span", "number", item.code),
      el("span", "origin", item.title + " · " + item.unit),
      el("span", "line", item.file + " · 第 " + item.line + " 行"),
    );
    const statusBadge = el("span", "badge");
    function updateCardBadge() {
      const statuses = PARTS.map(p => entry[p].status);
      const text = statuses.every(s => s === "approved") ? "三部分已通过"
        : statuses.includes("revise") ? "含需修订"
          : statuses.includes("uncertain") ? "含存疑"
            : statuses.some(s => s !== "pending") ? "审校中" : "待审";
      const cls = statuses.every(s => s === "approved") ? "approved"
        : statuses.includes("revise") ? "revise"
          : statuses.includes("uncertain") ? "uncertain" : "pending";
      statusBadge.className = "badge " + cls;
      statusBadge.textContent = text;
    }
    updateCardBadge();
    head.append(meta, statusBadge);

    const wordRow = el("div", "word-row");
    const heading = el("h3", "", item.word);
    heading.lang = "en";
    wordRow.append(heading, el("span", "word-meaning", item.meaning));

    const matGrid = el("div", "materials-grid");
    const ctxBox = el("div", "mat-box");
    ctxBox.append(el("h4", "", "原句"));
    const ctxP = el("p", "sentence");
    ctxP.lang = "en";
    highlightSentence(ctxP, item.context, item.word);
    ctxBox.append(ctxP);

    const secBox = el("div", "mat-box");
    secBox.append(el("h4", "", "第二例句"));
    const secP = el("p", "sentence");
    secP.lang = "en";
    highlightSentence(secP, item.second, item.word);
    secBox.append(secP);
    matGrid.append(ctxBox, secBox);

    const chBox = el("div", "choices-box");
    chBox.append(el("h4", "", "实际作答顺序选项（正确项 " + "ABCD"[item.answer] + "）"));
    const ol = el("ol", "choices-list");
    item.choices.forEach((choiceText, idx) => {
      const li = el("li", idx === item.answer ? "is-answer" : "", "ABCD"[idx] + " · " + choiceText);
      ol.append(li);
    });
    const exp = el("p", "explain", "原题解析：" + item.explanation);
    chBox.append(ol, exp);

    const partsGrid = el("div", "parts-grid");
    for (const partName of PARTS) {
      const part = entry[partName];
      const partBox = el("div", "part-card");
      const pHead = el("div", "part-title");
      const pBadge = el("span", "badge " + part.status, STATUS_LABELS[part.status]);
      pHead.append(el("span", "", PART_LABELS[partName]), pBadge);

      const statusRow = el("div", "status-row");
      const statusButtons = [];
      for (const st of STATUSES) {
        const btn = el("button", "status-btn", STATUS_LABELS[st]);
        btn.type = "button";
        btn.dataset.status = st;
        btn.setAttribute("aria-pressed", String(part.status === st));
        btn.onclick = () => {
          part.status = st;
          pBadge.className = "badge " + st;
          pBadge.textContent = STATUS_LABELS[st];
          for (const b of statusButtons) {
            b.setAttribute("aria-pressed", String(b.dataset.status === st));
          }
          updateCardBadge();
          refreshLiveDraftViews();
        };
        statusButtons.push(btn);
        statusRow.append(btn);
      }

      const chipGroup = el("div", "chip-group");
      const activeTagsWrap = el("div", "active-tags");
      const tagMsg = el("p", "small");

      function renderTags() {
        for (const btn of chipGroup.querySelectorAll("button")) {
          btn.setAttribute("aria-pressed", String(part.tags.includes(btn.dataset.tag)));
        }
        activeTagsWrap.replaceChildren();
        for (const tag of part.tags) {
          if (!PRESET_TAGS[partName].includes(tag)) {
            const pill = el("span", "tag-pill", tag);
            const rmBtn = el("button", "tag-remove", "×");
            rmBtn.type = "button";
            rmBtn.setAttribute("aria-label", "移除标记 " + tag);
            rmBtn.onclick = () => {
              part.tags = part.tags.filter(t => t !== tag);
              tagMsg.textContent = "";
              renderTags();
              refreshLiveDraftViews();
            };
            pill.append(rmBtn);
            activeTagsWrap.append(pill);
          }
        }
      }

      for (const preset of PRESET_TAGS[partName]) {
        const chip = el("button", "chip-btn", preset);
        chip.type = "button";
        chip.dataset.tag = preset;
        chip.onclick = () => {
          if (part.tags.includes(preset)) {
            part.tags = part.tags.filter(t => t !== preset);
            tagMsg.textContent = "";
          } else if (part.tags.length >= limits.tagsPerPart) {
            tagMsg.textContent = "每部分最多 " + limits.tagsPerPart + " 个审校标记。";
            return;
          } else {
            part.tags.push(preset);
            tagMsg.textContent = "";
          }
          renderTags();
          refreshLiveDraftViews();
        };
        chipGroup.append(chip);
      }

      const customRow = el("div", "custom-tag-row");
      const customInput = el("input");
      customInput.type = "text";
      customInput.maxLength = limits.tagLength;
      customInput.autocomplete = "off";
      customInput.placeholder = "自定义标记（限 " + limits.tagLength + " 字）";
      customInput.setAttribute("aria-label", item.code + " " + PART_LABELS[partName] + " 自定义标记");
      const addTagBtn = el("button", "", "添加");
      addTagBtn.type = "button";
      function commitCustomTag() {
        const val = customInput.value.trim();
        if (!val) return;
        if (val.length > limits.tagLength || /[\p{Cc}\p{Cf}\uFFFD]/u.test(val)) {
          tagMsg.textContent = "标记限 1–" + limits.tagLength + " 字且不含控制字符。";
          return;
        }
        if (part.tags.includes(val)) {
          customInput.value = "";
          return;
        }
        if (part.tags.length >= limits.tagsPerPart) {
          tagMsg.textContent = "每部分最多 " + limits.tagsPerPart + " 个审校标记。";
          return;
        }
        part.tags.push(val);
        customInput.value = "";
        tagMsg.textContent = "";
        renderTags();
        refreshLiveDraftViews();
      }
      addTagBtn.onclick = commitCustomTag;
      customInput.addEventListener("keydown", ev => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          commitCustomTag();
        }
      });
      customRow.append(customInput, addTagBtn);
      renderTags();

      const noteArea = el("textarea", "part-note");
      noteArea.maxLength = limits.noteLength;
      noteArea.rows = 2;
      noteArea.value = part.note;
      noteArea.placeholder = "文字批注（限 " + limits.noteLength + " 字，勿填个人信息）";
      noteArea.setAttribute("aria-label", item.code + " " + PART_LABELS[partName] + " 文字批注");
      noteArea.oninput = () => {
        part.note = noteArea.value.replace(/\r/g, "");
        refreshLiveDraftViews();
      };

      partBox.append(pHead, statusRow, chipGroup, activeTagsWrap, customRow, tagMsg, noteArea);
      partsGrid.append(partBox);
    }

    card.append(head, wordRow, matGrid, chBox, partsGrid);
    return card;
  }

  function renderSummaryCard(item, itemSummary) {
    const card = el("article", "card");
    const head = el("div", "card-head");
    const meta = el("div", "card-meta");
    meta.append(
      el("span", "number", item.code),
      el("span", "origin", item.title + " · " + item.unit),
      el("span", "line", item.file + " · 第 " + item.line + " 行"),
    );
    const flag = itemSummary.hasConflict
      ? el("span", "badge conflict", "存在分歧")
      : itemSummary.hasRevise
        ? el("span", "badge revise", "需修订")
        : itemSummary.hasUncertain
          ? el("span", "badge uncertain", "存疑")
          : itemSummary.covered && !itemSummary.hasPending
            ? el("span", "badge approved", "已记录通过")
            : el("span", "badge pending", "含待审");
    head.append(meta, flag);

    const wordRow = el("div", "word-row");
    const heading = el("h3", "", item.word);
    heading.lang = "en";
    wordRow.append(heading, el("span", "word-meaning", item.meaning));

    const matGrid = el("div", "materials-grid");
    const ctxBox = el("div", "mat-box");
    ctxBox.append(el("h4", "", "原句"));
    const ctxP = el("p", "sentence");
    ctxP.lang = "en";
    highlightSentence(ctxP, item.context, item.word);
    ctxBox.append(ctxP);

    const secBox = el("div", "mat-box");
    secBox.append(el("h4", "", "第二例句"));
    const secP = el("p", "sentence");
    secP.lang = "en";
    highlightSentence(secP, item.second, item.word);
    secBox.append(secP);
    matGrid.append(ctxBox, secBox);

    const chBox = el("div", "choices-box");
    chBox.append(el("h4", "", "实际作答顺序选项（正确项 " + "ABCD"[item.answer] + "）"));
    const ol = el("ol", "choices-list");
    item.choices.forEach((choiceText, idx) => {
      ol.append(el("li", idx === item.answer ? "is-answer" : "", "ABCD"[idx] + " · " + choiceText));
    });
    chBox.append(ol);

    const partsGrid = el("div", "parts-grid");
    for (const partName of PARTS) {
      const part = itemSummary.parts[partName];
      const partBox = el("div", "part-card" + (part.conflict ? " is-conflict" : ""));
      const pHead = el("div", "part-title");
      pHead.append(el("span", "", PART_LABELS[partName]));
      if (part.conflict) pHead.append(el("span", "badge conflict", "分歧"));
      else if (part.counts.revise > 0) pHead.append(el("span", "badge revise", "需修订"));
      else if (part.counts.uncertain > 0) pHead.append(el("span", "badge uncertain", "存疑"));
      else if (part.counts.approved > 0 && part.counts.pending === 0) pHead.append(el("span", "badge approved", "已记录通过"));
      else pHead.append(el("span", "badge pending", "待审/部分"));

      const c = part.counts;
      const voteLine = el("p", "vote-line",
        "通过 " + c.approved + " · 需修订 " + c.revise + " · 存疑 " + c.uncertain + " · 待审 " + c.pending);
      partBox.append(pHead, voteLine);

      if (part.tags.length) {
        partBox.append(el("p", "small", "标记：" + part.tags.map(t => t.tag + "×" + t.count).join("、")));
      }
      if (part.notes.length) {
        const ul = el("ul", "notes-list");
        for (const n of part.notes) {
          ul.append(el("li", "", "[" + n.reviewerTag + " · " + STATUS_LABELS[n.status] + "] " + n.note));
        }
        partBox.append(ul);
      }
      partsGrid.append(partBox);
    }

    card.append(head, wordRow, matGrid, chBox, partsGrid);
    return card;
  }

  function renderPrintSheets(summary, filtered, rangeText) {
    const container = get("print-sheets");
    const isBatch = mode === "summary";
    if (isBatch && !summary.included) {
      container.replaceChildren();
      return;
    }

    const perPage = 3;
    const totalPages = 1 + Math.ceil(filtered.length / perPage);
    const modeLabel = isBatch ? "多份汇总" : "单份审校草稿";
    const scopeText = filtered.length + " 题 · " + (rangeText || "无匹配题号");
    const sheets = document.createDocumentFragment();

    function makeHead(title, pageIndex) {
      const head = el("div", "print-head");
      head.append(
        el("span", "", title),
        el("span", "", "筛选范围 " + scopeText),
        el("span", "", "第 " + (pageIndex + 1) + " / " + totalPages + " 页"),
      );
      return head;
    }

    function makePrintTable(captionText, rows, compact) {
      const table = el("table", compact ? "print-table compact" : "print-table");
      table.createCaption().textContent = captionText;
      const headRow = table.createTHead().insertRow();
      for (const h of [compact ? "主题（词书）" : "词书范围", "已覆盖", "已审/总部分", "通过", "需修订", "存疑", "待审", "分歧题"]) {
        const th = el("th", "", h);
        th.scope = "col";
        headRow.append(th);
      }
      const tbody = table.createTBody();
      for (const { label, bucket } of rows) {
        const tr = tbody.insertRow();
        const th = el("th", "", label);
        th.scope = "row";
        tr.append(
          th,
          el("td", "", bucket.coveredItems + " / " + bucket.items),
          el("td", "", bucket.reviewed + " / " + bucket.partsTotal),
          el("td", "", String(bucket.approved)),
          el("td", "", String(bucket.revise)),
          el("td", "", String(bucket.uncertain)),
          el("td", "", String(bucket.pending)),
          el("td", "", String(bucket.conflictItems)),
        );
      }
      return table;
    }

    const summarySheet = el("div", "sheet print-summary-sheet");
    summarySheet.append(makeHead("词舟 · 人工审校记录汇总表（" + modeLabel + "）", 0));

    const metaBox = el("div", "print-meta");
    metaBox.append(el("h2", "", "三册 150 词审校统计总览"));
    const t = summary.totals;
    const countsLine = isBatch
      ? "纳入 " + batchReport.files.included + " 份 · 重复 " + batchReport.files.duplicates + " 份 · 拒绝 " +
        batchReport.files.rejected + " 份 · 总计已审 " + t.reviewed + " / " + t.partsTotal +
        "（通过 " + t.approved + " · 需修订 " + t.revise + " · 存疑 " + t.uncertain + " · 待审 " + t.pending +
        " · 分歧 " + t.conflictItems + " 题）"
      : "单份审校草稿 · 标签 " + (draft.reviewerTag.trim() || "未填") + " · 已审 " + t.reviewed + " / " + t.partsTotal +
        "（通过 " + t.approved + " · 需修订 " + t.revise + " · 存疑 " + t.uncertain + " · 待审 " + t.pending +
        " · 分歧 " + t.conflictItems + " 题）";
    metaBox.append(
      el("p", "", countsLine),
      el("p", "", "边界声明：仅客观汇总纳入文件的审校状态与分歧，严禁推断审校者身份、捏造共识或自动替换三册正式 CSV。材料摘要：" +
        materials.materialsSha256.slice(0, 16)),
    );
    summarySheet.append(
      metaBox,
      makePrintTable("按词书汇总", [
        { label: "全部三册", bucket: summary.totals },
        ...["D", "S", "W"].map(prefix => ({
          label: prefix + " · " + summary.byBook[prefix].title,
          bucket: summary.byBook[prefix],
        })),
      ], false),
      makePrintTable("按 15 个主题汇总", summary.byTopic.map(topic => ({
        label: topic.unit + "（" + topic.book + "）",
        bucket: topic,
      })), true),
    );
    if (filtered.length === 0) {
      summarySheet.append(el("p", "print-empty", "当前筛选范围无匹配审校条目。"));
    }
    sheets.append(summarySheet);

    for (let i = 0; i < filtered.length; i += perPage) {
      const sheet = el("div", "sheet print-detail-sheet");
      const pageIndex = 1 + i / perPage;
      sheet.append(makeHead("词舟 · 逐题分歧与修订明细（" + modeLabel + "）", pageIndex));

      for (const item of filtered.slice(i, i + perPage)) {
        const itemSummary = summary.items[item.code];
        const card = el("article", "print-card");
        const cHead = el("div", "print-card-head");
        const left = el("div", "");
        left.append(
          el("span", "print-card-title", item.code + " · " + item.word + "（" + item.meaning + "） "),
          el("span", "print-card-origin", item.title + " · " + item.unit + " · " + item.file + " 第 " + item.line + " 行"),
        );
        const flagText = itemSummary.hasConflict ? "存在分歧"
          : itemSummary.hasRevise ? "需修订"
            : itemSummary.hasUncertain ? "存疑"
              : itemSummary.covered && !itemSummary.hasPending ? "已记录通过" : "含待审";
        cHead.append(left, el("span", "print-card-flag", flagText));

        const sents = el("div", "print-sentences");
        const ctxShort = item.context.length > 240 ? item.context.slice(0, 240) + "…" : item.context;
        const secShort = item.second.length > 240 ? item.second.slice(0, 240) + "…" : item.second;
        sents.append(
          el("p", "", "原句：" + ctxShort),
          el("p", "", "二句：" + secShort + " ｜ 正确项 " + "ABCD"[item.answer] + " · " + item.choices[item.answer]),
        );

        const partsRow = el("div", "print-parts");
        for (const partName of PARTS) {
          const p = itemSummary.parts[partName];
          const c = p.counts;
          const pBox = el("div", "print-part");
          const pTitle = PART_LABELS[partName] + (p.conflict ? "【分歧】" : "");
          pBox.append(
            el("div", "print-part-head", pTitle),
            el("div", "", "通过" + c.approved + " 修订" + c.revise + " 存疑" + c.uncertain + " 待" + c.pending),
          );
          if (p.tags.length) {
            pBox.append(el("div", "", "标记：" + p.tags.slice(0, 3).map(x => x.tag + "×" + x.count).join("、")));
          }
          pBox.append(el("div", "print-part-note", formatPrintNotes(p.notes)));
          partsRow.append(pBox);
        }

        card.append(cHead, sents, partsRow);
        sheet.append(card);
      }
      sheets.append(sheet);
    }

    container.replaceChildren(sheets);
  }

  function refreshLiveDraftViews() {
    if (mode !== "editor") return;
    draftReport = aggregateLedgers([draft], materials);
    renderProgressTables(draftReport);
    const filtered = filterLedgerItems(materials, draftReport, filters);
    const rangeText = formatCodeRanges(filtered);
    const pages = 1 + Math.ceil(filtered.length / 3);
    get("count").textContent = filtered.length + " 题 · " + pages + " 页";
    get("range").textContent = rangeText || "无匹配题号";
    get("print").disabled = filtered.length === 0;
    renderPrintSheets(draftReport, filtered, rangeText);
  }

  function updateView() {
    const isBatch = mode === "summary";
    get("mode-editor").setAttribute("aria-pressed", String(!isBatch));
    get("mode-summary").setAttribute("aria-pressed", String(isBatch));
    get("editor-panel").hidden = isBatch;
    get("summary-panel").hidden = !isBatch;

    const summary = activeSummary();
    renderProgressTables(summary);

    const hasSummaryData = !isBatch || summary.included > 0;
    const filtered = hasSummaryData ? filterLedgerItems(materials, summary, filters) : [];
    const rangeText = hasSummaryData ? formatCodeRanges(filtered) : "";
    const pages = hasSummaryData ? 1 + Math.ceil(filtered.length / 3) : 0;

    get("count").textContent = hasSummaryData ? filtered.length + " 题 · " + pages + " 页" : "等待导入";
    get("range").textContent = hasSummaryData ? (rangeText || "无匹配题号") : "请先选择至少 1 份有效匿名审校 JSON";
    get("print").disabled = isBatch ? !summary.included : filtered.length === 0;

    const empty = get("empty-state");
    if (isBatch && !summary.included) {
      empty.hidden = false;
      empty.textContent = "尚未纳入多份匿名审校 JSON。请点击上方「选择多份匿名 JSON」加载文件。";
    } else if (filtered.length === 0) {
      empty.hidden = false;
      empty.textContent = "当前筛选条件下没有匹配题目，可调整词书、主题、状态、分歧条件或清空筛选。";
    } else {
      empty.hidden = true;
    }

    get("back").hidden = filtered.length === 0;

    const cardsFrag = document.createDocumentFragment();
    for (const item of filtered) {
      cardsFrag.append(isBatch
        ? renderSummaryCard(item, summary.items[item.code])
        : renderEditorCard(item));
    }
    get("results").replaceChildren(cardsFrag);
    renderPrintSheets(summary, filtered, rangeText);
  }

  function clearBatch() {
    pendingRead?.abort();
    pendingRead = null;
    batchReport = null;
    get("batch-files").value = "";
    get("batch-feedback").hidden = true;
    get("export-summary").hidden = true;
    get("clear-batch").hidden = true;
    get("batch-counts").replaceChildren();
    get("batch-issues").replaceChildren();
    get("batch-tags").textContent = "";
    if (mode === "summary") updateView();
  }

  function resetDraft() {
    draft = createEmptyDraft(materials, "");
    reviewerTagInput.value = "";
    draftReport = aggregateLedgers([draft], materials);
    get("draft-file").value = "";
    get("editor-status").textContent = "已清空当前审校草稿。";
    if (mode === "editor") updateView();
  }

  function clearFilters() {
    filters.book = filters.topic = filters.status = filters.conflict = filters.code = "";
    bookSelect.value = "";
    statusSelect.value = "";
    conflictSelect.value = "";
    codeInput.value = "";
    syncTopicOptions();
    updateView();
  }

  function downloadJson(payload, filename) {
    const blob = new Blob([typeof payload === "string" ? payload : JSON.stringify(payload, null, 2) + "\n"], {
      type: "application/json",
    });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  get("mode-editor").onclick = () => {
    mode = "editor";
    updateView();
  };
  get("mode-summary").onclick = () => {
    mode = "summary";
    updateView();
  };

  reviewerTagInput.addEventListener("input", () => {
    draft.reviewerTag = reviewerTagInput.value.trim();
    refreshLiveDraftViews();
  });

  get("export-draft").onclick = () => {
    draft.reviewerTag = reviewerTagInput.value.trim();
    const error = validateLedgerData(draft, materials);
    if (error === "reviewerTag") {
      get("editor-status").textContent = "请先填写匿名审校标签（1–" + limits.reviewerTag + " 字，不含控制字符，勿填姓名/邮箱）。";
      reviewerTagInput.focus();
      return;
    }
    if (error) {
      get("editor-status").textContent = "导出校验失败：" + (IMPORT_ERRORS[error] || error);
      return;
    }
    const text = serializeLedger(draft, materials);
    downloadJson(text, "review-ledger" + safeDownloadTag(draft.reviewerTag) + ".json");
    get("editor-status").textContent = "已导出匿名审校 JSON（标签：" + draft.reviewerTag + "）。";
  };

  get("import-draft").onclick = () => get("draft-file").click();
  get("draft-file").onchange = async () => {
    const input = get("draft-file");
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    get("editor-status").textContent = "正在校验单份审校 JSON…";
    const result = await readLedgerFile(file, materials);
    if (result.error) {
      get("editor-status").textContent = "载入失败：" + (IMPORT_ERRORS[result.error] || result.error);
      return;
    }
    draft = result.data;
    reviewerTagInput.value = draft.reviewerTag;
    draftReport = aggregateLedgers([draft], materials);
    get("editor-status").textContent = "已载入单份匿名记录（标签：" + draft.reviewerTag + "，已审 " +
      draftReport.totals.reviewed + " / " + draftReport.totals.partsTotal + " 部分）。";
    updateView();
  };

  get("reset-draft").onclick = () => {
    resetDraft();
    reviewerTagInput.focus();
  };

  get("choose-batch").onclick = () => get("batch-files").click();
  get("batch-files").onchange = async () => {
    const input = get("batch-files");
    if (!input.files?.length) return;
    const files = Array.from(input.files);
    clearBatch();
    get("clear-batch").hidden = false;
    get("batch-status").textContent = "正在本机校验并汇总…";
    pendingRead = new AbortController();
    const { signal } = pendingRead;
    try {
      const report = await summarizeLedgers(files, materials, signal);
      if (signal.aborted) return;
      pendingRead = null;
      batchReport = report;
      const { selected, included, duplicates, rejected } = report.files;
      get("batch-status").textContent = included
        ? "汇总完成：共纳入 " + included + " 份（含分歧 " + report.summary.totals.conflictItems + " 题）。"
        : "本批没有有效记录可汇总，请检查下方拒绝原因。";

      const countsFrag = document.createDocumentFragment();
      for (const [label, value] of [["已选", selected], ["纳入", included], ["重复", duplicates], ["拒绝", rejected]]) {
        const box = el("div");
        box.append(el("dt", "", label), el("dd", "", String(value)));
        countsFrag.append(box);
      }
      get("batch-counts").replaceChildren(countsFrag);

      const issuesFrag = document.createDocumentFragment();
      for (const [code, count] of Object.entries(report.issues)) {
        issuesFrag.append(el("li", "", (IMPORT_ERRORS[code] || code) + " · " + count + " 份"));
      }
      get("batch-issues").replaceChildren(issuesFrag);
      get("batch-tags").textContent = included
        ? "纳入文件的匿名标签（仅作文件标记，不推断人数或身份）：" + report.reviewerTags.join("、")
        : "";
      get("batch-feedback").hidden = false;
      get("export-summary").hidden = !included;
      updateView();
    } catch (error) {
      if (signal.aborted) return;
      clearBatch();
      get("clear-batch").hidden = false;
      get("batch-status").textContent = error.message === "files"
        ? "超过 " + limits.files + " 份上限，本批未读取，请减少文件数。"
        : error.message === "total"
          ? "合计超过 16 MiB 上限，本批未读取，请减少文件体积。"
          : "本机汇总失败，请确认使用支持 Web Crypto 的新版浏览器。";
      updateView();
    }
  };

  get("export-summary").onclick = () => {
    if (!batchReport?.files.included) return;
    downloadJson(batchReport, "review-ledger-summary.json");
    get("batch-status").textContent = "已下载汇总 JSON（含总览、分书/主题统计及逐题分歧与批注）。";
  };

  get("clear-batch").onclick = () => {
    clearBatch();
    get("batch-status").textContent = "已清空汇总结果。";
    get("choose-batch").focus();
    updateView();
  };

  bookSelect.addEventListener("change", () => {
    filters.book = bookSelect.value;
    syncTopicOptions();
    updateView();
  });
  topicSelect.addEventListener("change", () => {
    filters.topic = topicSelect.value;
    updateView();
  });
  statusSelect.addEventListener("change", () => {
    filters.status = statusSelect.value;
    updateView();
  });
  conflictSelect.addEventListener("change", () => {
    filters.conflict = conflictSelect.value;
    updateView();
  });
  codeInput.addEventListener("input", () => {
    filters.code = codeInput.value;
    updateView();
  });
  get("clear-filters").addEventListener("click", clearFilters);
  get("print").addEventListener("click", () => window.print());
  get("back").addEventListener("click", () => {
    bookSelect.focus();
    window.scrollTo(0, 0);
  });

  window.addEventListener("pagehide", () => {
    clearBatch();
    resetDraft();
    get("editor-status").textContent = "";
    get("batch-status").textContent = "";
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      mode = "editor";
      clearBatch();
      resetDraft();
      get("editor-status").textContent = "";
      get("batch-status").textContent = "";
      clearFilters();
    }
  });

  // Expose helper count check only via itemByCode lookup sanity if needed; keep clean UI init.
  void itemByCode;
  syncTopicOptions();
  updateView();
}
