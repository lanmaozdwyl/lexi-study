(function runContentTrial() {
  "use strict";

  const app = document.getElementById("app");
  const data = JSON.parse(document.getElementById("trial-data").textContent);
  const { createPlan } = window.ContentTrialCore;
  const state = {
    screen: "start",
    seed: "",
    plan: null,
    index: 0,
    responses: new Map(),
    draft: null,
  };

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);

  function makeSeed() {
    return "trial-" + Math.random().toString(36).slice(2, 8);
  }

  function openTrial(seed) {
    state.seed = seed.trim() || makeSeed();
    state.plan = createPlan(state.seed, data);
    state.index = 0;
    state.responses.clear();
    state.draft = null;
    state.screen = "trial";
    renderQuestion();
  }

  function responseCounts() {
    let answered = 0;
    let skipped = 0;
    let uncertain = 0;
    let doubles = 0;
    for (const response of state.responses.values()) {
      if (response.status === "answered") {
        answered += 1;
        if (response.selectedIndexes.length === 2) doubles += 1;
      } else if (response.status === "cannot-judge") {
        answered += 1;
        uncertain += 1;
      } else if (response.status === "skipped") {
        skipped += 1;
      }
    }
    return { answered, skipped, uncertain, doubles };
  }

  function loadDraft(item) {
    const saved = state.responses.get(item.id);
    state.draft = saved ? {
      itemId: item.id,
      selectedIndexes: [...saved.selectedIndexes],
      status: saved.status,
      clue: saved.clue,
      opinion: saved.opinion,
    } : { itemId: item.id, selectedIndexes: [], status: "unanswered", clue: "", opinion: "" };
  }

  function captureTextFields() {
    if (!state.draft) return;
    state.draft.clue = document.getElementById("clue")?.value ?? state.draft.clue;
    state.draft.opinion = document.getElementById("opinion")?.value ?? state.draft.opinion;
  }

  function storeCurrent() {
    const item = state.plan.items[state.index];
    captureTextFields();
    if (state.draft.status === "cannot-judge" || state.draft.selectedIndexes.length > 0 || state.draft.clue.trim() || state.draft.opinion.trim()) {
      state.responses.set(item.id, {
        status: state.draft.status === "cannot-judge" ? "cannot-judge" : state.draft.selectedIndexes.length ? "answered" : "unanswered",
        selectedIndexes: [...state.draft.selectedIndexes],
        clue: state.draft.clue.trim(),
        opinion: state.draft.opinion.trim(),
      });
    } else {
      state.responses.delete(item.id);
    }
  }

  function setOption(index) {
    if (!state.draft) state.draft = { selectedIndexes: [], status: "unanswered", clue: "", opinion: "" };
    if (state.draft.status === "cannot-judge") state.draft.status = "unanswered";
    const selected = state.draft.selectedIndexes;
    const existing = selected.indexOf(index);
    if (existing >= 0) selected.splice(existing, 1);
    else if (selected.length < 2) selected.push(index);
    else return false;
    state.draft.status = selected.length ? "answered" : "unanswered";
    return true;
  }

  function renderStart() {
    state.screen = "start";
    app.innerHTML = `
      <section class="panel" aria-labelledby="start-title">
        <p class="eyebrow">11 道候选 · 22 次独立试做</p>
        <h2 id="start-title">先看语境，再选词义</h2>
        <p class="lead">每道候选会以两个版本分别出现。作答时不显示版本名称、正确标记或编写理由，完成后再集中揭晓。</p>
        <p class="notice">后出现的版本会受到前一次作答的练习影响。结果只按现有目标释义进行程序比对，不能代替真实学习者反馈或专业审校。</p>
        <p>可选择一个答案，也可选择两个答案并记录双解意见。无法判断的题目可以单独标记。语境线索和题面意见均为可选内容。</p>
        <form class="seed-form" id="seed-form">
          <label class="field-label" for="seed">试做种子
            <input id="seed" name="seed" maxlength="80" autocomplete="off" placeholder="留空时自动生成">
          </label>
          <button class="primary" type="submit">开始试做</button>
        </form>
        <p class="subtle">填写同一个种子会复现题目和选项顺序。种子只用于排列，不用作身份标识。</p>
      </section>`;
    document.getElementById("seed-form").addEventListener("submit", event => {
      event.preventDefault();
      openTrial(document.getElementById("seed").value);
    });
  }

  function optionMarkup(item, index) {
    const selected = state.draft.selectedIndexes.includes(index);
    return `<button class="choice" type="button" data-option="${index}" aria-pressed="${selected}">
      <span class="choice-number" aria-hidden="true">${index + 1}</span><span>${escapeHtml(item.options[index])}</span>
    </button>`;
  }

  function updateCounters() {
    for (const [field, max] of [["clue", 180], ["opinion", 400]]) {
      const input = document.getElementById(field);
      const counter = document.getElementById(field + "-counter");
      if (input && counter) counter.textContent = `${input.value.length}/${max}`;
    }
  }

  function renderQuestion(keepDraft = false) {
    const item = state.plan.items[state.index];
    if (!keepDraft || state.draft?.itemId !== item.id) loadDraft(item);
    const counts = responseCounts();
    app.innerHTML = `
      <section class="panel trial-panel" aria-labelledby="question-title">
        <div class="progress-line">
          <span class="round-label">第 ${item.round} 轮</span>
          <progress value="${state.index + 1}" max="${state.plan.items.length}" aria-label="试做进度"></progress>
          <span>${state.index + 1} / ${state.plan.items.length}</span>
        </div>
        <h2 class="question-title" id="question-title">根据语境选择合适的词义</h2>
        <p class="target-word" lang="en">${escapeHtml(item.word)}</p>
        <blockquote lang="en">${escapeHtml(item.context)}</blockquote>
        <div class="choices" aria-label="词义选项">${item.options.map((_, index) => optionMarkup(item, index)).join("")}</div>
        <p class="selection-note" id="selection-note">已选 ${state.draft.selectedIndexes.length} 项，可选一项作答，或选两项记录双解。</p>
        <div class="uncertain"><button type="button" id="cannot-judge" aria-pressed="${state.draft.status === "cannot-judge"}">无法判断</button><span>无法判断会单独记录，不参与对错统计。</span></div>
        <div class="opinion-grid">
          <label class="field-label" for="clue">你注意到的语境线索
            <textarea id="clue" maxlength="180" placeholder="例如，句中哪个动作或信息帮助你判断？">${escapeHtml(state.draft.clue)}</textarea>
            <span class="counter" id="clue-counter">0/180</span>
          </label>
          <label class="field-label" for="opinion">对题面或语境的意见
            <textarea id="opinion" maxlength="400" placeholder="可记录另一种合理解释或改写建议。请勿填写姓名或联系方式。">${escapeHtml(state.draft.opinion)}</textarea>
            <span class="counter" id="opinion-counter">0/400</span>
          </label>
        </div>
        <div class="nav-row">
          <button type="button" id="previous" ${state.index === 0 ? "disabled" : ""}>上一题</button>
          <button type="button" id="skip">跳过本题</button>
          <span class="spacer"></span>
          <span class="subtle">已记录 ${counts.answered} 题</span>
          <button type="button" class="primary" id="next">${state.index === state.plan.items.length - 1 ? "提交并完成试做" : "确认并继续"}</button>
          <button type="button" class="finish-link" id="finish-early">结束并揭晓</button>
        </div>
      </section>
      <dialog id="finish-dialog" aria-labelledby="finish-title">
        <h2 id="finish-title">结束本次试做？</h2>
        <p>已记录 ${counts.answered} 题，当前题目和其余未答题目会按现有状态保留。结束后将揭晓题号、版本与编写理由。</p>
        <div class="nav-row"><button type="button" id="keep-going">继续试做</button><button type="button" class="primary" id="confirm-finish">结束并查看结果</button></div>
      </dialog>`;
    updateCounters();

    for (const button of app.querySelectorAll("[data-option]")) {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.option);
        if (state.draft.selectedIndexes.length === 2 && !state.draft.selectedIndexes.includes(index)) {
          document.getElementById("selection-note").textContent = "最多选择两个词义，用于记录双解意见。";
          return;
        }
        captureTextFields();
        setOption(index);
        renderQuestion(true);
        document.querySelector(`[data-option="${index}"]`)?.focus();
      });
    }

    document.getElementById("cannot-judge").addEventListener("click", () => {
      captureTextFields();
      if (state.draft.status === "cannot-judge") {
        state.draft.status = "unanswered";
      } else {
        state.draft.status = "cannot-judge";
        state.draft.selectedIndexes = [];
      }
      renderQuestion(true);
      document.getElementById("cannot-judge").focus();
    });

    for (const field of ["clue", "opinion"]) {
      document.getElementById(field).addEventListener("input", event => {
        state.draft[field] = event.currentTarget.value;
        updateCounters();
      });
    }

    document.getElementById("next").addEventListener("click", () => {
      const valid = state.draft.status === "cannot-judge" || state.draft.selectedIndexes.length > 0;
      if (!valid) {
        document.getElementById("selection-note").textContent = "请先选择词义、标记无法判断，或跳过本题。";
        return;
      }
      storeCurrent();
      advance();
    });
    document.getElementById("skip").addEventListener("click", () => {
      captureTextFields();
      state.responses.set(item.id, {
        status: "skipped", selectedIndexes: [], clue: state.draft.clue.trim(), opinion: state.draft.opinion.trim(),
      });
      advance();
    });
    document.getElementById("previous").addEventListener("click", () => {
      if (state.index === 0) return;
      storeCurrent();
      state.index -= 1;
      renderQuestion();
      app.focus();
    });
    document.getElementById("finish-early").addEventListener("click", () => {
      document.getElementById("finish-dialog").showModal();
    });
    document.getElementById("keep-going").addEventListener("click", () => document.getElementById("finish-dialog").close());
    document.getElementById("confirm-finish").addEventListener("click", () => {
      storeCurrent();
      document.getElementById("finish-dialog").close();
      showReady();
    });
    app.focus();
  }

  function advance() {
    if (state.index + 1 >= state.plan.items.length) showReady();
    else {
      state.index += 1;
      renderQuestion();
      app.focus();
    }
  }

  function showReady() {
    state.screen = "ready";
    const counts = responseCounts();
    const notRecorded = state.plan.items.length - counts.answered - counts.skipped;
    app.innerHTML = `
      <section class="panel" aria-labelledby="ready-title">
        <p class="eyebrow">试做种子 · ${escapeHtml(state.seed)}</p>
        <h2 id="ready-title">已完成当前试做</h2>
        <p class="lead">现在可以统一查看候选编号、两个版本和作者提供的理由。所有结果只作为这次本地试做的记录。</p>
        <div class="summary-grid">
          <div class="summary-tile"><strong>${counts.answered}</strong><span>已作答或无法判断</span></div>
          <div class="summary-tile"><strong>${counts.skipped + notRecorded}</strong><span>跳过或尚未作答</span></div>
          <div class="summary-tile"><strong>${counts.doubles}</strong><span>双解记录</span></div>
        </div>
        <p class="notice">揭晓后显示的程序比对只检查是否选中当前目标释义。它不会判断另一选项在句子里是否也说得通。</p>
        <div class="nav-row"><button type="button" id="review-last">返回试做</button><span class="spacer"></span><button type="button" class="primary" id="reveal">揭晓结果与理由</button></div>
      </section>`;
    document.getElementById("review-last").addEventListener("click", () => {
      renderQuestion();
      app.focus();
    });
    document.getElementById("reveal").addEventListener("click", renderResults);
  }

  function responseDescription(item, key) {
    const response = state.responses.get(item.id);
    if (!response || response.status === "skipped") return { label: "未作答", selected: [], comparison: "没有程序比对结果。" };
    if (response.status === "cannot-judge") return { label: "无法判断", selected: [], comparison: "没有程序比对结果。" };
    const selected = response.selectedIndexes.map(index => item.options[index]);
    const includesTarget = selected.includes(key.meaning);
    if (selected.length === 2) {
      return {
        label: "记录双解",
        selected,
        comparison: includesTarget ? "两个选择中包含当前目标释义。" : "所选内容与当前目标释义不一致。",
      };
    }
    return {
      label: includesTarget ? "符合当前目标释义" : "未选中当前目标释义",
      selected,
      comparison: includesTarget ? "所选词义与当前目标释义文字相同。" : "所选词义与当前目标释义文字不同。",
    };
  }

  function renderVersion(item, key, label) {
    const response = state.responses.get(item.id);
    const result = responseDescription(item, key);
    const notes = response && (response.clue || response.opinion) ? `
      <p class="result-meta"><strong>语境线索</strong></p><p class="result-notes">${escapeHtml(response.clue || "未填写")}</p>
      <p class="result-meta"><strong>题面意见</strong></p><p class="result-notes">${escapeHtml(response.opinion || "未填写")}</p>` : `<p class="result-meta">未记录语境线索或题面意见。</p>`;
    return `<section class="result-version">
      <h4>${label}</h4>
      <blockquote lang="en">${escapeHtml(item.context)}</blockquote>
      <p class="result-meta">作答状态为 ${result.label}</p>
      <p><strong>所选词义</strong> ${result.selected.length ? result.selected.map(escapeHtml).join("、") : "未选择"}</p>
      <p class="result-meta">${result.comparison} 程序仅按当前目标释义比对，不判断语境内的其他解读。</p>
      ${notes}
      <p class="key-answer"><strong>当前目标释义</strong> ${escapeHtml(key.meaning)}<br><strong>当前解析</strong> ${escapeHtml(key.explanation)}</p>
    </section>`;
  }

  function renderResults() {
    state.screen = "results";
    const groups = new Map();
    for (const item of state.plan.items) {
      const key = data.reveal[item.id];
      if (!groups.has(key.code)) groups.set(key.code, {});
      groups.get(key.code)[key.version] = { item, key };
    }
    const orderedCodes = [...groups.keys()].sort((left, right) => {
      const book = left[0].localeCompare(right[0]);
      return book || Number(left.slice(1)) - Number(right.slice(1));
    });
    const counts = responseCounts();
    app.innerHTML = `
      <section class="panel" aria-labelledby="results-title">
        <p class="eyebrow">试做种子 · ${escapeHtml(state.seed)}</p>
        <h2 id="results-title">本次试做记录</h2>
        <p class="result-intro">后出现的版本受到前次作答的练习影响。程序比对只按当前目标释义进行，不代表候选通过审校。</p>
        <div class="summary-grid">
          <div class="summary-tile"><strong>${counts.answered}</strong><span>已作答或无法判断</span></div>
          <div class="summary-tile"><strong>${counts.doubles}</strong><span>双解记录</span></div>
          <div class="summary-tile"><strong>${counts.skipped}</strong><span>跳过题目</span></div>
        </div>
        <p class="notice">“候选编写理由”来自候选稿，不是教师或其他审阅者的结论。请结合真实人工意见复核。</p>
        <div id="results-list">${orderedCodes.map(code => {
          const versions = groups.get(code);
          const first = versions.original || versions.proposed;
          return `<details class="result-item" open><summary>${code} · ${escapeHtml(first.item.word)}</summary>
            <div class="result-body">
              ${versions.original ? renderVersion(versions.original.item, versions.original.key, "原题") : ""}
              ${versions.proposed ? renderVersion(versions.proposed.item, versions.proposed.key, "建议稿") : ""}
              <p class="author-reason"><strong>候选编写理由（作者自述，待独立审核）</strong><br>${escapeHtml(first.key.reason)}</p>
            </div>
          </details>`;
        }).join("")}</div>
        <div class="result-actions"><button type="button" class="primary" id="export">导出匿名 JSON</button><button type="button" id="clear">清空并重新开始</button></div>
      </section>
      <dialog id="clear-dialog" aria-labelledby="clear-title">
        <h2 id="clear-title">清除本次试做？</h2>
        <p>清除后，当前页面内存中的选择和意见都会丢弃。</p>
        <div class="nav-row"><button type="button" id="keep-results">返回结果</button><button type="button" class="primary" id="confirm-clear">清空并重新开始</button></div>
      </dialog>`;
    document.getElementById("export").addEventListener("click", exportResults);
    document.getElementById("clear").addEventListener("click", () => document.getElementById("clear-dialog").showModal());
    document.getElementById("keep-results").addEventListener("click", () => document.getElementById("clear-dialog").close());
    document.getElementById("confirm-clear").addEventListener("click", () => {
      const seed = state.seed;
      document.getElementById("clear-dialog").close();
      state.responses.clear();
      state.index = 0;
      state.plan = null;
      state.draft = null;
      state.screen = "start";
      renderStart();
      const input = document.getElementById("seed");
      input.value = seed;
      input.focus();
    });
  }

  function exportResults() {
    const answers = state.plan.items.map(item => {
      const key = data.reveal[item.id];
      const response = state.responses.get(item.id);
      const selectedAnswers = response?.status === "answered"
        ? response.selectedIndexes.map(index => item.options[index]) : [];
      const targetIncluded = selectedAnswers.includes(key.meaning);
      return {
        code: key.code,
        version: key.version,
        word: item.word,
        context: item.context,
        status: response?.status ?? "unanswered",
        selectedAnswers,
        targetIncluded: response?.status === "answered" ? targetIncluded : null,
        clue: response?.clue ?? "",
        opinion: response?.opinion ?? "",
      };
    });
    const payload = {
      format: "lexi-content-trial-results",
      schemaVersion: 1,
      seed: state.seed,
      responses: answers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "content-trial-results.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener("keydown", event => {
    if (state.screen !== "trial") return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
    if (/^[1-4]$/.test(event.key)) {
      const index = Number(event.key) - 1;
      if (setOption(index)) {
        renderQuestion(true);
        app.focus();
      } else {
        const note = document.getElementById("selection-note");
        if (note) note.textContent = "最多选择两个词义，用于记录双解意见。";
      }
    } else if (event.key === "Enter" && (target === document.body || target === app)) {
      event.preventDefault();
      document.getElementById("next")?.click();
    }
  });

  renderStart();
})();
