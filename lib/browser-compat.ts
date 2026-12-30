export const BROWSER_COMPAT_HOST_ID = "lexi-browser-compat-host";

const OPTIONAL_CHAIN_PROBE = "?" + ".";
const NULLISH_PROBE = "?" + "?";

/**
 * Pure ES5 inline probe and fallback notice script.
 * Must remain 100% ES5-compatible so legacy engines (e.g., Chromium 76) can parse
 * and execute it synchronously before Next.js client bundles load.
 */
export const BROWSER_COMPAT_SCRIPT = [
  "(function () {",
  '  var host = document.getElementById("' + BROWSER_COMPAT_HOST_ID + '");',
  "  if (!host) return;",
  "  var missing = [];",
  '  if (typeof AbortSignal === "undefined" || !AbortSignal || typeof AbortSignal.timeout !== "function") {',
  '    missing.push("AbortSignal.timeout");',
  "  }",
  '  if (typeof structuredClone !== "function") {',
  '    missing.push("structuredClone");',
  "  }",
  '  if (typeof Promise !== "function" || typeof Promise.allSettled !== "function") {',
  '    missing.push("Promise.allSettled");',
  "  }",
  '  if (typeof Object.fromEntries !== "function") {',
  '    missing.push("Object.fromEntries");',
  "  }",
  '  if (typeof String.prototype.replaceAll !== "function") {',
  '    missing.push("String.prototype.replaceAll");',
  "  }",
  "  try {",
  '    var syntaxProbe = new Function("var o={}; return (o" + "?" + ".a " + "?" + "? 1) === 1;");',
  "    if (syntaxProbe() !== true) {",
  '      missing.push("ES2020 可选链/空值合并语法（" + "?" + ". / " + "?" + "?）");',
  "    }",
  "  } catch (e) {",
  '    if (e && e.name === "SyntaxError") {',
  '      missing.push("ES2020 可选链/空值合并语法（" + "?" + ". / " + "?" + "?）");',
  "    }",
  "  }",
  "  if (missing.length === 0) return;",
  "  while (host.firstChild) {",
  "    host.removeChild(host.firstChild);",
  "  }",
  '  var aside = document.createElement("aside");',
  '  aside.setAttribute("role", "alert");',
  '  aside.setAttribute("aria-label", "浏览器兼容提示");',
  '  aside.setAttribute("style", "box-sizing:border-box;width:100%;max-width:100%;margin:0;padding:12px 16px;background:#fff8eb;border-bottom:2px solid #d97706;color:#2c1d0b;font-family:-apple-system,BlinkMacSystemFont,\\"Segoe UI\\",\\"PingFang SC\\",\\"Hiragino Sans GB\\",\\"Microsoft YaHei\\",sans-serif;font-size:14px;line-height:1.55;position:relative;z-index:50;");',
  '  var styleEl = document.createElement("style");',
  '  styleEl.appendChild(document.createTextNode("#" + "' + BROWSER_COMPAT_HOST_ID + '" + " button:focus,#" + "' + BROWSER_COMPAT_HOST_ID + '" + " button:focus-visible{outline:3px solid #976021;outline-offset:2px;box-shadow:0 0 0 3px rgba(151,96,33,0.25);}"));',
  "  aside.appendChild(styleEl);",
  '  var inner = document.createElement("div");',
  '  inner.setAttribute("style", "box-sizing:border-box;max-width:1120px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;");',
  '  var body = document.createElement("div");',
  '  body.setAttribute("style", "box-sizing:border-box;flex:1 1 240px;min-width:0;max-width:100%;margin:4px 12px 4px 0;");',
  '  var title = document.createElement("strong");',
  '  title.setAttribute("style", "box-sizing:border-box;display:block;margin:0 0 4px 0;font-size:15px;font-weight:700;color:#2c1d0b;word-wrap:break-word;overflow-wrap:break-word;");',
  '  title.appendChild(document.createTextNode("当前浏览器内核较旧，可能导致页面持续加载或无法正常学习"));',
  '  var advice = document.createElement("p");',
  '  advice.setAttribute("style", "box-sizing:border-box;margin:0 0 4px 0;font-size:13px;line-height:1.55;color:#4a3419;word-wrap:break-word;overflow-wrap:break-word;");',
  '  advice.appendChild(document.createTextNode("请升级当前应用，或复制网址到新版 Chrome、Edge 或 Safari 打开。系统自带浏览器也可能过旧。如有待同步记录，请保留原浏览器数据。"));',
  '  var detail = document.createElement("p");',
  '  detail.setAttribute("style", "box-sizing:border-box;margin:0;font-size:12px;line-height:1.5;color:#6b4c24;word-wrap:break-word;overflow-wrap:break-word;");',
  '  detail.appendChild(document.createTextNode("缺失能力：" + missing.join("、")));',
  "  body.appendChild(title);",
  "  body.appendChild(advice);",
  "  body.appendChild(detail);",
  '  var actions = document.createElement("div");',
  '  actions.setAttribute("style", "box-sizing:border-box;flex:0 0 auto;margin:4px 0;");',
  '  var btn = document.createElement("button");',
  '  btn.setAttribute("type", "button");',
  '  btn.setAttribute("style", "box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:96px;min-height:44px;padding:10px 16px;border:1px solid #b45309;border-radius:8px;background:#ffffff;color:#2c1d0b;font-family:inherit;font-size:14px;font-weight:600;line-height:1.2;cursor:pointer;text-align:center;");',
  '  btn.appendChild(document.createTextNode("暂时关闭"));',
  "  btn.onfocus = function () {",
  "    if (btn.style) {",
  '      btn.style.outline = "3px solid #976021";',
  '      btn.style.outlineOffset = "2px";',
  "    }",
  "  };",
  "  btn.onblur = function () {",
  "    if (btn.style) {",
  '      btn.style.outline = "";',
  '      btn.style.outlineOffset = "";',
  "    }",
  "  };",
  "  btn.onclick = function () {",
  '    var wasFocused = typeof document !== "undefined" && document.activeElement === btn;',
  "    if (aside.parentNode) {",
  "      aside.parentNode.removeChild(aside);",
  "    }",
  '    if (wasFocused && typeof document.querySelector === "function") {',
  '      var target = document.querySelector("main") || document.querySelector("h1");',
  '      if ((!target || (typeof target.getClientRects === "function" && target.getClientRects().length === 0)) && typeof document.querySelectorAll === "function") {',
  '        target = null;',
  '        var candidates = document.querySelectorAll("a[href], button");',
  "        for (var idx = 0; idx < candidates.length; idx++) {",
  "          var candidate = candidates[idx];",
  '          if (candidate && (candidate.offsetWidth > 0 || candidate.offsetHeight > 0)) {',
  "            target = candidate;",
  "            break;",
  "          }",
  "        }",
  "      }",
  '      if (target && typeof target.focus === "function") {',
  '        if (typeof target.hasAttribute === "function" && !target.hasAttribute("tabindex") && target.tagName && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {',
  '          target.setAttribute("tabindex", "-1");',
  '          if (target.style) { target.style.outline = "none"; }',
  "        }",
  "        try {",
  "          target.focus({ preventScroll: true });",
  "        } catch (err) {",
  "          target.focus();",
  "        }",
  "      }",
  "    }",
  "  };",
  "  actions.appendChild(btn);",
  "  inner.appendChild(body);",
  "  inner.appendChild(actions);",
  "  aside.appendChild(inner);",
  "  host.appendChild(aside);",
  "})();",
].join("\n");

// Keep references unused-lint-clean only if needed; avoid exposing literal ?. / ?? in script text.
void OPTIONAL_CHAIN_PROBE;
void NULLISH_PROBE;

type TokenKind = "ident" | "number" | "string" | "regex" | "punct";

interface Token {
  kind: TokenKind;
  value: string;
  index: number;
}

const REGEX_PRECEDING_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "in",
  "instanceof",
  "typeof",
  "void",
  "delete",
  "else",
  "do",
  "new",
]);

const REGEX_PRECEDING_PUNCT = new Set([
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "?",
  "=",
  "!",
  "&",
  "|",
  "^",
  "~",
  "+",
  "-",
  "*",
  "/",
  "%",
  "<",
  ">",
  "==",
  "!=",
  "===",
  "!==",
  "<=",
  ">=",
  "&&",
  "||",
  "<<",
  ">>",
  ">>>",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "<<=",
  ">>=",
  ">>>=",
]);

const FORBIDDEN_KEYWORDS = new Set([
  "const",
  "let",
  "class",
  "extends",
  "super",
  "import",
  "export",
  "async",
  "await",
  "yield",
]);

const OBJECT_LITERAL_PRECEDING_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "typeof",
  "void",
  "delete",
  "in",
  "instanceof",
]);

const OBJECT_LITERAL_PRECEDING_PUNCT = new Set([
  "=",
  ":",
  "(",
  "[",
  ",",
  "?",
  "!",
  "&&",
  "||",
  "+",
  "-",
  "*",
  "/",
  "%",
  "<",
  ">",
  "==",
  "!=",
  "===",
  "!==",
  "+=",
  "-=",
  "*=",
  "/=",
]);

function isIdentStart(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_" || ch === "$";
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function expectsRegex(prev: Token | undefined): boolean {
  if (!prev) return true;
  if (prev.kind === "punct") return REGEX_PRECEDING_PUNCT.has(prev.value);
  if (prev.kind === "ident") return REGEX_PRECEDING_KEYWORDS.has(prev.value);
  return false;
}

function tokenizeEs5(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];

    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f" || ch === "\v") {
      i++;
      continue;
    }

    if (ch === "/" && source[i + 1] === "/") {
      i += 2;
      while (i < source.length && source[i] !== "\n" && source[i] !== "\r") i++;
      continue;
    }

    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      if (end === -1) throw new Error("Pure ES5 violation: unclosed block comment");
      i = end + 2;
      continue;
    }

    if (ch === "`") {
      throw new Error(`Pure ES5 violation: template literal backtick at offset ${i}`);
    }

    if (ch === "#" ) {
      throw new Error(`Pure ES5 violation: private field '#' at offset ${i}`);
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      const start = i++;
      while (i < source.length) {
        const cur = source[i];
        if (cur === "\\") {
          if (source[i + 1] === "u" && source[i + 2] === "{") {
            throw new Error(`Pure ES5 violation: ES6 unicode code point escape at offset ${i}`);
          }
          i += 2;
          continue;
        }
        if (cur === "\n" || cur === "\r") {
          throw new Error(`Pure ES5 violation: unclosed string literal at offset ${start}`);
        }
        i++;
        if (cur === quote) {
          tokens.push({ kind: "string", value: source.slice(start, i), index: start });
          break;
        }
      }
      if (tokens[tokens.length - 1]?.index !== start) {
        throw new Error(`Pure ES5 violation: unclosed string literal at offset ${start}`);
      }
      continue;
    }

    if (ch === "/" && expectsRegex(tokens[tokens.length - 1])) {
      const start = i++;
      let inClass = false;
      let closed = false;
      while (i < source.length) {
        const cur = source[i];
        if (cur === "\\") {
          i += 2;
          continue;
        }
        if (cur === "\n" || cur === "\r") break;
        if (cur === "[") inClass = true;
        else if (cur === "]" && inClass) inClass = false;
        else if (cur === "/" && !inClass) {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) {
        throw new Error(`Pure ES5 violation: unclosed regular expression literal at offset ${start}`);
      }
      let flags = "";
      while (i < source.length && isIdentPart(source[i])) {
        const flag = source[i++];
        flags += flag;
        if (flag !== "g" && flag !== "i" && flag !== "m") {
          throw new Error(`Pure ES5 violation: non-ES5 RegExp flag '${flag}' at offset ${i - 1}`);
        }
      }
      tokens.push({ kind: "regex", value: source.slice(start, i), index: start });
      void flags;
      continue;
    }

    if (isDigit(ch) || (ch === "." && isDigit(source[i + 1] ?? ""))) {
      const start = i;
      if (ch === "0" && (source[i + 1] === "b" || source[i + 1] === "B" || source[i + 1] === "o" || source[i + 1] === "O")) {
        throw new Error(`Pure ES5 violation: ES6 binary/octal literal at offset ${start}`);
      }
      while (i < source.length && (isIdentPart(source[i]) || source[i] === ".")) {
        if (source[i] === "_") {
          throw new Error(`Pure ES5 violation: ES2021 numeric separator at offset ${i}`);
        }
        if ((source[i] === "e" || source[i] === "E") && (source[i + 1] === "+" || source[i + 1] === "-")) {
          i += 2;
          continue;
        }
        i++;
      }
      const rawNum = source.slice(start, i);
      if (rawNum.endsWith("n")) {
        throw new Error(`Pure ES5 violation: BigInt literal '${rawNum}' at offset ${start}`);
      }
      tokens.push({ kind: "number", value: rawNum, index: start });
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i++;
      while (i < source.length && isIdentPart(source[i])) i++;
      tokens.push({ kind: "ident", value: source.slice(start, i), index: start });
      continue;
    }

    // Forbidden multi-char ES6+ punctuators
    if (source.startsWith("=>", i)) {
      throw new Error(`Pure ES5 violation: arrow function '=>' at offset ${i}`);
    }
    if (source.startsWith("?.", i) && !isDigit(source[i + 2] ?? "")) {
      throw new Error(`Pure ES5 violation: optional chaining '?.' at offset ${i}`);
    }
    if (source.startsWith("??", i)) {
      throw new Error(`Pure ES5 violation: nullish coalescing '??' at offset ${i}`);
    }
    if (source.startsWith("...", i)) {
      throw new Error(`Pure ES5 violation: spread/rest '...' at offset ${i}`);
    }
    if (source.startsWith("**", i)) {
      throw new Error(`Pure ES5 violation: exponentiation '**' at offset ${i}`);
    }

    const three = source.slice(i, i + 3);
    const four = source.slice(i, i + 4);
    const two = source.slice(i, i + 2);
    if (four === ">>>=") {
      tokens.push({ kind: "punct", value: four, index: i });
      i += 4;
      continue;
    }
    if (three === "===" || three === "!==" || three === ">>>" || three === "<<=" || three === ">>=") {
      tokens.push({ kind: "punct", value: three, index: i });
      i += 3;
      continue;
    }
    if (
      two === "==" || two === "!=" || two === "<=" || two === ">=" ||
      two === "&&" || two === "||" || two === "++" || two === "--" ||
      two === "<<" || two === ">>" || two === "+=" || two === "-=" ||
      two === "*=" || two === "/=" || two === "%=" || two === "&=" ||
      two === "|=" || two === "^="
    ) {
      tokens.push({ kind: "punct", value: two, index: i });
      i += 2;
      continue;
    }

    tokens.push({ kind: "punct", value: ch, index: i });
    i++;
  }

  return tokens;
}

function validateObjectLiteral(tokens: Token[], openIndex: number): number {
  let i = openIndex + 1;
  let itemStart = true;
  let sawColon = false;
  let isGetterOrSetter = false;
  let depthParen = 0;
  let depthBracket = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.kind === "punct") {
      if (tok.value === "}" && depthParen === 0 && depthBracket === 0) {
        if (!itemStart && !sawColon) {
          throw new Error(`Pure ES5 violation: shorthand object property/method at offset ${tok.index}`);
        }
        return i;
      }
      if (tok.value === "{" && depthParen === 0 && depthBracket === 0) {
        if (!itemStart && isGetterOrSetter) {
          // Getter/setter body block: skip balanced braces
          let brace = 1;
          i++;
          while (i < tokens.length && brace > 0) {
            if (tokens[i].kind === "punct") {
              if (tokens[i].value === "{") brace++;
              else if (tokens[i].value === "}") brace--;
            }
            i++;
          }
          sawColon = true;
          isGetterOrSetter = false;
          continue;
        }
        // Nested object literal or function body
        if (!itemStart && sawColon) {
          i = validateNestedBraces(tokens, i);
        } else {
          throw new Error(`Pure ES5 violation: unexpected '{' in object literal at offset ${tok.index}`);
        }
        i++;
        continue;
      }
      if (tok.value === "(") depthParen++;
      else if (tok.value === ")") depthParen = Math.max(0, depthParen - 1);
      else if (tok.value === "[") {
        if (itemStart && depthParen === 0 && depthBracket === 0) {
          throw new Error(`Pure ES5 violation: computed property name at offset ${tok.index}`);
        }
        depthBracket++;
      } else if (tok.value === "]") depthBracket = Math.max(0, depthBracket - 1);
      else if (tok.value === ":" && depthParen === 0 && depthBracket === 0) {
        sawColon = true;
      } else if (tok.value === "," && depthParen === 0 && depthBracket === 0) {
        if (!itemStart && !sawColon) {
          throw new Error(`Pure ES5 violation: shorthand object property/method at offset ${tok.index}`);
        }
        itemStart = true;
        sawColon = false;
        isGetterOrSetter = false;
        i++;
        continue;
      }
    }
    if (
      itemStart &&
      tok.kind === "ident" &&
      (tok.value === "get" || tok.value === "set") &&
      tokens[i + 1]?.kind === "ident" &&
      tokens[i + 2]?.kind === "punct" &&
      tokens[i + 2].value === "("
    ) {
      isGetterOrSetter = true;
    }
    itemStart = false;
    i++;
  }
  return i;
}

function validateNestedBraces(tokens: Token[], openIndex: number): number {
  let depth = 1;
  let i = openIndex + 1;
  while (i < tokens.length && depth > 0) {
    if (tokens[i].kind === "punct") {
      if (tokens[i].value === "{") depth++;
      else if (tokens[i].value === "}") depth--;
    }
    if (depth === 0) return i;
    i++;
  }
  return i;
}

/**
 * Validates that `source` is strictly ES5-compatible JavaScript with no ES6+
 * syntax, no modern operators, and no HTML `</script` breakout sequences.
 */
export function assertPureEs5(source: string): void {
  if (typeof source !== "string" || source.trim().length === 0) {
    throw new Error("Pure ES5 violation: source must be a non-empty string");
  }
  if (/<\/script/i.test(source)) {
    throw new Error("Pure ES5 violation: '</script' sequence is not allowed");
  }

  const tokens = tokenizeEs5(source);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = tokens[i - 1];
    const next = tokens[i + 1];
    const isPropertyName = prev?.kind === "punct" && prev.value === ".";

    if (tok.kind === "ident" && !isPropertyName && FORBIDDEN_KEYWORDS.has(tok.value)) {
      throw new Error(`Pure ES5 violation: ES6+ keyword '${tok.value}' at offset ${tok.index}`);
    }

    if (
      tok.kind === "ident" &&
      tok.value === "new" &&
      next?.kind === "punct" &&
      next.value === "." &&
      tokens[i + 2]?.kind === "ident" &&
      tokens[i + 2].value === "target"
    ) {
      throw new Error(`Pure ES5 violation: 'new.target' at offset ${tok.index}`);
    }

    if (tok.kind === "ident" && !isPropertyName && tok.value === "var") {
      if (next?.kind === "punct" && (next.value === "{" || next.value === "[")) {
        throw new Error(`Pure ES5 violation: destructuring var declaration at offset ${next.index}`);
      }
    }

    if (tok.kind === "ident" && !isPropertyName && tok.value === "catch") {
      if (next?.kind === "punct" && next.value === "{") {
        throw new Error(`Pure ES5 violation: optional catch binding at offset ${next.index}`);
      }
      if (
        next?.kind === "punct" &&
        next.value === "(" &&
        tokens[i + 2]?.kind === "punct" &&
        (tokens[i + 2].value === "{" || tokens[i + 2].value === "[")
      ) {
        throw new Error(`Pure ES5 violation: destructuring catch binding at offset ${tokens[i + 2].index}`);
      }
    }

    if (tok.kind === "ident" && !isPropertyName && tok.value === "for") {
      if (next?.kind === "punct" && next.value === "(") {
        let parenDepth = 1;
        let braceDepth = 0;
        let bracketDepth = 0;
        for (let j = i + 2; j < tokens.length && parenDepth > 0; j++) {
          const cur = tokens[j];
          if (cur.kind === "punct") {
            if (cur.value === "(") parenDepth++;
            else if (cur.value === ")") parenDepth--;
            else if (cur.value === "{") braceDepth++;
            else if (cur.value === "}") braceDepth = Math.max(0, braceDepth - 1);
            else if (cur.value === "[") bracketDepth++;
            else if (cur.value === "]") bracketDepth = Math.max(0, bracketDepth - 1);
          } else if (
            cur.kind === "ident" &&
            cur.value === "of" &&
            parenDepth === 1 &&
            braceDepth === 0 &&
            bracketDepth === 0 &&
            !(tokens[j - 1]?.kind === "punct" && tokens[j - 1].value === ".")
          ) {
            throw new Error(`Pure ES5 violation: 'for...of' loop at offset ${cur.index}`);
          }
        }
      }
    }

    if (tok.kind === "ident" && !isPropertyName && tok.value === "function") {
      let paramStart = i + 1;
      if (tokens[paramStart]?.kind === "ident") paramStart++;
      if (tokens[paramStart]?.kind === "punct" && tokens[paramStart].value === "(") {
        let j = paramStart + 1;
        while (j < tokens.length) {
          const cur = tokens[j];
          if (cur.kind === "punct") {
            if (cur.value === ")") {
              if (tokens[j - 1]?.kind === "punct" && tokens[j - 1].value === ",") {
                throw new Error(`Pure ES5 violation: trailing comma in parameter list at offset ${tokens[j - 1].index}`);
              }
              break;
            }
            if (cur.value === "{" || cur.value === "[" || cur.value === "=") {
              throw new Error(`Pure ES5 violation: ES6+ parameter syntax '${cur.value}' at offset ${cur.index}`);
            }
          }
          j++;
        }
      }
    }

    if (
      tok.kind === "punct" &&
      tok.value === "{" &&
      prev &&
      ((prev.kind === "punct" && OBJECT_LITERAL_PRECEDING_PUNCT.has(prev.value)) ||
        (prev.kind === "ident" && OBJECT_LITERAL_PRECEDING_KEYWORDS.has(prev.value)))
    ) {
      validateObjectLiteral(tokens, i);
    }
  }

  // Ensure the script parses cleanly as valid JavaScript without executing it.
  new Function(source);
}
