const problems = {
  size: "单份超过 128 KiB", read: "本机读取失败", encoding: "无效 UTF-8", json: "JSON 损坏",
  format: "导出格式或字段不符", version: "不兼容的格式版本", materials: "不兼容的材料摘要",
  plan: "题号、版本、顺序或 22 条记录不符", options: "选项或顺序不符", answer: "作答状态、选择或命中标记不符",
  counts: "原分类计数矛盾", empty: "空文件或没有可揭晓的作答",
};

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function table(comparison, round, scope) {
  const grid = document.createElement("table");
  grid.createCaption().textContent = scope + " · " + (round === "first" ? "首次展示" : "第二次展示");
  const head = grid.createTHead().insertRow();
  for (const label of ["统计项", "原题", "建议稿"]) {
    const th = element("th", label);
    th.scope = "col";
    head.append(th);
  }
  const body = grid.createTBody();
  for (const [label, key, base] of [
    ["计划题次", "planned"], ["已选题次", "selected"],
    ["单选命中", "singleHit", "single"], ["双选含目标", "doubleHit", "double"],
    ["未命中", "miss", "selected"], ["无法判断", "uncertain", "planned"],
    ["跳过", "skipped", "planned"], ["未作答", "unanswered", "planned"],
  ]) {
    const row = body.insertRow();
    const title = element("th", label);
    title.scope = "row";
    row.append(title);
    for (const version of ["original", "proposed"]) {
      const counts = comparison[version][round];
      const cell = row.insertCell();
      if (!base) cell.textContent = counts[key];
      else if (counts[base]) cell.append(element("b", counts[key]), element("span", " / " + counts[base]));
      else {
        cell.textContent = "—";
        cell.setAttribute("aria-label", "分母为零");
      }
    }
  }
  return grid;
}

export function startSummary(materials, createPlan, summarizeBatch) {
  const get = id => document.getElementById(id);
  const input = get("files");
  const scope = get("scope");
  const modes = { demo: "演示", review: "自选审阅" };
  const status = get("status");
  for (const { code } of materials.pairs) scope.add(new Option(code, code));

  let report;
  let mode;
  let pending;
  function clear() {
    pending?.abort();
    pending = null;
    report = null;
    mode = null;
    input.value = "";
    scope.value = "";
    for (const id of ["feedback", "download", "clear", "results"]) get(id).hidden = true;
    for (const id of ["status", "files-count", "issues", "tables", "sample", "purpose", "demo", "review"]) {
      get(id).replaceChildren();
    }
    get("guide").hidden = false;
  }

  function showGroup(value) {
    mode = value;
    const group = report[mode];
    for (const [id, label] of Object.entries(modes)) {
      get(id).textContent = label + " · " + report[id].included + " 份";
      get(id).setAttribute("aria-pressed", String(id === mode));
    }
    get("sample").textContent = group.included
      ? "完整 " + group.complete + " 份　部分 " + group.partial + " 份　重复 " + group.duplicates + " 份"
      : "本批没有纳入" + modes[mode] + "记录。";
    get("purpose").textContent = mode === "demo"
      ? "演示仅用于试用流程。含跳过或未作答的文件计入部分记录。"
      : "审阅由导出者自行标记，无法核实身份或专业资质。含跳过或未作答的文件计入部分记录。";
    get("comparison").hidden = !group.included;
    const comparison = scope.value ? group.items[scope.value] : group.byVersion;
    const label = scope.value || "全部 11 对";
    get("tables").replaceChildren(table(comparison, "first", label), table(comparison, "second", label));
  }

  function display() {
    const { selected, included, duplicates, rejected } = report.files;
    status.textContent = included ? "本批汇总完成" : "本批没有可汇总的文件，请重新选择。";
    for (const [title, count] of Object.entries({ 已选: selected, 纳入: included, 重复: duplicates, 拒绝: rejected })) {
      const item = document.createElement("div");
      item.append(element("dt", title), element("dd", count));
      get("files-count").append(item);
    }
    for (const [issue, count] of Object.entries(report.issues)) {
      get("issues").append(element("li", problems[issue] + " · " + count + " 份"));
    }
    get("feedback").hidden = false;
    if (!included) return;
    get("results").hidden = false;
    get("download").hidden = false;
    showGroup(report.demo.included ? "demo" : "review");
  }

  get("choose").onclick = () => input.click();
  input.onchange = async () => {
    if (!input.files.length) return;
    const files = Array.from(input.files);
    clear();
    get("clear").hidden = false;
    get("guide").hidden = true;
    status.textContent = "正在本机校验文件…";
    pending = new AbortController();
    const { signal } = pending;
    try {
      const result = await summarizeBatch(files, materials, createPlan, signal);
      if (signal.aborted) return;
      report = result;
      display();
    } catch (error) {
      if (signal.aborted) return;
      clear();
      get("clear").hidden = false;
      status.textContent = error.message === "files" ? "超过 200 份，本批未读取。请减少文件数量。" :
        error.message === "total" ? "合计超过 8 MiB，本批未读取。请减少文件数量。" :
          "本机汇总失败。请用支持 Web Crypto 的新版 Chrome 重新打开。";
    }
  };
  for (const id of Object.keys(modes)) get(id).onclick = () => showGroup(id);
  scope.onchange = () => showGroup(mode);
  get("download").onclick = () => {
    if (!report?.files.included) return;
    const file = new Blob([JSON.stringify(report, null, 2) + "\n"], { type: "application/json" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(file);
    link.href = url;
    link.download = "trial-summary.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  get("clear").onclick = () => {
    clear();
    status.textContent = "已清空本页数据。";
    get("choose").focus();
  };
  window.addEventListener("pagehide", clear);
  clear();
}
