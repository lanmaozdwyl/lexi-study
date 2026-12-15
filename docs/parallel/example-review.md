# 词舟 0.14.0 · 窗口 C · example-review

## 开工 · 2026-12-14（America/Los_Angeles）· WIP

- 目标为三册 150 题的独立离线审校工作表，按 D/S/W 与书内序号核对原语境、释义和第二句。打印人工记录，不判断教学质量，不改原题或接入站点。
- 当前聊天 `01a27805-d117-7811-bfef-56646fb1dcd0`。查最近聊天、附件、worktree、分支、提交、报告和临时根，未发现同任务现场。主目录 main 4695265 有三项原文件，暂存为空。参考树 135365b 干净，已读其 0.14 提示词 C 段与 0.13 最终复验记录。
- 从 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4` 新建 `codex/example-review`，目录 `/Users/lanmao/.codex/worktrees/example-review/lexi-study` 已挂接，初始 HEAD、分支符合，暂存、未暂存、未跟踪及合并状态均为空。
- `mktemp -d /tmp/lexi-example-review.XXXXXX` 得 `/tmp/lexi-example-review.bCWSY5`。留空待首次生成。LEXI_DATA_DIR 为其 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42103，LEXI_ISOLATED_PREVIEW=1。42103 空闲，尚未启动进程或建库。保留所有原服务，包括 3000、41961、42035。无正式库操作或备份。
- 主目录保护文件只读 SHA-256 如下，未复制或暂存。

|路径|开工 SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

本次只写报告与本树 HANDOFF。下一步离线安装，核对正式内容和编号，再分阶段实现、测试生成、过滤、打印分页、隔离扫描，跑通用检查及五套串行浏览器。风险包括错配、混入候选、覆盖已有文件、筛选和纸面不符。尚无功能验收。开工轮数本地记录估计 1，预警 80，非后台压缩。

中断时确认本窗口已停写，再查聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、报告、临时目录和进程归属。保留原树、暂存和证据。临时文件可能被系统清理，未随 Git 保存。

## 一 · 正式材料和题号 · 已验数据层

开工提交 bd8b23b。Node 22.24.0，npm 10.9.9。独立 npm ci --offline --no-audit --no-fund 装入 357 包，已有 ESLint 同伴版本警告，未改依赖。安装后第一次用旧目录名查指南失败，按实际目录读 Next app/getting-started/project-structure、api-reference/file-conventions/public-folder、guides/testing/playwright，工具在 app 与 public 外。

核对内容审查、原质量脚本、三册 CSV、两份补句和原清单文档，逐行另对照审校表中的 150 个编号及拼写。新增 tools/example-review/data.mts 和 tests/example-review.test.ts。固定五文件字节，按文件绑定前缀，以现有导入器算书号，按词条编号和拼写找第二句，保留实际 CSV 行号。生成输入无候选。三册各五主题，每主题十题。

`node --experimental-default-type=module --experimental-strip-types --test tests/example-review.test.ts` 4/4，含原质量验证、运行时逐条对照、11 道候选排除、调序及异常夹具。文件级 ESLint、next typegen 和 tsc --noEmit 通过。轮数本地估计 10。尚未生成 HTML 或启动预览，下一步实现筛选、打印、受限生成器与构建扫描。

## 二 · 单文件与打印布局 · 已验生成器，浏览器及生产扫描待验

数据提交 a41fde7。新增 scripts/build-example-review.mts 与 tools/example-review 下的 index.html、styles.css、app.js，扩展专项。哈希约束的内联脚本与样式，正文用文本节点，按同一批已选条目每两题排一张，显示实际连续或离散题号。题号空白显示全部，05 跨册，D05 单题。筛选在本页内存，四栏仅供纸笔。

`node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --out "/tmp/lexi-example-review.bCWSY5"` 首次生成 example-review.html，权限 0600，SHA-256 dbbbc136db359f5a32b28d456777d6d6cb218a0817f326203fd84cbd0b80d906。随后创建 database、logs、history9，git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public 至 history9。外壳基准 logs/shell.reference。未起服务。

专项 9/9，见 logs/data-html.log。覆盖模板转义、无存储和网络接口、生成一致性、非空/非专用目录、并发独占写、四处扫描正反夹具。首次 lint 提示入口未使用，改为内联模块导出后文件级 ESLint 与 tsc --noEmit 通过。轮数本地估计 19。待真实断网交互、PDF、原工具及通用生产回归。

## 三 · 浏览器与 PDF 初验

生成器提交 889624e。新增 tests/example-review-browser.mjs、docs/example-review.md。用下节共同环境在本树执行 `node --experimental-default-type=module --experimental-strip-types tests/example-review-browser.mjs --root "$ROOT"`，Chrome 159.0.8154.59 断网。logs/preview-1.log 与 .before/.after，四文件前后 8/8 一致。证据 browser-ZtGqil，18 张截图及 5 份 PDF。三种宽度实际逐题对照两句、词义、题号与出处、标记和四栏，遍历 15 主题与三册，检查重置、冲突、刷新、触控与键盘、D01、W50、S06 撇号、W34 长句。无溢出或意外请求，Cookie、本地及会话存储、IndexedDB、Cache Storage 均为空。按钮以拦截 window.print 计数，另用 Chrome page.pdf 实际打印，未打开系统打印对话框。

pdfinfo 与 pdftoppm 核对 A4，首张、长句等肉眼复核。首次 pdf-check.py 文本比对遇到 PDF 字体映射的“⻚”与“页”不同，pdfminer 另有 FontBBox 警告。保留原脚本和 logs/preview-pdf.log。对四个部首形式做等价转换后，pdf-verify.py 逐页按坐标比对页码、范围、实际题号、CSV 行号、词义、原句、补句、四栏文字及横线，108 页全过，最小实测距离约 13.9 mm。见 logs/preview-pdf-2.log。只调整本机校验程序，没有替换 PDF 或放宽内容检查。轮数本地估计 30。待从本阶段提交独立归档，复测通用项、四种工具扫描与五套串行 Chrome。

## 四 · 独立生产构建、通用检查与隔离

功能与测试固定为 `e175507b1fb90709e231caf0d4a8e21a8af2a41e`。从此提交导出到本轮全新 site。两套 node_modules 互相独立。生产构建 ID Lxa6m6Dl52omqbcmK0Z4U，52/52。npm test 249/249，失败、跳过均 0。本任务 9/9，五专项 41/41，均包含在总数内。lint、tsc --noEmit、API（脚本自选回环 57117，合成库及临时备份）、词书、内容、质量与仅注入本地响应的 AI 测试全过。旧 test:content 只含前两册 100 条补句，test:quality 才覆盖 150 词 300 句。扫描顺序为原盲测 1026，汇总、清单、工作表各 1035 个文件，均未匹配隔离标记。日志在根目录 logs/status、各检查同名 .log、scan-*.log。未在已有服务目录构建。

### 参数与复验

下列为实际参数，按依赖顺序整理。重跑需换新根与空闲端口，不覆盖保留的证据。先在任务树执行。首次 --out 与外壳基准在第二阶段完成，预验直接使用本树，生产复测切到 site。旧工具实际另开三个全新根，生成与通用检查互不依赖。

```sh
set -e
export ROOT=/tmp/lexi-example-review.bCWSY5 LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_DATA_DIR="$ROOT/database" LEXI_APP_ORIGIN=http://127.0.0.1:42103 LEXI_PWA_ORIGIN=http://127.0.0.1:42103
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' LEXI_V4_PUBLIC="$ROOT/history9/public"
node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --out "$ROOT"
mkdir "$ROOT/history9" "$ROOT/database" "$ROOT/logs"
git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public | tar -x -C "$ROOT/history9"
shasum -a 256 public/sw.js public/offline.html public/offline-store.js public/offline-study.js > "$ROOT/logs/shell.reference"
mkdir "$ROOT/site"
git archive e175507b1fb90709e231caf0d4a8e21a8af2a41e | tar -xf - -C "$ROOT/site"
unset LEXI_AI_API_KEY LEXI_AI_MODEL LEXI_AI_BASE_URL LEXI_QUALITY_LEGACY
export LEXI_QUALITY_SHOTS="$ROOT/quality-shots"
cd "$ROOT/site"
npm ci --offline --no-audit --no-fund
export TRIAL=/tmp/lexi-content-trial.m28Uvq SUMMARY=/tmp/lexi-trial-summary.xxe9jE PACKET=/tmp/lexi-review-packet.cD8fBX
node --experimental-default-type=module --experimental-strip-types scripts/build-content-trial.mts --out "$TRIAL"
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --out "$SUMMARY"
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --out "$PACKET"
npm test
node --experimental-default-type=module --experimental-strip-types --test tests/example-review.test.ts
node --experimental-default-type=module --experimental-strip-types --test tests/content-quality.test.ts tests/content-trial.test.ts tests/trial-summary.test.ts tests/review-packet.test.ts tests/example-review.test.ts
npm run lint
npm run build
node node_modules/typescript/bin/tsc --noEmit
npm run test:api
npm run test:wordbooks
npm run test:content
npm run test:quality
npm run test:ai
node --experimental-default-type=module --experimental-strip-types scripts/verify-content-trial-build.mts
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --check-build
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --check-build
node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --check-build
```

临时根选择命令为 `mktemp -d /tmp/lexi-代号.XXXXXX`，代号依次为 example-review、content-trial、trial-summary、review-packet。轮数本地估计 35。尚无本任务常驻进程。下一步仅为原质量浏览器短时起回环服务，接着按序复验四个独立工具，检查截图、外壳和 PDF。

<a id="example-review-final"></a>

## 五 · 本机验收完成，窗口 C 停止开发写入 · 2026-12-14

**待协调审阅。** 基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4，功能与测试 e175507b1fb90709e231caf0d4a8e21a8af2a41e。之后只追加报告和本树 HANDOFF。最终提交用 `git rev-parse codex/example-review` 固定。开发窗口仅当前聊天，无另开或委派。

### 串行回归与证据

在上节 site 和环境下运行。原质量脚本使用 127.0.0.1:42103，其余四套直接打开离线文件。下列启动行由本机 run-quality.py 直接创建子进程，等 /app 返回 200 后运行第一套，检查完外壳即停服，随后继续其余脚本。原质量脚本的可选旧版升级参数未启用，本任务不含跨版升级。每套独立上下文，日志名为 logs/final-代号.log。每次前后均重新计算四文件的 SHA-256，对比基准和前后结果，明细保留在同名 .before 和 .after，40/40 一致。初验另 8/8。五套的实际命令和校验在根下 browser-1.zsh 至 browser-5.zsh。

```sh
unset OPENAI_API_KEY
mkdir "$LEXI_QUALITY_SHOTS"
NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 42103
# 仅第一套需要上述进程
node --experimental-default-type=module --experimental-strip-types tests/content-quality-browser.mjs
node --experimental-default-type=module --experimental-strip-types tests/content-trial-browser.mjs --shots "$ROOT/content-trial-shots"
node --experimental-default-type=module --experimental-strip-types tests/trial-summary-browser.mjs --root "$SUMMARY" --trial "$TRIAL"
node --experimental-default-type=module --experimental-strip-types tests/review-packet-browser.mjs --root "$PACKET" --trial "$TRIAL" --summary "$SUMMARY"
node --experimental-default-type=module --experimental-strip-types tests/example-review-browser.mjs --root "$ROOT"
```

|按实际运行顺序|结果与证据位置|
|---|---|
|content-quality|通过。三种宽度、双句切换、50 条职场详情、四次本机朗读事件、回导与编辑。quality-shots 共 12 张。|
|content-trial|通过。22 题次、键盘触控、3 次下载，content-trial-shots 共 15 张。原脚本额外自行创建 /var/folders/cp/szmpplnn4h5fmv702rpywpm40000gn/T/lexi-content-trial.YvqGdH。|
|trial-summary|通过。实际演示导出和合成审阅，11 对及 8 类拒绝，/tmp/lexi-trial-summary.xxe9jE/browser-gvz8L4 共 18 张。|
|review-packet|通过。11 对 × 4 格 × 9 行、12 类拒绝和迟到读取，/tmp/lexi-review-packet.cD8fBX/browser-qebYkl 共 20 张。另核三份 6 页 PDF 逐页题号与人工判断、纸面备注数量。|
|example-review|通过。browser-lOjvhJ 共 18 张。用归档代码重算后确认 HTML 字节一致，三种宽度 150 条与 15 主题逐项检查通过。|

83 张截图均可解码，见 logs/screens.log。工作表 [HTML](/tmp/lexi-example-review.bCWSY5/example-review.html) 与 [样张目录](/tmp/lexi-example-review.bCWSY5/browser-lOjvhJ) 保留在临时根。all、campus、topic、last、fifth 依次为全册 75 页、学习与校园 25 页、W31–W40 主题 5 页、W50 单页、三册 05 共两页。执行 `/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 "$ROOT/pdf-verify.py" "$ROOT/browser-lOjvhJ"`，实际 108 页全部通过，最小实测边距约 13.9 mm，所有题号与双句、四个记录栏同页。见 logs/pdf-verified.log、logs/print.sha、样张目录 samples.json 和渲染的第 1、28、67、75 页与三册 05 末页。未进行实体打印、手机真机、Safari、真人盲测或教学质量审定。只验本机 Chrome 和离线文件，扫描限已知标记。工作表不会替换正式内容。

### 停写与恢复

- 42103 预览直接子进程当时为 57389，已核实父进程、工作目录和回环监听，测试后再次核对并主动 SIGTERM，退出 143。见 logs/child.log、logs/next.log。复核 42103 和 57117 均无监听，无本任务遗留运行进程。旧 3000、41961、42035 及其他服务未操作。保留本轮临时库、历史外壳归档、生产归档与各测试证据。
- 主目录保护文件三项 SHA-256 对照开工完全一致，见 logs/main-final.log。相对基线只改本树 HANDOFF 并添加本任务 9 个文件。无其他暂存、未提交或未跟踪项，忽略项为本树 node_modules、.next、next-env.d.ts、tsconfig.tsbuildinfo。无正式库访问、数据迁移、版本变更、合 main、推送或发布。轮数收尾前本地记录估计 43，未达预警。
- 下一步由总协调在四窗口均明确停写后固定各分支精确 HEAD，审查 diff，用新目录独立复验再决定纳入。可在集成文档的独立工具区链接 [操作说明](../example-review.md)。当前分支和临时根保留，停止开发写入。
