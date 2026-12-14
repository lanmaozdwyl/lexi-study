# 词舟 0.12.0 窗口 C · trial-summary

## 现场与接手 · 2026-12-14 洛杉矶

- 本窗口 `01a2740f-bdc6-7aa2-8dd7-1beed84d3576` 独立执行。工作树 `/Users/lanmao/.codex/worktrees/trial-summary/lexi-study` 已挂接，分支 `codex/trial-summary`，固定基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。参考树 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study` 在 6f804a7，按其 docs/parallel/v0.12-prompts.md 窗口 C 复验。
- 新建临时根 `/tmp/lexi-trial-summary.Qw6c9M`，LEXI_DATA_DIR 使用其 database，日志在 logs。旧工具单独生成到 `/tmp/lexi-content-trial.oS4hmK`。LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41993`，LEXI_ISOLATED_PREVIEW=1。41993 开工空闲，未启动服务。保留既有 3000、41932、41945、41961、41965、41985 和其他服务。
- 恢复前先确认上个窗口停写，查聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、合并状态、本报告、HANDOFF、临时目录与监听归属。沿用原树和现场。不能按历史 PID 停进程。仅本地提交，禁止操作正式库、切站、推送、发布或合 main。轮数用 compact-before-limit，开工本地估计 1 次，80 预警。

## 初始化 · WIP

查过近期聊天、附件、分支、工作树、报告历史及临时根，无同任务现场。从主树按指定基线建树，分支和 HEAD 匹配，无未提交项或待合并。主树 main 为 4695265，暂存为空，仅只读核对三项原文件的 SHA-256。

|主树路径|SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs（未跟踪）|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

本阶段只写报告和本树 HANDOFF。下一步离线安装并核对旧盲测实际导出，再在 tools/trial-summary/、scripts/build-trial-summary.mts、docs/trial-summary.md 与 tests/trial-summary.test.ts、tests/trial-summary-browser.mjs 实现和验证。目标为本地单 HTML。防止异版、缺失或重复污染计数，严格分开 demo 和自选 review、两个版本与两次展示。无法从匿名文件推断人数、真实性或教学效果。待验专项、通用命令、三套 Chrome 与站点隔离，尚未做真人试验或改题。

## 阶段一 · 文件校验与匿名计数

- 初始化 4684ca4 后在本树执行 npm ci --offline --no-audit --no-fund。Node 22.24.0、npm 10.9.9，离线安装 357 包，既有 ESLint 插件 peer 警告见 logs/ci.log，依赖未改。已查 Next 16.5.1 app/getting-started/project-structure.md 和 app/guides/production-checklist.md，工具独立于 Next。
- 读取旧说明、模板、样式、逻辑、生成器和 Chrome 测试，用原 scripts/build-content-trial.mts 在旧工具专用根生成 content-trial.html。11 对的材料 SHA-256 为 `c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e`。
- 新增 tools/trial-summary/core.js 与 tests/trial-summary.test.ts。逐文件严格解码及校验，用原 createPlan 复算 22 个位置和选项。选择、命中标记和五类源计数须一致。拒绝无法揭晓的空答卷和额外字段。按完整 JSON 内容批内去重，排版和对象键序不影响，相同种子或相同选择本身不去重。仅保留分组计数，输入上限 200 份、单份 128 KiB、总计 8 MiB。
- 6/6 合成专项、文件级 ESLint、next typegen 后 tsc --noEmit 通过。固定部分样本为单选命中 1/2、双选含目标 1/2、未命中 2/4、无法判断 1/22、跳过 1/22、未作答 16/22。日志在 logs/{unit-core,lint-core,typegen,types-core}.log。轮数上次本地估计 11。后续 WIP 为独立 HTML、实际演示交叉导出、浏览器及通用回归。

## 阶段二 · 单文件页面与生成器

- 在 412f8c8 上新增 tools/trial-summary/{index.html,styles.css,app.js}、scripts/build-trial-summary.mts 并扩展专项测试。复用原生成器及展示算法，固定材料摘要，只嵌入选项与目标义等校验用字段。目录检查后独占创建，已有文件拒绝覆盖。站点扫描沿用旧检查，再查汇总标记、文件名与摘要。
- 主动多选，每次替换上一批。分用途、题号和两轮查看，分母为零用「—」。下载仅含固定格式、材料摘要、编号和匿名计数。可中途清空，迟到的读取不恢复结果。
- 专项 8/8、文件级 ESLint、类型检查通过，见 logs/{unit-ui,lint-ui2,types-ui2}.log。断网 Chrome 初查 draft.html，合成 1 份成功纳入。长页面全页截图出现重复像素，draft-result-* 只保留排查，不能作为验收证据。正式浏览器专项改用分段视口截图和重绘等待。上次轮数本地估计 22。尚待交叉导出、验收脚本、使用文档与全套回归。

## 阶段三 · 实际演示交叉导出与 Chrome 离线复验

- 页面提交 6dbf27c 后用生成器在任务根生成 [trial-summary.html](/tmp/lexi-trial-summary.Qw6c9M/trial-summary.html)，31,380 字节，SHA-256 `14b454a42c0bc44e0e5cf21770c77f153f4993af5af84199241cff35b3dd8efd`。旧工具在单独根，SHA-256 `a61b71705fb2c1597055c79435d2850edee981fd10e01dcd4d322d83a748e88d`。生成、操作、分母和边界见[说明](../trial-summary.md)。新增 tests/trial-summary-browser.mjs。
- 原 content-trial 和 content-quality 单测 15/15，合并汇总专项后 23/23，通过 ESLint 文件检查。原 content-trial-browser.mjs 通过，15 张图在 content-trial-shots，脚本另在系统临时根自动生成副本，见 logs/old-browser.log。新脚本实际打开上面两份独立 HTML，离线 Chrome 159.0.8154.59，独立上下文。首次使用原生选择框 ArrowDown 未选中 D05，失败留在 logs/summary-browser-1.log 和 browser-U5qMf7。单独复现后改用原生键盘前缀定位，保留原断言。logs/summary-browser-2.log 通过。browser-50JD3A 保留 18 张分段图、两份旧工具实际演示、改名合成副本和两次下载。抽看 320、390、1280 表格和拒绝提示，未见先前的长图重复。
- 同种子两份演示，一完整一部分，改名重复另列。44 个计划题次，单选命中 22/23，双选含目标 1/1，未命中 1/24，无法判断 1、跳过 1、未作答 18（各以 44 为分母）。自选 review 均为独立标识的合成输入，未收集人工意见。8 类异常、重选、超限、迟到读取、一键清空、刷新、键盘与模拟触控通过。两页除各自本地 HTML 外未观察到请求或 WebSocket。检查了 Cookie、两类 Web Storage、IndexedDB 和缓存，均为空。
- 轮数上次本地估计 33。待从准确功能提交做通用回归、生产隔离扫描、站点 content-quality 浏览器与最终现场复核。

## 阶段四 · 生产构建与扫描纠正

- 从 2ececa64c91b720fcce52b22491abbd474a13523 在任务根 final 独立导出并离线安装。npm test 197/197、lint、生产构建 52/52、tsc --noEmit、临时 API 57793、wordbooks、content、quality、本机模拟 AI 和专项 8+15 均通过。四个公开外壳哈希一致。旧候选检查通过 1020 项。日志见 logs/final-*.log、logs/initial-baseline-scan.log。
- **新增扫描首次失败**。final/.next/required-server-files.js 和 .json 分别有 4 个 Next 构建根目录值含任务名。logs/paths-analysis.log 记录所有命中，移除真实目录值后 0 个，未发现工具文件。修正为只在这两份清单的四个路径字段匹配完整真实根目录时忽略，仍检查相对路径、标记、摘要与 UI 文本。新增同清单出现工具路径的负例。未改旧检查。
- 同一构建 Ul2QcYIb_DdlfN3GuHAFn 修正复扫 1029 项及候选 1020 项通过，专项 8/8、文件级 ESLint 和 tsc 通过。见 logs/scan-*.log。轮数本地估计 41。下一步换新副本复验修正后的完整提交，执行三套浏览器并核对进程和现场。

## 阶段五 · 已通过本机验收，停止开发写入，待协调复核

**受测功能提交 `4d5f72e19ed39177150e7c8d5ecc7a270f7bbfb5`**。之后仅收尾本报告和本树 HANDOFF。最终含文档的分支头用 `git rev-parse codex/trial-summary` 核对。2026-12-14 洛杉矶。仅本窗口本地操作。

- 在任务临时根的 accepted 全新导出该提交，单独 npm ci --offline --no-audit --no-fund、构建及复验，没有覆盖在用构建。独立安装有原 ESLint peer 警告。Next 16.5.1 构建 ID `cZvu4Y909hWzz2C4oKUvM`。实际证据在 [logs](/tmp/lexi-trial-summary.Qw6c9M/logs)，本轮为 accepted-head 和 accept-*.log。首轮 final 副本和失败日志另保留，勿以初次扫描失败当作最终结论。
- npm test **197/197**，无跳过。npm run lint、npm run build（52/52）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（临时库与 59028）、npm run test:wordbooks、npm run test:content、npm run test:quality、npm run test:ai 均通过。AI 只运行本机模拟。另跑汇总 8/8 和原盲测与质量 15/15，均包含在 197 项内。三册 150 词、300 个语境、11 对候选校验通过。
- 执行原 verify-content-trial-build.mts 和新增 build-trial-summary.mts --check-build。建完后扫描原候选 1020 项、汇总标记 1029 项。站点浏览器操作后复扫为 1675 和 1684 项，未命中。四个公开外壳文件在回归前后 SHA-256 一致。已知文本检查有编码边界，未做任意编码保证。
- Chrome 159.0.8154.59 三套均通过。新 [browser-3CAxJQ](/tmp/lexi-trial-summary.Qw6c9M/browser-3CAxJQ) 18 张图、两份 demo、一个改名重复副本、两次汇总下载。与阶段三两份汇总逐字节一致。另有 [18 图总览](/tmp/lexi-trial-summary.Qw6c9M/summary-shots.png)。旧盲测 accept-trial-shots 有 15 张，原脚本自行生成 /tmp/lexi-content-trial.jYpcOZ。汇总浏览器使用开工的旧工具专用根。logs/deliverables.sha256 与 logs/shots.sha256 已逐项通过，三套共 45 张截图。另补 320px 上限实测，200 份合成演示共恰好 8 MiB，其中一份恰好 128 KiB，全部纳入，44 格各 100 题次，下载回读 4400 个计划题次。见 logs/accept-boundary.log 和 synthetic-limit-320.png。
- 站点只在 accepted 启动 `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 41993`，NODE_ENV=production，临时根 database 和开工所记两项 origin、隔离标记，LEXI_QUALITY_SHOTS 用独立 quality-shots.Wip4fC。核实直接子进程的工作目录、回环监听和 /app 200 后执行 `node --experimental-default-type=module --experimental-strip-types tests/content-quality-browser.mjs`。临时账号、50 条详情换句、4 次本机朗读事件、填空、CSV 回导及旧记录通过，12 张截图。已按直接子进程句柄停止，见 logs/accept-quality-browser.log。41993、两次 API 端口 57793 和 59028 均未监听。无本窗口存活服务或长操作。
- 本树变更共 10 个路径，限指定新增文件及两份交接。原主树三项文件状态、SHA-256 和 main HEAD 重查一致，暂存仍为空。3000、41932、41945、41961、41965、41985 与其他窗口服务均未操作。未改应用、公共资源、SW、依赖、版本、既有脚本、题库或协议，未接触正式库、切站、合 main、推送或发布。临时文件、测试库、依赖和截图未提交，可能被系统清理。最近轮数本地估计 49，未到预警，网关计数未知。
- 本次只验收桌面 Chrome、键盘和模拟触控。未验真实手机、Safari、真人盲测、专业审校或任意材料版本。相同内容去重可能合并来源不同的相同答卷，不同备注的导出分别计入。样本量仅按文件，第二次展示可能包含练习效应。没有教学结论或自动替换。
- 下一步由总协调按准确分支头独立审查与复跑。建议仅在文档中链接 [工具说明](../trial-summary.md)。合并 HANDOFF 时保留本节与其他任务交接。此窗口收尾提交后停止开发写入，保留本树和临时根。
