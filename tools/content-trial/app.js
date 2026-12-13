export function startTrial(materials, api) {
  const { createPlan, blankResponse, choose, summarize, resultFile } = api;
  const app = document.getElementById("app");
  const get = id => document.getElementById(id);
  const on = (id, fn) => get(id).addEventListener("click", fn);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
  let session;
  let current = 0;

  function display(html) {
    app.innerHTML = html + (session ? `
      <dialog id="dialog" aria-labelledby="clear-heading">
        <h2 id="clear-heading">清空本次记录？</h2>
        <p>本次选择和意见将从页面清除，已下载的文件会保留。</p>
        <div class="row"><button id="cancel" autofocus>保留记录</button><button id="confirm" class="primary">确认清空</button></div>
      </dialog>` : "");
    if (session) {
      on("clear", () => get("dialog").showModal());
      on("cancel", () => get("dialog").close());
      on("confirm", () => { get("dialog").close(); home(); });
    }
    const heading = app.querySelector("h1");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function home() {
    session = null;
    current = 0;
    display(`
      <section class="sheet">
        <div class="intro">
          <div>
            <p class="kicker">11 个词　/　2 轮　/　22 题</p>
            <h1>一句话，几种理解？</h1>
            <p>试试只凭语境能猜出什么，再看目标词和四个选项。两种写法会分开出现，结束后再一起揭晓。</p>
          </div>
          <svg class="sea" viewBox="0 0 250 165" aria-hidden="true">
            <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse">
              <path d="M-1 1L1 -1M0 6L6 0M5 7L7 5" stroke="#d28d43" stroke-width="1"/>
            </pattern></defs>
            <circle cx="167" cy="64" r="53" fill="#ffcf85"/>
            <path d="M63 45q9-4 15 4 4-10 14-10m-53 27q7-3 13 3 2-7 10-8" fill="none" stroke="#175345" stroke-width="2.5"/>
            <path fill="#8bc5b1" d="M34 119q30-37 78-23l65 8q33-35 65 15z"/>
            <path fill="#428672" d="M10 118q38-6 69-22t73 10q60-15 92 12z"/>
            <path d="M135 24v96" stroke="#133f3a" stroke-width="3"/>
            <path d="M135 26l-21 7 21 5" fill="#ce542f"/>
            <path d="M130 39L78 109h52z" fill="#fffef6" stroke="#174c41" stroke-width="2"/>
            <path d="M140 55l38 54h-38z" fill="#fff3d6" stroke="#174c41" stroke-width="2"/>
            <path d="M144 68l26 37h-26z" fill="url(#hatch)"/>
            <path d="M67 114h128l-20 16H90z" fill="#153e38"/>
            <path d="M20 126q13 6 26 0t26 0 26 0 26 0 26 0 26 0 26 0 26 0M36 136q13 6 26 0t26 0 26 0 26 0 26 0 26 0 26 0M70 147q13 6 26 0t26 0 26 0 26 0" stroke="#24775f" stroke-width="3" fill="none" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="body">
          <h2>开始前</h2>
          <p>每题可选一项。如果两项都说得通，请同时选中并写下理由。也可以标记「无法判断」或跳过。</p>
          <p class="hint">第二轮可能受第一轮的练习影响。请按当下判断作答，尽量注明你依据的句中线索。</p>
          <form id="setup" autocomplete="off">
            <div class="settings">
              <fieldset><legend>记录用途</legend>
                <div class="switch">
                  <label><input type="radio" name="mode" value="demo" checked>演示测试</label>
                  <label><input type="radio" name="mode" value="review">人工意见</label>
                </div>
              </fieldset>
              <div>
                <label class="label" for="seed">随机种子</label>
                <div class="row seed">
                  <input id="seed" inputmode="numeric" required pattern="[0-9]{1,10}" value="${randomSeed()}" aria-describedby="seed-help">
                  <button type="button" id="change">换一组</button>
                </div>
              </div>
            </div>
            <p class="small" id="seed-help">相同数字可复现题序和选项顺序。请勿在种子或意见中填写个人信息。</p>
            <button type="submit" class="primary wide">开始试做 <span aria-hidden="true">→</span></button>
          </form>
        </div>
      </section>`);
    const seed = get("seed");
    on("change", () => {
      seed.value = String(randomSeed());
      seed.setCustomValidity("");
    });
    seed.oninput = () => seed.setCustomValidity("");
    get("setup").onsubmit = event => {
      event.preventDefault();
      if (Number(seed.value) > 0xffffffff) {
        seed.setCustomValidity("请填写 0 到 4294967295 之间的整数。");
        seed.reportValidity();
        return;
      }
      const plan = createPlan(Number(seed.value), materials);
      session = {
        mode: new FormData(event.target).get("mode"), seed: Number(seed.value),
        materialsSha256: materials.materialsSha256, plan, responses: plan.map(blankResponse),
      };
      question();
    };
  }

  function modeLabel() {
    return session.mode === "demo" ? "演示测试" : "人工意见（自选标记）";
  }

  function question() {
    const { plan, responses } = session;
    const { draft, masked, options, round } = plan[current];
    const response = responses[current];
    // Keep the source spelling, including sentence-initial capitals like “Rinse”.
    const start = masked.indexOf("______");
    const target = draft.context.slice(start, start + draft.word.length);
    const full = escape(masked).replace("______", `<mark>${escape(target)}</mark>`);
    const last = current === plan.length - 1;
    const shown = response.opened;
    const choices = shown ? `
      <div class="choices" role="group" aria-label="词义选项">
        ${options.map((value, i) => `<button data-choice="${i}" aria-pressed="false">
          <kbd>${i + 1}</kbd>${escape(value)}<span aria-hidden="true">✓</span></button>`).join("")}
      </div>
      <div class="row feedback">
        <button id="unsure" aria-pressed="false">无法判断</button>
        <span id="message" class="small" role="status"></span>
      </div>
      <div class="notes">
        <label>语境线索 <span>选填</span>
          <textarea id="clue" maxlength="180" rows="2" autocomplete="off" placeholder="哪些词句帮助了你？" aria-label="语境线索"></textarea>
        </label>
        <label>简短意见 <span>选填</span>
          <textarea id="opinion" maxlength="400" rows="2" autocomplete="off" placeholder="哪些选项也说得通？为什么？" aria-label="简短意见"></textarea>
        </label>
      </div>` : `
      <label class="label" for="guess">你的补法 <span>选填</span></label>
      <input id="guess" maxlength="100" placeholder="写下想到的词或短语，可填多个" autocomplete="off">
      <p class="small">查看选项后会保留这次直觉判断，不能再修改。补法不计分。</p>`;

    display(`
      <section class="sheet body">
        <div class="row progress">
          <span class="kicker">第 ${round} 轮 <span>· ${modeLabel()}</span></span>
          <span class="number"><b>${current + 1}</b> / ${plan.length}</span>
        </div>
        <progress value="${current + 1}" max="${plan.length}" aria-label="当前题号"></progress>
        <h1>${shown ? "标出的词是什么意思？" : "空白处可以填什么？"}</h1>
        <blockquote lang="en">${shown ? full : escape(masked)}</blockquote>
        ${choices}
        <div class="actions">
          <button id="previous" ${current === 0 ? "disabled" : ""}>上一题</button>
          <button id="skip">跳过</button>
          <button id="next" class="primary">${shown ? (last ? "核对进度" : "下一题") : "查看单词和选项"} <span aria-hidden="true">→</span></button>
        </div>
      </section>
      <div class="row below">
        <button class="link" id="clear">清空重来</button>
        <span>${shown ? "数字键 1–4 选择，Enter 继续" : "每个词会在两轮中各出现一次"}</span>
        <button class="link" id="finish">提前结束</button>
      </div>`);
    for (const name of shown ? ["clue", "opinion"] : ["guess"]) {
      const field = get(name);
      field.value = response[name];
      field.oninput = () => { response[name] = field.value; };
    }
    function updateSelection(index) {
      const limit = index !== undefined && choose(response, index) === false;
      app.querySelectorAll("[data-choice]").forEach((button, i) => {
        button.setAttribute("aria-pressed", String(response.selected.includes(i)));
      });
      get("unsure").setAttribute("aria-pressed", String(response.status === "cannot-judge"));
      const status = response.status === "cannot-judge" ? "已标记无法判断" :
        response.status === "skipped" ? "已跳过，可重新选择" :
        ["可选一项，或选两项记录双解", "已选一项，可再选一项记录双解", "已记录双解，可再次点选取消"][response.selected.length];
      get("message").textContent = limit ? "最多选两项。请先取消其中一项。" : status;
    }
    if (shown) {
      updateSelection();
      app.querySelectorAll("[data-choice]").forEach((button, i) => {
        button.onclick = () => updateSelection(i);
      });
      on("unsure", () => updateSelection(null));
    }
    const advance = () => {
      if (last) check();
      else { current++; question(); }
    };
    on("previous", () => { current--; question(); });
    on("skip", () => {
      response.status = "skipped";
      response.selected = [];
      advance();
    });
    on("next", () => {
      if (!shown) {
        response.opened = true;
        question();
      } else if (response.status === "unanswered") {
        get("message").textContent = "请选择词义、标记无法判断或跳过。";
      } else advance();
    });
    on("finish", check);
  }

  function stats() {
    const { single, double, uncertain, skipped, unanswered } = summarize(session.responses);
    const fields = { 单选: single, 双解: double, 无法判断: uncertain, 跳过: skipped, 未作答: unanswered };
    return `<dl>${Object.entries(fields).map(([key, value]) =>
      `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
  }

  function check() {
    const { responses } = session;
    const recover = responses.findIndex(r => r.status === "unanswered" || r.status === "skipped");
    const anyAnswer = responses.some(r => r.status === "answered" || r.status === "cannot-judge");
    display(`<section class="sheet body">
      <p class="kicker">${modeLabel()} · 种子 ${session.seed}</p>
      <h1>揭晓前，核对进度</h1>
      ${stats()}
      <p>${anyAnswer ? "揭晓后，本轮选择和意见将锁定。未作答和跳过的题目会单独列出。" :
        "请至少作答一题或标记一次无法判断，再揭晓结果。"}</p>
      <div class="actions">
        <button id="back">继续试做</button>
        ${recover >= 0 ? '<button id="recover">回到漏答题</button>' : ""}
        <button id="reveal" class="primary" ${anyAnswer ? "" : "disabled"}>揭晓结果与理由</button>
      </div>
      <button class="link" id="clear">清空重来</button>
    </section>`);
    on("back", question);
    if (recover >= 0) on("recover", () => { current = recover; question(); });
    on("reveal", results);
  }

  function versionSummary(code, version) {
    const i = session.plan.findIndex(p => p.code === code && p.version === version);
    const { draft, round, options } = session.plan[i];
    const { status, selected, guess, clue, opinion } = session.responses[i];
    const chosen = selected.map(index => options[index]);
    const match = chosen.includes(draft.meaning);
    const answer = status === "answered"
      ? (chosen.length === 2 ? "双解 · " : "") + chosen.join("、") + (match ? "（含目标义）" : "（未含目标义）")
      : { "cannot-judge": "无法判断", skipped: "跳过", unanswered: "未作答" }[status];
    const comments = [["补法", guess], ["线索", clue], ["意见", opinion]].filter(([, value]) => value);
    return `<article>
      <h3>${version === "original" ? "原题" : "建议稿"} <small>第 ${round} 轮 · 第 ${i + 1} 题</small></h3>
      <p lang="en">${escape(draft.context)}</p>
      <p>选项　${options.map(escape).join(" / ")}</p>
      <p><b>你的判断</b>　${escape(answer)}</p>
      ${comments.map(([label, text]) => `<p class="note"><b>${label}</b>　${escape(text)}</p>`).join("")}
      <p class="answer"><b>目标义　${escape(draft.meaning)}</b><br>${escape(draft.explanation)}</p>
    </article>`;
  }

  function results() {
    display(`<section class="sheet body">
      <p class="kicker">${modeLabel()} · 种子 ${session.seed}</p>
      <h1>逐题对照</h1>
      <p>${session.mode === "demo" ? "本次为演示测试，请与人工意见分开保存。" : "本次为个人试做记录，未经过专业审校。"}
        第二轮可能有练习效应。程序只比对目标义，其他选项是否合理还需独立复核。</p>
      ${stats()}
      <label class="opt"><input type="checkbox" id="notes">附上补法、线索和意见（请先移除个人信息）</label>
      <div class="row exports">
        <button class="primary" id="export">导出匿名 JSON</button>
        <button id="clear">清空并重新开始</button>
      </div>
      <div class="results">${materials.pairs.map(({ code, reason, original }, i) =>
        `<details ${i === 0 ? "open" : ""}>
          <summary>${code}　<span lang="en">${escape(original.draft.word)}</span></summary>
          <div class="pair">${versionSummary(code, "original")}${versionSummary(code, "proposed")}</div>
          <p class="reason"><b>候选编写理由 · 待审</b><br>${escape(reason)}</p>
        </details>`).join("")}
      </div>
    </section>`);
    on("export", () => {
      const payload = resultFile(session, get("notes").checked);
      const link = document.createElement("a");
      const file = new Blob([JSON.stringify(payload, null, 2) + "\n"], { type: "application/json" });
      const url = URL.createObjectURL(file);
      link.href = url;
      link.download = `content-trial-${session.mode}-${session.seed}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  document.addEventListener("keydown", event => {
    if (!get("next") || get("dialog").open || event.isComposing || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.target.closest("input, textarea, dialog, [contenteditable]")) return;
    if (/^[1-4]$/.test(event.key)) {
      const option = app.querySelector(`[data-choice="${Number(event.key) - 1}"]`);
      if (option) {
        event.preventDefault();
        option.click();
        get("next").focus({ preventScroll: true });
      }
    } else if (event.key === "Enter" && !event.target.closest("button")) {
      event.preventDefault();
      get("next").click();
    }
  });
  window.addEventListener("pagehide", home);
  home();
}
