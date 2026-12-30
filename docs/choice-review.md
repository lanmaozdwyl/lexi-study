# 词舟 · 选择题审校工作表

用本机 Chrome 打开 `choice-review.html`，允许 JavaScript。文件已经包含三册 150 题、600 个选项与原题解析，完全离线运行，无需网络、网站或账号。筛选与切换只影响当前页面。纸面空栏供手写，页面不接收、上传或保存批注。

## 找题和打印

1. 先选词书或主题。选定词书后，主题列表只显示该册的五个主题（全册共 15 个主题）。换书时原主题若不适用会清空，题号保持不变。
2. 输入题号可进一步缩小范围。`D05` 和 `d5` 都指日常生活第 5 题。只填 `05` 可同时查阅各册同一序号的题，仍受词书与主题限制。只输入 `D`、`S` 或 `W` 可看相应整册。按 `Tab` 移动焦点，`Enter` 或 `Space` 激活按钮。
3. 切换「题面」与「答案核对页」。页面和 `Cmd/Ctrl + P` 只挂载当前所选一侧，切换时保留筛选范围；题面不标出正确项，也不含原题解析。
4. 检查「打印范围」显示的实际题数与页数。无结果时打印按钮不可用。「清空筛选」恢复全部 150 题。浏览到末尾可以点「↑ 回到筛选」。
5. 点击「打印题面」或「打印答案核对页」，选择 **A4 纵向**、默认边距、100% 缩放，关闭浏览器页眉和页脚，以免印出本机路径。每页重复打印范围与页码。请先核对打印预览，系统字体、纸张或缩放变化可能影响分页。
   - **题面每页 2 题**：全册 75 页，单册 25 页，单个主题 5 页，跨册同序号（3 题）2 页，单题 1 页。每题高亮原句目标词，按站内试学与正式练习的实际作答顺序（`choiceOrder(word.id)`）排列 A–D 选项，保留**多解与依据**、**难度**、**修改意见**三栏手写区。
   - **答案核对页每页 5 题**：全册 30 页，单册 10 页，单个主题 2 页，跨册同序号 1 页，单题 1 页。按相同题号给出正确项、三个干扰项与原题解析。

|题号|词书|原题与选项来源|
|---|---|---|
|D01–D50|日常生活|[日常 CSV](../public/wordbooks/daily-life-50.csv)|
|S01–S50|学习与校园|[校园 CSV](../public/wordbooks/study-campus-50.csv)|
|W01–W50|职场沟通|[职场 CSV](../public/wordbooks/workplace-50.csv)|

每册从第一条数据编为 01，含表头的 CSV 行号为序号加一。三份原始文件均有 SHA-256 校验，内容变化会中止生成，需人工复核来源和编号。导入预览采用另一选项顺序，本表以站内练习实际展示的选项顺序重算正确项字母与 A–D 位置，逐项与原题一致。

## 手写建议

- **多解与依据**　先遮词或代入各选项，圈出除目标义外在当前语境也能成立的释义，并写明句中依据。
- **难度**　记录干扰项偏易、偏难或跨度过大的判断。
- **修改意见**　写出建议改动哪一项、改为什么及理由，保留题号便于回查。

本工作表不自动裁决、替题或回写学习记录，排除 [11 道修订候选](content-quality-review.md#十一题待审稿)，未接入站点和服务工作线程。需要核对第二例句时用 [第二例句审校工作表](example-review.md)，需要检查盲测分歧时用 [盲测审校清单](review-packet.md)。浏览器的打印历史、另存的 PDF 和纸张需自行保管。

## 离线生成与复验

在独立源码副本使用 Node.js 22.6 或更新版本和本机已有的依赖缓存。输出只接受本人在 `/tmp` 直接新建的私有空目录，拒绝链接、重复使用或覆盖文件。临时目录可能被系统清理。

```sh
npm ci --offline --no-audit --no-fund
ROOT="$(mktemp -d /tmp/lexi-choice-review.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types scripts/build-choice-review.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/choice-review.html"
```

以下检查在同一终端执行。使用无人占用的构建目录。浏览器脚本将生成文件与当前源码逐字比对，在断网环境复验 320、390、1280px，保存截图、五种打印范围的题面与答案共 10 份 PDF（合计 152 页）及样本索引到新建的 `browser-*` 目录。打印按钮由测试拦截，PDF 由 Chrome 实际排版，随后由 `tools/choice-review/check-print.py` 核对题号、选项、答案隐藏、解析、手写栏与 A4 边距。每套浏览器前后核对四个外壳文件的 SHA-256。

```sh
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LEXI_DATA_DIR="$ROOT/database" LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_APP_ORIGIN="http://127.0.0.1:42113" LEXI_PWA_ORIGIN="http://127.0.0.1:42113"
mkdir "$ROOT/database" "$ROOT/history9"
git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public | tar -x -C "$ROOT/history9"
export LEXI_V4_PUBLIC="$ROOT/history9/public"
node --experimental-default-type=module --experimental-strip-types --test tests/choice-review.test.ts
npm run build
node --experimental-default-type=module --experimental-strip-types scripts/build-choice-review.mts --check-build
shasum -a 256 public/sw.js public/offline.html public/offline-store.js public/offline-study.js > "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/choice-review-browser.mjs --root "$ROOT"
/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python tools/choice-review/check-print.py "$ROOT"/browser-*
shasum -a 256 -c "$ROOT/shell.sha"
```

隔离扫描检查 `.next` 顶层文件及 `static`、`server`、`public` 中的路径和已知工作表标记，含常见 Unicode 转义。它不覆盖任意编码。其余四项工具均用各自的新目录，详见 [窗口 C 验收记录](parallel/choice-review.md)。
