export function startExampleReview(rows) {
  const find = selector => document.querySelector(selector);
  const book = find("#book");
  const topic = find("#topic");
  const code = find("#code");
  const results = find("#results");
  const print = find("#print");
  const back = find("#back");
  const template = find("#entry");

  // Keep original case and punctuation. No source string becomes HTML.
  function sentence(node, text, word) {
    const start = text.search(new RegExp("(?<![a-z])" + word + "(?![a-z])", "i"));
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, start + word.length);
    node.append(text.slice(0, start), mark, text.slice(start + word.length));
  }

  const entries = rows.map(row => {
    const card = template.content.firstElementChild.cloneNode(true);
    const field = selector => card.querySelector(selector);
    field(".number").textContent = row.code;
    field(".origin").textContent = row.title + " · " + row.unit;
    field(".line").textContent = row.file + " · 第 " + row.line + " 行";
    field("h2 [lang]").textContent = row.word;
    field(".meaning").textContent = row.meaning;
    const [first, second] = card.querySelectorAll(".pair p");
    sentence(first, row.context, row.word);
    sentence(second, row.second, row.word);
    return { row, card };
  });

  const books = new Map(rows.map(row => [row.code[0], row.title]));
  for (const [prefix, title] of books) book.add(new Option(prefix + " · " + title, prefix));

  function topics() {
    const previous = topic.value;
    const available = new Set(rows.filter(row => row.code.startsWith(book.value)).map(row => row.unit));
    topic.replaceChildren(new Option("全部主题", ""));
    for (const unit of available) topic.add(new Option(unit, unit));
    topic.value = available.has(previous) ? previous : "";
  }

  // Compress only adjacent numbers from the same book, including after filtering.
  function ranges(selected) {
    const groups = [];
    for (const { row } of selected) {
      const last = groups.at(-1);
      if (last && last.code[0] === row.code[0] && last.end.line + 1 === row.line) last.end = row;
      else groups.push({ code: row.code, end: row });
    }
    return groups.map(({ code, end }) => code === end.code ? code : code + "–" + end.code).join(" / ");
  }

  function update() {
    const query = code.value.trim().toUpperCase().replace(/^([DSW]?)(\d)$/, (_, prefix, n) => prefix + "0" + n);
    const selected = entries.filter(({ row }) => row.code.startsWith(book.value) &&
      (!topic.value || row.unit === topic.value) &&
      (!query || [row.code, row.code[0], row.code.slice(1)].includes(query)));
    const count = selected.length;
    const scope = ranges(selected);
    find("#count").textContent = count + " 题";
    find("#range").textContent = scope || "无匹配题号";
    find(".empty").hidden = count > 0;
    back.hidden = count === 0;
    print.disabled = count === 0;
    const pages = document.createDocumentFragment();
    for (let i = 0; i < count; i += 2) {
      const sheet = document.createElement("div");
      sheet.className = "sheet";
      const title = document.createElement("div");
      title.className = "print-head";
      for (const text of ["词舟 · 第二例句审校", "打印范围 " + count + " 题 · " + scope,
        "第 " + (i / 2 + 1) + " / " + Math.ceil(count / 2) + " 页"]) {
        const item = document.createElement("span");
        item.textContent = text;
        title.append(item);
      }
      sheet.append(title, ...selected.slice(i, i + 2).map(entry => entry.card));
      pages.append(sheet);
    }
    results.replaceChildren(pages);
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
  print.addEventListener("click", () => window.print());
  back.addEventListener("click", () => {
    book.focus();
    window.scrollTo(0, 0);
  });
  window.addEventListener("pageshow", event => { if (event.persisted) resetFilters(); });
  resetFilters();
}
