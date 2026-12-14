# 窗口 C · review-packet · 2026-12-14 洛杉矶

从一份匿名汇总生成可离线打印的 11 对人工审校清单。全程只在窗口 C 工作，按时间顺序追加记录，以末节为准。

## 初始化 · WIP

- 聊天 `01a27541-60ce-7f70-975a-56d68374eb32`。已核对最近聊天及附件、主仓与参考树交接、工作树清单、分支、历史、索引、工作区、报告、临时目录和监听。未发现同任务现场。按 `/Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md` 窗口 C，从指定 0.12.0 验收提交 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787` 新建并挂接 `/Users/lanmao/.codex/worktrees/review-packet/lexi-study`。分支 `codex/review-packet`，已核对分支、HEAD、空索引差异及干净工作区。
- 本任务 `/tmp/lexi-review-packet.hzwwNg`，临时库在其 `database` 子目录，日志在 `logs`。原盲测、原汇总各用新根 `/tmp/lexi-content-trial.a96wCs`、`/tmp/lexi-trial-summary.JuSxI8`。三者均用 mktemp -d。两个 origin 均为 `http://127.0.0.1:42033`，LEXI_ISOLATED_PREVIEW=1。开工未启动任何服务，42033 空闲。首查 lsof 见 3000、41961，未操作已有进程或其他保留端口。
- 主目录 main 的两项 CSV 有修改，tests/integration-browser.mjs 未跟踪，暂存为空。仅只读核对 SHA-256，存于临时根 main.sha。

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

仅写本报告、HANDOFF.md 及新增 tools/review-packet/、scripts/build-review-packet.mts、docs/review-packet.md、tests/review-packet.test.ts、tests/review-packet-browser.mjs。页面产物只进临时根。不改站点、原工具、协议、正式题目、版本、依赖或原测试。风险包括损坏汇总被误读、演示混算、读取竞态和打印截断。待离线安装、读原协议与测试、实现、专项、站点隔离及通用复验。只用演示和标明的合成数据及模拟 AI，不接触正式库。

恢复前确认本窗口停写。复用原树、分支、索引和临时根，查 `git status -sb -uall`、暂存和未暂存差异、历史、未完成合并、日志与进程归属。按末节及 HANDOFF 继续，不从 main 重建。compact-before-limit 开工本地估计 3 次，每约 10 次及收尾复查，80 次预警。

## 一 · 核对来源并校验汇总

开工提交 bb8a94a0c9f5e03b36283e42c3af50b791a61933。Node 22.24.0，npm 10.9.9。离线安装 357 个包，已有 ESLint peer 警告，锁文件未变。已读两份工具说明、汇总代码、原两套单测及浏览器脚本，核对了原版计划与导出。按下文复现命令生成两份原 HTML。原 content-quality、content-trial、trial-summary 单测合计 23/23。

新增 tools/review-packet/core.js 和 tests/review-packet.test.ts。只收 v1、固定材料摘要和 11 个题号。128 KiB 上限覆盖旧工具 200 份合成记录的缩进汇总。校验两组字段、拒绝原因、文件数、完成情况、各格分子分母、每题换版、每轮 5–6 题分配、版次小计和总计。拒绝重复键、未知字段、无纳入文件及非导出器的数字写法。只向页面提供自选审阅计数和演示纳入份数。汇总能校验内部一致性，不能回溯每人或证明来源。

新增专项 6/6、文件级 ESLint 通过。初次 tsc 缺 PageProps、LayoutProps 且测试动态索引过宽，见 logs/core-tsc.log。用 node node_modules/next/dist/bin/next typegen 生成路由类型并收窄测试索引，重跑专项、ESLint 与 tsc --noEmit 通过，见 logs/core2-*。未启服务。下一步制作单文件、一键清空、打印和站点隔离检查。

## 二 · 离线页面、生成器与扫描

校验提交 ba1d149cd18a8625626b4ad5aa6fbcddceac4bc6。新增工具模板、样式、应用、生成脚本与两项生成/隔离单测。每次只读一份，打开文件后即清除输入框。切换、清空和离页使旧读取作废。两轮各表列出两版，分母为零显示横线，零计划明确标缺样本。演示组只标份数。A4 纸面提供判断及备注行。内联脚本和样式按哈希授权，禁用连接。生成器仅允许 /tmp 下专属临时根，不覆盖已有文件。扫描串联原两类检查并检查站点输出和 public。

原 trial-summary-browser 初跑通过，含两次演示导出及两次真实汇总下载，见 /tmp/lexi-trial-summary.JuSxI8/browser-0TV1RF。用其合成混合汇总在 Chrome 初查打印 6 页，初稿和证据在 initial/。320px 首屏初图底部有重复像素，待用独立视口复验。已调整打印边线、分母说明和首题空行，临时根成品已重新生成。专项 8/8、文件级 ESLint 与 tsc 通过，见 logs/page2-*。待补浏览器专项与文档，独立归档复验生产构建、外壳和通用测试。

## 三 · 全链路初验与说明

页面和生成器提交 1554ddbc276b627ea3f191c8ed8c1fcf1a3d1095。新增 tests/review-packet-browser.mjs、[工具说明](../review-packet.md)，并补充上游整批字节约束及跨轮缺口校验。部分文件每轮同一版本最多 6 次，两个相应轮次的缺口要放回同一组文件才能成立。增加第 7 次即拒绝的合成用例。专项 9/9，四类合计 32/32，文件级 ESLint、tsc 成功。

浏览器首次检查 file: 下的 getRegistrations 被 Chrome 拒绝，见 logs/browser1.log。改用隔离上下文 serviceWorkers 与页面 controller，另查请求、错误、Cookie、两类存储、IndexedDB、缓存和下载。第二次 browser-x5iknT 成功。初图重复像素在各宽度独立上下文未复现。Poppler 渲染，pdfplumber 初查对 Chrome 字体的部首兼容字符匹配失败，NFKC 规范化后 18 页题号、手写栏和边距通过。检视可见字形正常。补完跨轮检查后再测见 browser-QAOp4n、logs/browser3.log 和 logs/special2.log。只用演示与合成夹具，尚无真人结论。待固定提交独立复验。

## 四 · 独立验收通过，停止开发写入，待总协调审阅

功能及测试提交 `c6932ac26939c1ff3ae08030db8623dfed8f76aa`，此后仅报告和本树交接。最终交付提交用 `git rev-parse codex/review-packet` 核对。独占源码副本 `/tmp/lexi-review-packet.hzwwNg/accepted/site` 从上述功能提交按 git archive 导出，独立离线安装。构建 ID `lYc-3SO81h8byur1AeQtL`。Node 22.24.0、npm 10.9.9、Next 16.5.1、Chrome 159.0.8154.59。本站版本由协调统一处理，本窗口保留 0.12.0。

- [打开单文件](/tmp/lexi-review-packet.hzwwNg/review-packet.html)，25,244 字节，SHA-256 `2e8c5e1eb05fe23bb1f5e5e2258cba038af54e6747bcb8c7254e8c15b8748af4`。三份临时 HTML 均由浏览器脚本在使用前与该提交的源码生成值逐字比对。最终清单仅在任务临时根。目录可能被系统回收，可从源码重建。
- 通用检查全部通过。npm test 223/223，失败和跳过均为 0。清单 9/9，四项专项 32/32，均包含在总数中。lint、52/52 页生产构建、tsc、API（127.0.0.1:58674，原脚本自建临时库、备份并清理）、两册原词书、内容扩展、内容质量和本地注入模拟 AI 通过。三册 150 词、300 个可挖空语境，11 对待审稿未替换，真实模型调用 0 次。
- 生产构建后扫描原候选 1020、汇总 1029、审校清单 1029 项。网站回归后连同新产生的服务端输出复扫 1675、1684、1684 项。均未匹配工具或候选标记。扫描针对已知文件名、文本和常见转义，不能证明任意编码均可识别。
- 原 content-quality、content-trial、trial-summary 及新增 review-packet 浏览器脚本串行 4/4 通过。各套前后四份外壳 SHA-256 共 32 项一致。原内容质量回归用临时账号，覆盖 50 个词条、切换例句、语音、答题、CSV 往返及编辑。原盲测覆盖 22 次展示及三次下载，原汇总另有两份实际演示和两次汇总下载。
- 新脚本实操原盲测页面导出一份带测试备注的演示答卷，再用原汇总页面下载仅演示、合成混合、合成 200 份三份汇总。分别验证自选审阅 0、2、200 份。三种宽度逐格核对 11 对 × 两个轮次 × 两个版本 × 九行。实测键盘与模拟触控、重复、12 类拒绝、无旧表残留、清空、重选、模拟 pagehide、迟到成功/异常与刷新。离线页未见额外请求、控制台错误、Cookie、Web Storage、IndexedDB、缓存或 SW 控制，清单没有主动下载。
- A4 纵向打印通过。三种各 6 页，首张 D05 及说明，后续每张两对。按 18 页检查题号、两表同页、手写栏、文字边界及敏感标记，渲染后抽查首页、末页、混合样张及窄屏截图。按钮调用只在测试中拦截确认，实际布局由 Chrome 打印引擎输出 PDF。未使用物理打印机、真机或 Safari。仅用演示和合成夹具，无真人盲测或教师审校结论。自选用途无法核验人数和资质，汇总仅能校验可观测的一致性，无法鉴定来源。
- 本窗口直接启动的 Next 子进程 PID 3517 仅监听 127.0.0.1:42033。按 cwd、监听及打开的 `/tmp/lexi-review-packet.hzwwNg/database/lexi.sqlite` 核实后正常发 SIGTERM，已等待退出。复查 42033 和临时 API 58674 均无监听。无自有服务或待运行操作。保留所有既有进程和工作树。主目录三个保护项收尾 SHA-256 一致，索引未变。未读取或更改正式库，无需对其备份。未改原工具、原测试、网站入口、依赖、版本、SW、协议或题库，未切站、合 main、推送或发布。
- 交接前本地估计 53 次，未到预警。已完成窗口 C 授权范围，收尾提交后停止写入。请总协调固定交付 HEAD 后独立审查、复验，按计划仅在文档提供入口。

### 证据位置

以下除另列者外相对于 `/tmp/lexi-review-packet.hzwwNg`。保留早期及失败证据，不在原路径重新覆盖。

|项目|路径|
|---|---|
|固定提交、命令、结果和各步日志|accepted/source、accepted/accept.sh、accepted/browser.sh、accepted/check-quality.py、accepted/results、accepted/logs/|
|主目录及外壳核对|main.sha、shell.sha、accepted/logs/shell-checks.log|
|原内容质量、原盲测|content-quality-shots/（12 张）、content-trial-shots/（15 张）|
|原汇总|/tmp/lexi-trial-summary.JuSxI8/browser-ltfN5V/（18 张及下载文件）|
|清单最终截图、演示、合成汇总和样张|browser-pC80ac/（20 张，三份 PDF，文件名按 demo 和 synthetic 区分）|
|打印核验|accepted/print-check.sh、accepted/logs/print-check.log、accepted/print-and-screen.sha、browser-pC80ac/print-check/（渲染 18 页和三张整套缩略图）|

### 独立复验命令

从窗口 C 工作树执行，先确认 42033 可用。以下使用全新临时根重现本轮结果。开发时已在工作树中生成三份 HTML，最终独立验收使用同一批文件并比对源码。原 content-trial-browser 还会自行生成一份系统临时副本。本次在 `/var/folders/cp/szmpplnn4h5fmv702rpywpm40000gn/T/lexi-content-trial.pjd0Ym`。

```sh
set -e
ROOT="$(mktemp -d /tmp/lexi-review-packet.XXXXXX)"
TRIAL="$(mktemp -d /tmp/lexi-content-trial.XXXXXX)"
SUMMARY="$(mktemp -d /tmp/lexi-trial-summary.XXXXXX)"
export LEXI_DATA_DIR="$ROOT/database" LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
mkdir "$LEXI_DATA_DIR"
export LEXI_APP_ORIGIN=http://127.0.0.1:42033 LEXI_PWA_ORIGIN=http://127.0.0.1:42033
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
unset OPENAI_API_KEY LEXI_AI_API_KEY LEXI_QUALITY_LEGACY
A="$ROOT/accepted"
mkdir -p "$A/site" "$A/logs"
git archive c6932ac26939c1ff3ae08030db8623dfed8f76aa | tar -xf - -C "$A/site"
cd "$A/site"
npm ci --offline --no-audit --no-fund
node --experimental-default-type=module --experimental-strip-types scripts/build-content-trial.mts --out "$TRIAL"
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --out "$SUMMARY"
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --out "$ROOT"
npm test
npm run lint
npm run build
node node_modules/typescript/bin/tsc --noEmit
npm run test:api
npm run test:wordbooks
npm run test:content
npm run test:quality
npm run test:ai
node --experimental-default-type=module --experimental-strip-types --test tests/review-packet.test.ts
node --experimental-default-type=module --experimental-strip-types --test tests/content-quality.test.ts tests/content-trial.test.ts tests/trial-summary.test.ts tests/review-packet.test.ts
node --experimental-default-type=module --experimental-strip-types scripts/verify-content-trial-build.mts
node --experimental-default-type=module --experimental-strip-types scripts/build-trial-summary.mts --check-build
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --check-build
shasum -a 256 public/sw.js public/offline.html public/offline-store.js public/offline-study.js > "$ROOT/shell.sha"
export LEXI_QUALITY_SHOTS="$ROOT/content-quality-shots"
mkdir "$LEXI_QUALITY_SHOTS"
```

仅 content-quality-browser 需要站点服务。在同一环境的独占副本执行下列启动命令，确认就绪后运行下一段。完成该套后仅停止自己直接启动并核实归属的这个进程。实际验收由 accepted/check-quality.py 启停，启动参数如下。

```sh
NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 42033
```

下面在同一组环境变量和源码副本中依次运行。首套结束且核对外壳后即可停站，其余三套直接读取本机文件。实际执行的前后校验结果在 accepted/logs/shell-checks.log。

```sh
shasum -a 256 -c "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/content-quality-browser.mjs
shasum -a 256 -c "$ROOT/shell.sha"
shasum -a 256 -c "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/content-trial-browser.mjs --shots "$ROOT/content-trial-shots"
shasum -a 256 -c "$ROOT/shell.sha"
shasum -a 256 -c "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/trial-summary-browser.mjs --root "$SUMMARY" --trial "$TRIAL"
shasum -a 256 -c "$ROOT/shell.sha"
shasum -a 256 -c "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types tests/review-packet-browser.mjs --root "$ROOT" --trial "$TRIAL" --summary "$SUMMARY"
shasum -a 256 -c "$ROOT/shell.sha"
node --experimental-default-type=module --experimental-strip-types scripts/build-review-packet.mts --check-build
```

打印额外核验在本次临时根设置 `export ROOT=/tmp/lexi-review-packet.hzwwNg`，使用 `zsh "$ROOT/accepted/print-check.sh"`。该辅助脚本指向本次证据目录，新建验收时改用新 browser-* 路径。脚本以 `pdftoppm -png -scale-to 960` 渲染，再用 pdfplumber 按页核对。无需安装项目依赖或改动工具即可直接打开成品。
