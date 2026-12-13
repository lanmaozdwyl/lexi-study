import {
  choiceOrder, offlineOwner, offlineBooks, pendingCount, prepareBook, removeBook, saveChoice, reconnect,
} from "./offline-store.js";

const panel = document.querySelector("#practice");
const status = document.querySelector("#status");
const warning = document.querySelector("#warning");
const connection = document.querySelector("#connection");
const retry = document.querySelector("#retry");
const sync = document.querySelector("#sync");
const storageError = "无法读取或写入浏览器存储。请检查空间和权限，保留本页，不要清除待同步记录。";
let owner;
let syncing = false;
let feedbackId;

// Imported words and names are untrusted text. Never interpolate HTML.
function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function action(label, callback, className = "primary") {
  const button = element("button", label, className);
  button.addEventListener("click", () => {
    warning.textContent = "";
    try { callback(); }
    catch (error) {
      render();
      warning.textContent = error instanceof DOMException ? storageError : error.message;
    }
  });
  return button;
}

function openBook(id) {
  feedbackId = null;
  history.replaceState(null, "", id ? "#" + encodeURIComponent(id) : location.pathname + location.search);
  render();
}

function showLibrary(books) {
  panel.append(element("h2", books.length ? "已准备的词书" : "还没有准备词书"));
  if (!books.length) {
    panel.append(element("p", "请联网登录，在“我的词书”选择“准备离线学习”。已打开的练习可以继续作答，请留意原页面的暂存提示。"));
    return;
  }
  panel.append(element("p", "从上次未答的题目继续。移除副本会清除本轮位置，原词书和待同步答案都会保留。"));
  for (const book of books) {
    const row = element("div", "", "row");
    const info = element("div", book.name);
    const done = book.words?.filter((word) => word.pick !== null).length;
    info.append(element("small", book.unavailable ?? `已答 ${done} / ${book.words.length} 题`));
    row.append(info);
    if (!book.unavailable) row.append(action(done === book.words.length ? "查看结果" : done ? "继续练习" : "开始练习", () => openBook(book.id)));
    row.append(action("移除", () => {
      if (confirm("移除这本词书的离线副本和本轮位置？答题记录会保留。")) {
        removeBook(owner, book.id);
        render();
      }
    }, "text"));
    panel.append(row);
  }
}

function showRound(book) {
  const { words } = book;
  const word = words.find((entry) => entry.operationId === feedbackId) ?? words.find((entry) => entry.pick === null);
  const done = words.filter((entry) => entry.pick !== null).length;
  panel.append(action("← 已准备的词书", () => openBook(null), "text"), element("h2", book.name));
  if (!word) {
    const correct = words.filter((entry) => entry.pick === entry.answerIndex).length;
    panel.append(element("p", `本轮完成 · 共 ${done} 题，答对 ${correct} 题。`),
      action("再练一轮", () => {
        prepareBook(owner, book, words);
        openBook(book.id);
      }));
    return;
  }
  const picked = word.pick !== null;
  const meter = element("progress", "");
  meter.max = words.length;
  meter.value = done;
  meter.setAttribute("aria-label", "已答题数");
  panel.append(element("small", `第 ${words.indexOf(word) + 1} / ${words.length} 题 · 已答 ${done} 题`), meter,
    element("h3", word.word), element("small", [word.phonetic, word.partOfSpeech].filter(Boolean).join("  ")),
    element("blockquote", word.context), element("strong", word.prompt));
  choiceOrder(word.id).forEach((index, position) => {
    const choice = word.choices[index];
    const state = !picked ? "" : index === word.answerIndex ? "correct" : index === word.pick ? "wrong" : "";
    const label = state === "correct" ? " · 正确答案" : state === "wrong" ? " · 你的选择" : "";
    const button = action(`${"ABCD"[position]}　${choice}${label}`, () => {
      try {
        saveChoice(owner, book.id, word.operationId, index);
      } catch (error) {
        render();
        warning.textContent = error instanceof DOMException ? "本题未保存，请在恢复存储后重新选择。" + storageError : error.message;
        return;
      }
      feedbackId = word.operationId;
      render();
      void connect();
    }, "choice " + state);
    button.disabled = picked;
    panel.append(button);
  });
  if (picked) {
    const feedback = element("p", (word.pick === word.answerIndex ? "回答正确。" : "再看一下语境。") + word.explanation);
    feedback.setAttribute("role", "status");
    panel.append(feedback, action(done === words.length ? "查看本轮结果" : "下一题", () => {
      feedbackId = null;
      render();
    }));
  }
}

function render() {
  panel.replaceChildren();
  sync.hidden = true;
  status.textContent = navigator.onLine ? "在线" : "离线";
  try {
    const current = offlineOwner();
    if (!owner || owner !== current) {
      if (owner !== current) {
        connection.textContent = "";
        warning.textContent = "";
        panel.append(element("h2", "学习空间已变化"), element("p", "本页已锁定。原账号的待同步答案仍保留，请联网登录原账号后继续。"));
      } else {
        panel.append(element("h2", "尚未登录或登录已过期"), element("p", "游客记录仅保留在本机。请联网登录原账号后再使用已准备的词书。"));
      }
      return;
    }
    const books = offlineBooks(owner);
    const pending = pendingCount(owner);
    status.textContent += ` · ${pending} 条待同步`;
    sync.hidden = !navigator.onLine || !pending;
    sync.disabled = syncing;
    const book = books.find((item) => !item.unavailable && encodeURIComponent(item.id) === location.hash.slice(1));
    if (book) showRound(book);
    else showLibrary(books);
  } catch {
    panel.replaceChildren(element("h2", "离线内容暂时不可用"));
    warning.textContent = storageError;
  }
}

async function connect() {
  if (!navigator.onLine) {
    connection.textContent = "本机保存答案，联网后自动补传。";
    return;
  }
  if (syncing || !owner) return;
  syncing = true;
  sync.disabled = true;
  try {
    if (offlineOwner() !== owner) return;
    await reconnect(owner);
    connection.textContent = "已连接词舟，答题记录已同步。";
  } catch (error) {
    connection.textContent = error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)
      ? storageError : "同步未完成。请保留本机记录，恢复连接后重试。";
  } finally {
    syncing = false;
    render();
  }
}

if (location.pathname === "/offline.html") {
  retry.textContent = "回到学习空间";
  retry.href = "/app";
}
try { owner = offlineOwner(); } catch { warning.textContent = storageError; }
sync.addEventListener("click", connect);
window.addEventListener("storage", render);
window.addEventListener("hashchange", render);
window.addEventListener("offline", () => { render(); void connect(); });
window.addEventListener("online", () => { render(); void connect(); });
window.addEventListener("pageshow", () => { render(); void connect(); });
window.addEventListener("pagehide", () => { panel.replaceChildren(); status.textContent = ""; });
window.setInterval(() => { if (navigator.onLine && !document.hidden) void connect(); }, 30_000);
render();
