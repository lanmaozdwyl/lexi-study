import {
  checkAccountService, choiceOrder, offlineOwner, offlineBooks, operationPrefix, prepareBook, removeBook, saveChoice, reconnect,
} from "./offline-store.js";

const panel = document.querySelector("#practice");
const status = document.querySelector("#status");
const warning = document.querySelector("#warning");
const connection = document.querySelector("#connection");
const retry = document.querySelector("#retry");
const sync = document.querySelector("#sync");
const storageError = "请保留本页，检查浏览器空间和存储权限后重试。不要清除站点数据或待同步记录。";
let owner;
let syncing = false;
let feedbackId;
let view;
let network = "";
let retryAt = 0;
let pendingBefore = 0;
let hadAnswers = false;
let positionWarning = false;

// Imported words and names are untrusted text. Never interpolate HTML.
function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function moveFocus(node) {
  if (!node) return;
  if (node.tagName !== "BUTTON") node.tabIndex = -1;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "nearest" });
}

function action(label, callback, className = "primary") {
  const button = element("button", label, className);
  button.addEventListener("click", () => {
    warning.textContent = "";
    positionWarning = false;
    try { callback(); }
    catch (error) {
      render();
      warning.textContent = error instanceof DOMException ? storageError : error.message;
      moveFocus(warning);
    }
  });
  return button;
}

function openBook(id) {
  feedbackId = null;
  history.replaceState(null, "", id ? "#" + encodeURIComponent(id) : location.pathname + location.search);
  render();
  moveFocus(panel.querySelector("h3") ?? panel.querySelector("h2"));
}

function showLibrary(books) {
  const available = books.filter((book) => !book.unavailable);
  const total = new Set(available.flatMap((book) => book.words.map((word) => word.id))).size;
  panel.append(element("h2", books.length ? "已准备的词书" : "还没有准备词书"));
  if (!books.length) {
    panel.append(element("p", "联网登录后，从“我的词书”打开“离线包管理”，在账号页的“离线学习”中选书并点击“准备离线学习”。已打开的练习可以继续作答，请留意原页面的暂存提示。"));
    return;
  }
  panel.append(element("p", `可练 ${available.length} 本 · ${total} 词${available.length > 1 ? "（共用词条只计一次）" : ""}`));
  for (const book of books) {
    const row = element("div", "", "row");
    const info = element("div", book.name);
    const done = book.words?.filter((word) => word.pick !== null).length;
    info.append(element("small", book.unavailable ?? `${book.words.length} 词 · 已答 ${done} / ${book.words.length} 题`));
    row.append(info);
    if (!book.unavailable) row.append(action(done === book.words.length ? "查看结果" : done ? "继续练习" : "开始练习", () => openBook(book.id)));
    row.append(action("移除", () => {
      if (confirm(`移除《${book.name}》的本机副本和本轮位置？原词书、学习记录和待同步答案都会保留。`)) {
        removeBook(owner, book.id);
        render();
        moveFocus(panel.querySelector("h2"));
      }
    }, "text"));
    panel.append(row);
  }
  panel.append(element("small", "选书后从首个未答词继续。移除会清除本轮位置，原词书和待同步答案保留。", "hint"));
}

function answer(book, word, index) {
  try {
    saveChoice(owner, book.id, word.operationId, index);
  } catch (error) {
    // The shared store writes the answer before its position. Show feedback
    // for a queued choice, never for a choice that failed to reach the outbox.
    feedbackId = word.operationId;
    render();
    positionWarning = Boolean(panel.querySelector(".feedback"));
    warning.textContent = error instanceof DOMException ? "本题未保存，请在恢复存储后重新选择。" + storageError : error.message;
    moveFocus(warning);
    return;
  }
  feedbackId = word.operationId;
  render();
  const feedback = panel.querySelector(".feedback");
  moveFocus(feedback);
  const next = panel.querySelector(".next");
  if (feedback && next && next.getBoundingClientRect().bottom - feedback.getBoundingClientRect().top < innerHeight - 28) {
    next.scrollIntoView({ block: "nearest" });
  }
  void connect();
}

async function showTools(word) {
  const root = element("div", "", "tools");
  panel.append(root);
  try {
    const response = await caches.match("/study-v1/pack/index.json", { cacheName: "lexi-study-tools-v1" });
    const index = await response?.json();
    if (index?.version !== 1 || !/^[a-f0-9]{64}$/.test(index.module)) throw new Error();
    const path = "/study-v1/pack/" + index.module + ".js";
    if (!await caches.match(path, { cacheName: "lexi-study-tools-v1" })) throw new Error();
    const { attachTools } = await import(path);
    if (root.isConnected && offlineOwner() === owner) attachTools(root, word, index);
  } catch {
    root.textContent = "题卡可继续练习。联网后在账号页点“补齐离线资料”即可使用查词和深潜等功能。";
  }
}

function showRound(book) {
  const { words } = book;
  const word = words.find((entry) => entry.operationId === feedbackId && entry.pick !== null) ?? words.find((entry) => entry.pick === null);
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
  const title = element("h3", word.word);
  const sentence = element("blockquote", word.context);
  title.lang = sentence.lang = "en";
  panel.append(element("small", `第 ${words.indexOf(word) + 1} / ${words.length} 题 · 已答 ${done} 题`), meter,
    title, element("small", [word.phonetic, word.partOfSpeech].filter(Boolean).join("  ")),
    sentence, element("strong", word.prompt));
  choiceOrder(word.id).forEach((index, position) => {
    const state = !picked ? "" : index === word.answerIndex ? "correct" : index === word.pick ? "wrong" : "";
    const label = state === "correct" ? " · 正确答案" : state === "wrong" ? " · 你的选择" : "";
    const button = action(`${"ABCD"[position]}　${word.choices[index]}${label}`, () => answer(book, word, index), "choice " + state);
    button.disabled = picked;
    button.setAttribute("aria-keyshortcuts", String(position + 1));
    panel.append(button);
  });
  if (picked) {
    const feedback = element("div", "", "feedback");
    feedback.setAttribute("role", "status");
    feedback.append(element("strong", word.pick === word.answerIndex ? "回答正确" : "再看一下语境"),
      element("p", word.explanation), element("small", "本题已在本机记录。同步状态见页首。"));
    panel.append(feedback, action(done === words.length ? "查看本轮结果" : "下一题", () => {
      feedbackId = null;
      render();
      moveFocus(panel.querySelector("h3") ?? panel.querySelector("h2"));
    }, "primary next"));
  } else {
    panel.append(element("small", "按 1–4 选择，答题后按 Enter 继续。", "hint"));
  }
  void showTools(word);
}

function showStatus() {
  const prefix = operationPrefix(owner);
  const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  const answers = keys.filter((key) => JSON.parse(localStorage.getItem(key)).type === "answer").length;
  const pending = keys.length;
  if (pending) {
    if (!pendingBefore) hadAnswers = false;
    if (answers) hadAnswers = true;
    if (network === "verified") network = "";
  }
  pendingBefore = pending;
  status.textContent += ` · ${pending} 条待同步`;
  sync.hidden = !navigator.onLine || (!pending && network !== "failed");
  sync.disabled = syncing;
  const count = pending ? `其中有 ${answers} 条答案。` : "";
  if (!navigator.onLine) connection.textContent = count + "联网后保持词舟打开，系统会自动补传。";
  else if (syncing) connection.textContent = count + (pending ? "正在核对并补传，请保留本页。" : "正在确认连接…");
  else if (network === "failed") connection.textContent = count + (retryAt
    ? "账号服务暂不可用。可继续练习，待传答案已保留，恢复后会自动重试。"
    : "同步未完成。请检查网络和存储权限，保留本页并重试。");
  else if (pending) connection.textContent = count + "等待补传，请保持本页打开。";
  else if (network === "verified") connection.textContent = hadAnswers ? "已连接词舟，答题记录已同步。" : "已连接词舟，本机暂无待同步记录。";
  else connection.textContent = "请保持本页打开，等待服务器确认。";
}

function render() {
  sync.hidden = true;
  status.textContent = navigator.onLine ? "在线" : "离线";
  connection.textContent = "";
  try {
    const current = offlineOwner();
    if (!owner || owner !== current) {
      view = null;
      warning.textContent = "";
      if (owner !== current) {
        panel.replaceChildren(element("h2", "学习空间已变化"), element("p", "本页已锁定。原账号的待同步答案仍保留，请联网登录原账号后继续。"));
      } else {
        panel.replaceChildren(element("h2", "尚未登录或登录已过期"), element("p", "游客记录仅保留在本机。请联网登录原账号后再使用已准备的词书。"));
      }
      return;
    }
    const books = offlineBooks(owner);
    showStatus();
    const book = books.find((item) => !item.unavailable && encodeURIComponent(item.id) === location.hash.slice(1));
    // Network/status updates must not detach the focused choice or reset scrolling.
    const nextView = JSON.stringify(book ? [book, feedbackId] : books);
    if (view === nextView) return;
    view = nextView;
    panel.replaceChildren();
    if (book) showRound(book);
    else showLibrary(books);
  } catch {
    view = null;
    panel.replaceChildren(element("h2", "离线内容暂时不可用"), action("重新检查存储", () => {
      if (owner === undefined) owner = offlineOwner();
      render();
      void connect();
    }));
    warning.textContent = storageError;
  }
}

async function connect(manual = false) {
  if (!navigator.onLine) { network = ""; render(); return; }
  if (syncing || !owner || (manual !== true && Date.now() < retryAt)) { render(); return; }
  syncing = true;
  render();
  try {
    if (offlineOwner() !== owner) return;
    await checkAccountService();
    await reconnect(owner);
    retryAt = 0;
    network = "verified";
    if (positionWarning) {
      warning.textContent = "";
      positionWarning = false;
    }
  } catch (error) {
    retryAt = error.status === 503 ? Date.now() + 30_000 : 0;
    network = "failed";
    if (error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)) {
      warning.textContent = storageError;
    }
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
sync.addEventListener("click", () => connect(true));
window.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.isComposing || event.target.closest?.("input, textarea, select, [contenteditable], .tools")) return;
  const number = /^[1-4]$/.test(event.key);
  if (event.repeat && event.key === "Enter") { event.preventDefault(); return; }
  const next = event.key === "Enter" && !event.target.closest?.("a, button");
  if (!number && !next) return;
  const target = number ? panel.querySelectorAll(".choice:not(:disabled)")[Number(event.key) - 1] : panel.querySelector(".next");
  if (target) {
    event.preventDefault();
    if (!event.repeat) target.click();
  }
});
window.addEventListener("storage", render);
window.addEventListener("hashchange", () => { feedbackId = null; render(); });
window.addEventListener("offline", connect);
window.addEventListener("online", connect);
window.addEventListener("pageshow", () => { render(); void connect(); });
window.addEventListener("pagehide", () => { view = null; panel.replaceChildren(); status.textContent = ""; });
window.setInterval(() => { if (navigator.onLine && !document.hidden) void connect(); }, 30_000);
render();
