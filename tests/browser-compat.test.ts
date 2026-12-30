import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import {
  assertPureEs5,
  BROWSER_COMPAT_HOST_ID,
  BROWSER_COMPAT_SCRIPT,
} from "../lib/browser-compat.ts";

interface MockNode {
  tagName: string;
  nodeType: number;
  text: string;
  attributes: Record<string, string>;
  style: Record<string, string>;
  children: MockNode[];
  parentNode: MockNode | null;
  onclick: (() => void) | null;
  onfocus: (() => void) | null;
  onblur: (() => void) | null;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  appendChild(child: MockNode): MockNode;
  removeChild(child: MockNode): MockNode;
  focus(options?: unknown): void;
  click(): void;
  get firstChild(): MockNode | null;
  get textContent(): string;
}

function createMockDom() {
  const doc = {
    activeElement: null as MockNode | null,
    mainElement: null as MockNode | null,
    hostElement: null as MockNode | null,
    createElement(tagName: string): MockNode {
      const node: MockNode = {
        tagName: tagName.toUpperCase(),
        nodeType: 1,
        text: "",
        attributes: {},
        style: {},
        children: [],
        parentNode: null,
        onclick: null,
        onfocus: null,
        onblur: null,
        setAttribute(name: string, value: string) {
          this.attributes[name] = String(value);
        },
        getAttribute(name: string) {
          return Object.prototype.hasOwnProperty.call(this.attributes, name)
            ? this.attributes[name]
            : null;
        },
        hasAttribute(name: string) {
          return Object.prototype.hasOwnProperty.call(this.attributes, name);
        },
        appendChild(child: MockNode) {
          child.parentNode = this;
          this.children.push(child);
          return child;
        },
        removeChild(child: MockNode) {
          const idx = this.children.indexOf(child);
          if (idx >= 0) {
            this.children.splice(idx, 1);
            child.parentNode = null;
          }
          return child;
        },
        focus() {
          const prev = doc.activeElement;
          if (prev && prev !== this && typeof prev.onblur === "function") {
            prev.onblur();
          }
          doc.activeElement = this;
          if (typeof this.onfocus === "function") {
            this.onfocus();
          }
        },
        click() {
          if (typeof this.onclick === "function") {
            this.onclick();
          }
        },
        get firstChild() {
          return this.children[0] ?? null;
        },
        get textContent() {
          if (this.nodeType === 3) return this.text;
          return this.children.map((child) => child.textContent).join("");
        },
      };
      return node;
    },
    createTextNode(text: string): MockNode {
      const node = doc.createElement("#text");
      node.tagName = "#TEXT";
      node.nodeType = 3;
      node.text = String(text);
      return node;
    },
    getElementById(id: string) {
      return id === BROWSER_COMPAT_HOST_ID ? doc.hostElement : null;
    },
    querySelector(selector: string) {
      if (selector.includes("main")) return doc.mainElement;
      return null;
    },
  };

  doc.hostElement = doc.createElement("div");
  doc.hostElement.setAttribute("id", BROWSER_COMPAT_HOST_ID);
  doc.mainElement = doc.createElement("main");
  return doc;
}

function findByTag(root: MockNode, tag: string): MockNode | null {
  if (root.tagName === tag.toUpperCase()) return root;
  for (const child of root.children) {
    const found = findByTag(child, tag);
    if (found) return found;
  }
  return null;
}

function runInSandbox(
  overrides: Record<string, unknown> = {},
  contextOptions?: vm.CreateContextOptions,
) {
  const doc = createMockDom();
  const sandbox: Record<string, unknown> = {
    document: doc,
    AbortSignal: { timeout: () => ({}) },
    structuredClone: (value: unknown) => value,
    Promise,
    Object,
    String,
    SyntaxError,
    EvalError,
    ...overrides,
  };
  const ctx = vm.createContext(sandbox, contextOptions);
  vm.runInContext(BROWSER_COMPAT_SCRIPT, ctx);
  return { doc, sandbox };
}

test("BROWSER_COMPAT_SCRIPT satisfies strict pure ES5 rules and parses in vm.Script", () => {
  assert.equal(BROWSER_COMPAT_HOST_ID, "lexi-browser-compat-host");
  assertPureEs5(BROWSER_COMPAT_SCRIPT);
  assert.doesNotThrow(() => new vm.Script(BROWSER_COMPAT_SCRIPT));
  assert.doesNotMatch(BROWSER_COMPAT_SCRIPT, /\b(const|let|class|extends|super|import|export|async|await|yield)\b/);
  assert.doesNotMatch(BROWSER_COMPAT_SCRIPT, /=>|\?\.|\?\?|\.\.\.|`|<\s*\/script/i);
});

test("assertPureEs5 rejects ES6+ constructs while permitting strings and property names", () => {
  assertPureEs5('var ok = "const let => ?. ?? `class` ..."; function f(a) { return { a: a, obj: ok.length }; }');
  assertPureEs5('var re = /foo\\/bar/gi; var ratio = 10 / 2; var q = ratio > 1 ? .5 : 1;');

  const forbidden = [
    "const x = 1;",
    "let y = 2;",
    "var fn = (a) => a + 1;",
    "var fn = x => x;",
    "var v = o?.a;",
    "var v = o ?? 1;",
    "var s = `hello ${name}`;",
    "class Compat {}",
    "var copy = [...items];",
    "function f(...args) { return args; }",
    "function f(a = 1) { return a; }",
    "function f(a,) { return a; }",
    "var { a } = obj;",
    "var [a] = arr;",
    "for (var item of list) {}",
    "async function run() {}",
    "function* gen() { yield 1; }",
    "try { x(); } catch {}",
    "try { x(); } catch ({ message }) {}",
    "var o = { a, b };",
    "var o = { m() { return 1; } };",
    "var o = { [key]: 1 };",
    "var p = 2 ** 3;",
    "var b = 0b1010;",
    "var o = 0o755;",
    "var n = 1_000;",
    "var big = 10n;",
    "var u = /abc/u;",
    'var esc = "\\u{1F600}";',
    "var bad = '</script>';",
  ];
  for (const sample of forbidden) {
    assert.throws(() => assertPureEs5(sample), /Pure ES5 violation/, `Expected failure for: ${sample}`);
  }
});

test("modern environment renders zero DOM elements into the host container", () => {
  const { doc } = runInSandbox();
  assert.equal(doc.hostElement?.children.length, 0);
});

test("missing AbortSignal.timeout or structuredClone renders accessible notice and dismisses safely", () => {
  const { doc } = runInSandbox({
    AbortSignal: {},
    structuredClone: undefined,
  });
  assert.equal(doc.hostElement?.children.length, 1);
  const aside = doc.hostElement!.children[0];
  assert.equal(aside.tagName, "ASIDE");
  assert.equal(aside.getAttribute("role"), "alert");
  assert.equal(aside.getAttribute("aria-label"), "浏览器兼容提示");

  const text = aside.textContent;
  assert.match(text, /当前浏览器内核较旧/);
  assert.match(text, /升级当前应用/);
  assert.match(text, /系统自带浏览器也可能过旧/);
  assert.match(text, /保留原浏览器数据/);
  assert.match(text, /Chrome.*Edge.*Safari/);
  assert.match(text, /AbortSignal\.timeout/);
  assert.match(text, /structuredClone/);

  const button = findByTag(aside, "button");
  assert.ok(button);
  assert.equal(button.getAttribute("type"), "button");
  assert.equal(button.textContent, "暂时关闭");
  assert.match(button.getAttribute("style") ?? "", /min-height:44px/);
  assert.match(button.getAttribute("style") ?? "", /min-width:96px/);

  button.focus();
  assert.equal(doc.activeElement, button);
  assert.match(button.style.outline ?? "", /3px solid/);

  button.click();
  assert.equal(doc.hostElement?.children.length, 0);
  assert.equal(doc.activeElement, doc.mainElement);
  assert.equal(doc.mainElement?.getAttribute("tabindex"), "-1");
});

test("missing Promise.allSettled, Object.fromEntries, String.prototype.replaceAll and undefined AbortSignal are detected", () => {
  const { doc } = runInSandbox({
    AbortSignal: undefined,
    Promise: {},
    Object: { prototype: Object.prototype },
    String: { prototype: {} },
  });
  const text = doc.hostElement?.children[0]?.textContent ?? "";
  assert.match(text, /AbortSignal\.timeout/);
  assert.match(text, /Promise\.allSettled/);
  assert.match(text, /Object\.fromEntries/);
  assert.match(text, /String\.prototype\.replaceAll/);
});

test("ES2020 syntax SyntaxError triggers downgrade notice", () => {
  const FakeFunction = function () {
    throw new SyntaxError("Unexpected token '.'");
  };
  const { doc } = runInSandbox({ Function: FakeFunction });
  assert.equal(doc.hostElement?.children.length, 1);
  const text = doc.hostElement!.children[0].textContent;
  assert.match(text, /ES2020 可选链\/空值合并语法/);
});

test("restricted CSP EvalError does not falsely trigger the downgrade notice", () => {
  const { doc: vmCspDoc } = runInSandbox({}, { codeGeneration: { strings: false } });
  assert.equal(vmCspDoc.hostElement?.children.length, 0);

  const FakeEvalBlockedFunction = function () {
    throw new EvalError("Refused to evaluate a string as JavaScript because 'unsafe-eval' is not allowed");
  };
  const { doc: customEvalDoc } = runInSandbox({ Function: FakeEvalBlockedFunction });
  assert.equal(customEvalDoc.hostElement?.children.length, 0);
});

test("BrowserCompatNotice mounts host div and probe script before children in layout", async () => {
  const componentSource = await readFile(
    new URL("../components/browser-compat/browser-compat-notice.tsx", import.meta.url),
    "utf8",
  );
  assert.match(componentSource, /export function BrowserCompatNotice\(/);
  assert.match(componentSource, /id=\{BROWSER_COMPAT_HOST_ID\}/);
  assert.match(componentSource, /suppressHydrationWarning/);
  assert.match(componentSource, /id="lexi-browser-compat-probe"/);
  assert.match(componentSource, /dangerouslySetInnerHTML=\{\{\s*__html:\s*BROWSER_COMPAT_SCRIPT\s*\}\}/);

  const layoutSource = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layoutSource, /<body>\s*<BrowserCompatNotice \/>\s*\{children\}\s*<PwaRegister \/>\s*<\/body>/);
});
