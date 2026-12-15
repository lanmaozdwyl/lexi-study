export function startChoiceReview(rows) {
  const find = selector => document.querySelector(selector);
  const book = find("#book");
  const topic = find("#topic");
  const code = find("#code");
  const print = find("#print");
  const back = find("#back");
  let answers = false;

  function card(row) {
    // Only the requested side is attached, including when printing with Cmd/Ctrl+P.
    const entry = find(answers ? "#key" : "#entry").content.firstElementChild.cloneNode(true);
    const field = selector => entry.querySelector(selector);
    field(".number").textContent = row.code;
    field(".origin").textContent = row.title + " · " + row.unit;
    field(".line").textContent = row.file + " · 第 " + row.line + " 行";
    field(answers ? "h2 span" : "h2").textContent = row.word;
    const labels = row.choices.map((text, i) => "ABCD"[i] + " · " + text);
    if (answers) {
      field(".answer").textContent = "正确项 " + labels[row.answer];
      field(".others").textContent = "干扰项　" + labels.filter((_, i) => i !== row.answer).join("　");
      field(".explanation").textContent = row.explanation;
    } else {
      const start = row.context.search(new RegExp("(?<![a-z])" + row.word + "(?![a-z])", "i"));
      const mark = document.createElement("mark");
      mark.textContent = row.context.slice(start, start + row.word.length);
      field(".context").append(row.context.slice(0, start), mark, row.context.slice(start + row.word.length));
      field(".prompt").textContent = row.prompt;
      for (const label of labels) {
        const item = document.createElement("li");
        item.textContent = label;
        field(".choices").append(item);
      }
    }
    return entry;
  }

  const books = new Map(rows.map(row => [row.code[0], row.title]));
  for (const [prefix, title] of books) book.add(new Option(prefix + " · " + title, prefix));

  function topics() {
    const previous = topic.value;
    const available = new Set(rows.filter(row => row.code.startsWith(book.value)).map(row => row.unit));
    topic.replaceChildren(new Option("全部主题", ""));
    for (const unit of available) topic.add(new Option(unit, unit));
    topic.value = available.has(previous) ? previous : "";
  }

  function ranges(selected) {
    const groups = [];
    for (const row of selected) {
      const last = groups.at(-1);
      if (last && last.end.file === row.file && last.end.line + 1 === row.line) last.end = row;
      else groups.push({ start: row.code, end: row });
    }
    return groups.map(({ start, end }) => start === end.code ? start : start + "–" + end.code).join(" / ");
  }

  function update() {
    const query = code.value.trim().toUpperCase().replace(/^([DSW]?)(\d)$/, (_, prefix, n) => prefix + "0" + n);
    const selected = rows.filter(row => row.code.startsWith(book.value) &&
      (!topic.value || row.unit === topic.value) &&
      (!query || [row.code, row.code[0], row.code.slice(1)].includes(query)));
    const count = selected.length;
    const scope = ranges(selected);
    const pageSize = answers ? 5 : 2;
    const numPages = Math.ceil(count / pageSize);
    const side = answers ? "答案核对页" : "题面";
    find("#questions").setAttribute("aria-pressed", String(!answers));
    find("#answers").setAttribute("aria-pressed", String(answers));
    find("#action").textContent = answers ? "打印答案核对页" : "打印题面";
    find("#count").textContent = count + " 题 · " + numPages + " 页";
    find("#range").textContent = scope || "无匹配题号";
    find(".empty").hidden = count > 0;
    back.hidden = count === 0;
    print.disabled = count === 0;
    const pages = document.createDocumentFragment();
    for (let i = 0; i < count; i += pageSize) {
      const sheet = document.createElement("div");
      sheet.className = "sheet";
      const title = document.createElement("div");
      title.className = "print-head";
      for (const text of ["词舟 · 选择题审校 · " + side, "打印范围 " + count + " 题 · " + scope,
        "第 " + (i / pageSize + 1) + " / " + numPages + " 页"]) {
        const item = document.createElement("span");
        item.textContent = text;
        title.append(item);
      }
      sheet.append(title, ...selected.slice(i, i + pageSize).map(card));
      pages.append(sheet);
    }
    find("#results").replaceChildren(pages);
  }

  function resetFilters() {
    book.value = topic.value = code.value = "";
    topics();
    update();
  }

  book.addEventListener("change", () => { topics(); update(); });
  topic.addEventListener("change", update);
  code.addEventListener("input", update);
  find("#clear").addEventListener("click", resetFilters);
  find("#questions").addEventListener("click", () => { answers = false; update(); });
  find("#answers").addEventListener("click", () => { answers = true; update(); });
  print.addEventListener("click", () => window.print());
  back.addEventListener("click", () => {
    book.focus();
    window.scrollTo(0, 0);
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) { answers = false; resetFilters(); }
  });
  resetFilters();
}
