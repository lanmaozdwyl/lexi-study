# 词舟 · 第二例句审校工作表

用本机 Chrome 打开 `example-review.html`，允许 JavaScript。文件已经包含三册 150 题和 300 条语境，无需网络、网站或账号。筛选只影响当前页面。纸面空栏供手写，页面不接收或保存批注。

## 找题和打印

1. 先选词书或主题。选定词书后，主题列表只显示该册的五个主题。换书时原主题若不适用会清空，题号保持不变。
2. 输入题号可进一步缩小范围。`D05` 和 `d5` 都指日常生活第 5 题。只填 `05` 可同时查阅各册同一序号的题，仍受词书与主题限制。只输入 D、S 或 W 可看相应整册。按 Tab 移动焦点，Enter 或空格激活按钮。
3. 检查「打印范围」显示的实际题数与题号。无结果时打印按钮不可用。「清空筛选」恢复全部 150 题。浏览到末尾可以点「回到筛选」。
4. 点击「打印当前范围」，选择 A4 纵向、默认边距、100% 缩放，关闭浏览器页眉和页脚，以免印出本机路径。每页重复范围与页码，每题保留题号、出处、两句和四个手写栏。全册 75 页，单册 25 页，单个主题 5 页，单题 1 页。请先核对打印预览，系统字体、纸张或缩放变化可能影响分页。

|题号|词书|正式语境与词义|第二例句|
|---|---|---|---|
|D01–D50|日常生活|[日常 CSV](../public/wordbooks/daily-life-50.csv)|[日常与校园补句](../content/second-examples.json)|
|S01–S50|学习与校园|[校园 CSV](../public/wordbooks/study-campus-50.csv)|[日常与校园补句](../content/second-examples.json)|
|W01–W50|职场沟通|[职场 CSV](../public/wordbooks/workplace-50.csv)|[职场补句](../content/workplace-second-examples.json)|

每册从第一条数据编为 01，含表头的 CSV 行号为序号加一。原书按文件确定前缀，补句按书号、词条编号和拼写配对。五份原始文件有 SHA-256 校验，内容变化会中止生成，需人工复核来源和编号。

## 手写建议

- **线索**　圈出能说明目标义的词组，记下缺失的场景信息。
- **双解**　写下可能成立的另一种解释和依据。
- **用法**　核对词性、搭配、语体和指代在两句中是否一致。
- **修改意见**　写出建议措辞和原因，保留题号，便于回查。

第二例句供换句练习，原题解析和干扰项只用于原语境。[11 道修订候选](content-quality-review.md#十一题待审稿)不进入工作表。需要检查盲测分歧时另用[盲测审校清单](review-packet.md)。工作表不自动评判、替题或回写学习记录，未接入站点和服务工作线程。浏览器的打印历史、另存的 PDF 和纸张需自行保管。

## 离线生成与复验

在独立源码副本使用 Node.js 22.6 或更新版本和本机已有的依赖缓存。输出只接受本人在 /tmp 直接新建的私有空目录，拒绝链接、重复使用或覆盖文件。临时目录可能被系统清理。

```sh
npm ci --offline --no-audit --no-fund
ROOT="$(mktemp -d /tmp/lexi-example-review.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/example-review.html"
```

以下检查在同一终端执行。使用无人占用的构建目录。浏览器脚本将生成文件与当前源码逐字比对，在断网环境复验 320、390、1280px，保存截图、五种打印范围的 PDF 及对应题目到新建的 `browser-*` 目录。打印按钮由测试拦截，PDF 由 Chrome 实际排版。每套浏览器前后核对四个外壳文件的 SHA-256。

```sh
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LEXI_DATA_DIR="$ROOT/database" LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_APP_ORIGIN="http://127.0.0.1:42103" LEXI_PWA_ORIGIN="http://127.0.0.1:42103"
mkdir "$ROOT/database" "$ROOT/history9"
git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public | tar -x -C "$ROOT/history9"
export LEXI_V4_PUBLIC="$ROOT/history9/public"
node --experimental-default-type=module --experimental-strip-types --test tests/example-review.test.ts
npm run build
node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --check-build
shasum -a 256 public/sw.js public/offline.html public/offline-store.js public/offline-study.js > "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/example-review-browser.mjs --root "$ROOT"
shasum -a 256 -c "$ROOT/shell.sha"
```

隔离扫描检查 .next 顶层文件及 static、server、public 中的路径和已知工作表标记，含常见 Unicode 转义。它不覆盖任意编码。其余三项工具均用各自的新目录，详见[窗口 C 验收记录](parallel/example-review.md)。
