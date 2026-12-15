function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

const rows = [
  ["计划题次", "planned"], ["已选题次", "selected"],
  ["双选", "double", "selected"], ["未命中", "miss", "selected"],
  ["无法判断", "uncertain", "planned"], ["跳过", "skipped", "planned"],
  ["未作答", "unanswered", "planned"], ["单选命中", "singleHit", "single"],
  ["双选含目标", "doubleHit", "double"],
];

function table(code, pair, round) {
  const grid = document.createElement("table");
  grid.createCaption().textContent = code + " · " + (round === "first" ? "首轮" : "复见");
  const head = grid.createTHead().insertRow();
  for (const label of ["统计项", "原题", "修订稿"]) {
    const column = element("th", label);
    column.scope = "col";
    head.append(column);
  }
  const body = grid.createTBody();
  for (const [label, key, base] of rows) {
    const row = body.insertRow();
    const title = element("th", label);
    title.scope = "row";
    row.append(title);
    for (const version of ["original", "proposed"]) {
      const value = pair[version][round];
      const td = row.insertCell();
      if (key === "planned" && !value.planned) {
        td.append(element("strong", "缺样本"));
      } else if (!base) {
        td.textContent = value[key];
      } else if (value[base]) {
        td.append(element("b", value[key]), element("span", " / " + value[base]));
      } else {
        td.textContent = "—";
        td.setAttribute("aria-label", "分母为零");
      }
    }
  }
  return grid;
}

function checklist(code, pair, index) {
  const item = document.createElement("article");
  const heading = element("h2", code);
  heading.tabIndex = -1;
  heading.append(element("span", "自选审阅　" + (index + 1) + " / 11"));
  const tables = document.createElement("div");
  tables.className = "tables";
  tables.append(table(code, pair, "first"), table(code, pair, "second"));
  const lines = document.createElement("div");
  lines.className = "lines";
  lines.append(element("p", "人工判断"), element("p", "纸面备注"));
  const back = element("button", "回到题号");
  back.onclick = () => document.getElementById("jump").children[index].focus();
  item.append(heading, tables, lines, back);
  return item;
}

const messages = {
  size: "文件超过 128 KiB。请选择一份汇总工具直接下载的文件。",
  read: "本机读取失败。请确认文件仍可在本机打开。",
  encoding: "文件不是有效的 UTF-8。请重新下载原汇总。",
  json: "无法解析 JSON。请重新下载完整汇总。",
  format: "汇总格式或字段不符。请选择匿名汇总，原始答卷和账号导出无法使用。",
  version: "仅支持第 1 版匿名汇总。请检查汇总工具版本。",
  materials: "材料摘要不匹配。请选择同一套 11 对语境的汇总。",
  empty: "没有可用记录。请先在汇总工具中纳入有效文件。",
  counts: "计数不一致或超出范围。请在汇总工具中重新生成文件。",
};

export function startPacket(codes, readSummary) {
  const get = id => document.getElementById(id);
  const input = get("file");
  const status = get("status");
  let pending;

  function clear() {
    pending?.abort();
    pending = null;
    input.value = "";
    for (const id of ["results", "clear", "print", "empty"]) get(id).hidden = true;
    for (const id of ["sample", "demo", "pairs", "jump", "status"]) get(id).replaceChildren();
    get("guide").hidden = false;
  }

  function display({ included, complete, partial, demoCount, items }) {
    get("sample").textContent = "自选审阅 " + included + " 份　完整 " + complete + " 份 · 部分 " + partial + " 份";
    get("demo").textContent = "演示组 " + demoCount + " 份，未计入清单";
    get("empty").hidden = included !== 0;
    codes.forEach((code, i) => {
      const item = checklist(code, items[code], i);
      const jump = element("button", code);
      jump.onclick = () => {
        item.querySelector("h2").focus({ preventScroll: true });
        item.scrollIntoView({ block: "start" });
      };
      get("jump").append(jump);
      get("pairs").append(item);
    });
    get("results").hidden = false;
    get("print").hidden = false;
    status.textContent = "已核对 11 对语境。请按题号查阅或打印清单。";
  }

  get("choose").onclick = () => {
    if (pending) clear();
    input.click();
  };
  input.onchange = async () => {
    if (!input.files.length) return;
    const [file] = input.files;
    const single = input.files.length === 1;
    clear();
    get("clear").hidden = false;
    if (!single) {
      status.textContent = "请只选择一份匿名汇总。";
      return;
    }
    status.textContent = "正在本机校验…";
    pending = new AbortController();
    const { signal } = pending;
    try {
      const packet = await readSummary(file, signal);
      if (signal.aborted) return;
      pending = null;
      get("guide").hidden = true;
      display(packet);
    } catch (error) {
      if (signal.aborted) return;
      clear();
      get("clear").hidden = false;
      status.textContent = Object.hasOwn(messages, error.message) ? messages[error.message] : messages.read;
    }
  };
  get("print").onclick = () => window.print();
  get("clear").onclick = () => {
    clear();
    status.textContent = "已清空本页数据。";
    get("choose").focus();
  };
  window.addEventListener("pagehide", clear);
  clear();
}
