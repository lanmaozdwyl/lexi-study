# export-check · 个人导出文件的本机只读检查

## 任务现场

- 2026-12-13（洛杉矶）窗口 B 已完成本机验收。交接提交后停止开发写入，等待总协调窗口独立审查。下文的 WIP 和已停服务仅指对应阶段。
- 功能及测试验收提交为 `0c65f108371fb7fe7a62bf362a804c414ea0bf1c`。其后的交接提交仅更新本报告和本树 HANDOFF。用 `git rev-parse codex/export-check` 取得待审完整提交号。
- 当前聊天：`01a26f99-7382-7f63-9e4a-704653d85fe8`。
- 独立工作树：`/Users/lanmao/.codex/worktrees/export-check/lexi-study`。
- 分支：`codex/export-check`。
- 固定起点：`85511c9620d9dae5a38ae8c0109ec16538c33c7f`。
- 临时根为 `/tmp/lexi-export-check.lzm1I3`。测试数据库目录为 `/tmp/lexi-export-check.lzm1I3/database`，最终复验日志和截图见 `final-logs/`、`repeat-shots/`。
- [检查导出文件](http://127.0.0.1:41982/account/check-export) 和[账号页](http://127.0.0.1:41982/account) 仅在本机提供预览。当前进程、截图、日志和验收边界见阶段 6。
- 0.10.0 参考树：`/Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study`。已读取本轮提示词、项目交接、README、计划、并行与恢复说明、集成报告。参考树当前提交为 `b8511a6ac87ab377164d914728192e8ad2bd1ed0`，本任务仍固定从指定完整验收基线创建。

## 初始化核对与保护范围

- `git worktree list --porcelain` 中没有 export-check 工作树，`codex/export-check` 分支不存在，没有同名任务报告或已保存附件。本工作树已创建并挂接到当前聊天。
- 基线提交作者为 `lanmao <lanmao@lanmaodeMac-mini.local>`，工作树初始状态干净，HEAD 与固定起点一致。
- 主目录的两份 CSV 与 `tests/integration-browser.mjs` 保持原样。SHA-256 分别为 `86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6`、`a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d`、`4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200`，与 0.10 集成记录一致。没有复制或暂存这些文件。
- 初始化检查发现 41982 空闲。既有 41965 与 41945 监听服务保持不变。
- 仅使用本任务生成的虚构夹具和临时账号。不开正式数据库，不改导出协议、同步、API 或拦截逻辑。被选文件的正文不得上传、持久化、写入账号或日志。

## 交付范围与验收

交付 `/account/check-export` 页面及账号页最小入口，允许用户主动选择本地 JSON，检查 `schemaVersion: 1` 和 `progress.version: 2`，兼容可选字段缺失的旧文件。以最少摘要展示格式、导出时间、修订号、词书与归档数、历史词数、待巩固数，以及计划和拼写字段是否存在。账号不符时明确提示且不展开私人明细。明确检查范围，不声称远端最新或可完整恢复。

选择本机内存处理，设定并说明文件大小上限。离开页面、退出、换号、过期、清除及重新选文件时丢弃旧结果，并处理异步读取竞态。覆盖 UTF-8、非 JSON、缺字段、类型错误、未知版本和不一致计数。无上传、自动导入、恢复、浏览器持久存储、账号写入及原文记录。

使用虚构夹具和本任务真实下载复核原账号、其他账号、空记录、归档、无可选字段及损坏文件。对照检查前后 revision、完整进度、队列和本地存储，并验证没有文件内容外发。复跑 `offline-export`、`integration-v010` 与新增浏览器专项。执行 `npm test`、`npm run lint`、`npm run build`、`npm run test:api`、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`，并用隔离 Chrome 检查 320、390、1280px、键盘与触控，保存截图与失败重试记录。

## 阶段记录

### 阶段 0 · 建立隔离现场

- 已完成：从固定基线创建分支和工作树，创建临时根，挂接当前聊天，核对基线、端口和主目录原有未提交项，建立本报告并更新本树 `HANDOFF.md`。
- 本阶段验证通过，Git 初始状态干净，SHA-256 与 0.10 集成报告一致，41982 未监听。
- 初始化提交：`eda90a7135fd29f1d00071f0caa9d96971c6ac74`，仅含任务报告和 HANDOFF。

### 阶段 1 · 离线依赖与导出协议核读

- `npm ci --offline --no-audit --no-fund` 成功，安装 357 个锁定依赖。npm 显示仓库现有 ESLint 10 与若干 Next 插件 peer 范围的提示；未改 `package.json` 或锁文件。
- 已读 README 导出协议，当前导出包含 `schemaVersion: 1`、UTC `exportedAt`、账号 `id/username/displayName`、非负修订号和 `progress.version: 2`。计划、生词本、自评与拼写是可选进度字段。
- 已读 `app/api/account/export/route.ts`、`app/api/account/route.ts`、`components/account-page.tsx`、`lib/account-sync.ts`、`tests/account-export.test.ts` 和 `tests/offline-export-browser.mjs`。现有导出是本机用户主动触发下载，并严格复核在线、账号、revision 与待传队列。新检查页不复用下载路由处理文件，也不修改现有协议或拦截。
- 已读取安装版本 Next.js 16.5.1 中 `getting-started/server-and-client-components.md`、`api-reference/file-conventions/page.md` 和 `api-reference/functions/use-pathname.md`。页面以服务组件路由壳搭配浏览器内交互组件，导航清理依据客户端页面卸载与 pathname 变化实现。
- 本阶段未修改应用代码、API、同步逻辑或依赖。测试服务尚未启动。

### 阶段 2 · 本机检查器与页面入口

- 已完成：新增 `lib/export-check.ts` 严格原始结构检查器，支持 schemaVersion 1、progress.version 2、可选字段缺失、10 MiB 上限、严格 UTF-8、账号先行匹配、计数差异警告和汇总结果。检查器不调用进度归一化，不改输入对象，不展示词条正文。
- 已完成：新增 `/account/check-export` 页面、响应式样式和账号页最小入口。文件仅在组件内存中处理，已实现账号和路径分隔、清除与读取序号，仍需实测导航与跨标签清理。账号不符时不展开私人摘要。
- 已完成：新增 `tests/export-check.test.ts` 六项专项单测，覆盖有效和旧版文件、账号不符、损坏和类型错误、计数不一致、时间修订号及大小限制。新增 `tests/export-check-browser.mjs`，覆盖真实临时账号下载、空记录、虚构归档和拼写/计划摘要、320/390/1280px、键盘触控、换号退出、过期、竞态和无外发。
- 本阶段验证：专项单测 6/6；全量 `npm test` 163/163；相关 ESLint 通过；`npm run build` 成功并生成 52 个页面；`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality` 通过。首轮全量 lint 在浏览器脚本发现 this 别名与未使用变量，第一次构建因类型检查失败，已修复后重新构建通过。
- 运行状态：尚未启动本任务预览。下一步在独立临时数据库启动 127.0.0.1:41982，先跑 `npm run test:api`，再运行本任务 Chrome 脚本及 0.10 `offline-export`、`integration-v010`。

### 阶段 3 · 首轮真实下载与浏览器回归

首版 `4c6264f29438df2c016a54d8e37b6016b4bc4ed4` 通过临时 API（57015），独立预览 41982 的检查页返回 200。Chrome 159 首轮已通过真实空账号下载、进度及 localStorage 对照，之后在定位计数警告时超时。CSS Module 的类名经构建会变化，改为按状态角色和文案定位后全程通过。另用浏览器后退返回检查页，并在另一标签退出前重新选文件，复测通过。首轮屏幕检查发现原生选择框自动清空后会显示“未选择任何文件”，窄屏整页截图还会叠加底栏。已停止首版服务 94066，四项公开外壳哈希不变。

下一步按已安装的 Next.js `guides/preserving-ui-state.md` 增补隐藏和 pagehide 清理。复核旧版字段与异常计数、真实有历史的账号、待传非空、会话撤销时的异步结果、隐私和窄屏，再复跑全套。开工轮数本地记录估计 1，本次复查约 49，早期未按每约 10 次持续复查，后续按要求检查。

### 阶段 4 · 计数和本地访问边界

基于 `9f131f9` 补测后，按编号去重，修正重复书号导致后续归档漏算，核对词条列表与拼写累计次数，复用原协议的拼写结果和自评枚举（含清空自评的 unmarked），支持旧计划缺少 strategy。严格区分缺失的可选字段与 null，不做默认补全。文件内 UTC 时间决定到期截点，历史、上次答错和导出时到期都含归档，不当作当前可练数。对账号编号与用户名均做本机比对，不展示文件中的身份或正文，无法据此认证文件真伪。10 MiB 允许恰好达到上限，超出时在读取前拦截，兼顾现有 10 本、每本最多 180,000 字节的词书、格式缩进、历史和解析开销。

引入现有 offlineOwner 只读检查，账号或本地访问标记失效时撤下选择区，读取前后再核验。Next.js 缓存隐藏、pagehide、切换账号、重新打开文件选择器与清除都让旧读取失效。已移除结果旁“未选择任何文件”的歧义提示。专项 11/11、专项 ESLint、构建含类型检查及 52 页通过。原浏览器用例需适配新摘要和无访问时的控件隐藏，并增加真实非空副本与待传检查，仍在验收中。

### 阶段 5 · 隔离 Chrome 扩测

页面提交 `f182e211b563664327041adecf7e7335f5c5f69c`。使用现有公开模板和合成操作建立首个虚构账号历史。账号页真实下载空记录、含归档与计划拼写的进度、第二账号副本三份。检查页面不触发下载或提交。浏览器脚本改为只比对摘要和测试状态的哈希，日志不输出文件、账号或凭证。

扩测首轮过期后重登超时。账号页在过期时仍可见退出按钮，不能据此判定重登成功。等待登录表单消失、已同步和检查页可用后再关标签，复测通过。加入重新打开选择器后取消、模拟读取拒绝和延迟顺序验证后，取消固定延时的首轮发现断网答题的原 POST 被计入检查窗口。保留完整写请求数断言，改为明确等待答题页这次 POST 的 requestfailed，再取检查前快照。扩测第 4 次全程通过，四项外壳哈希保持不变，已停本窗口 PID 95078。

临时副本修订号 9，归档 1 本，历史 3 词、2 天，待巩固 2，导出时已到期 3。检查前后修订号、整个进度、待传键值、localStorage、sessionStorage、缓存条目列表与 IndexedDB 库目录一致。断网真实答题产生 1 笔待传，检查后保持一致，恢复联网才补传到修订号 10。已验证游客保护、两个账号交叉检查、退出后重登、真实撤销会话后刷新状态、导航后退和延迟读取。Chrome 隔离上下文中未发现文件名和内容标记外发或出现在控制台。下一步从此提交另行导出干净副本，完成七项通用命令、专项及两套旧浏览器回归。

### 阶段 6 · 固定提交复验与交接

从 `0c65f108371fb7fe7a62bf362a804c414ea0bf1c` 导出的独立副本位于 `/tmp/lexi-export-check.lzm1I3/final`。交接前逐字节比对了 229 个受 Git 跟踪文件，全部一致。下表中的日志位于临时根的 `final-logs/`，其中 `source` 记录该提交号。运行环境为 Node.js 22.24.0、Next.js 16.5.1 和 Chrome 159.0.8154.59。

|检查|实测结果|日志|
|---|---|---|
|`npm ci --offline --no-audit --no-fund`|安装 357 个锁定包，沿用现有 ESLint peer 提示|`install.log`|
|`npm test` 及单独运行 `tests/export-check.test.ts`|全量 168/168，内含专项 11/11，单独复跑也通过，零跳过|`unit.log`、`special.log`|
|`npm run lint`、`npm run build`|ESLint、TypeScript、生产构建 52/52，通过路由表核实新页面|`lint.log`、`build.log`|
|`npm run test:api`|临时端口 61450，账号隔离、同步、导出、临时库备份等通过|`api.log`|
|`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`|原模板 100 词、三册 150 词、300 个语境和 11 道候选检查通过|`wordbooks.log`、`content.log`、`quality.log`|
|`tests/export-check-browser.mjs`|两轮通过。旧字段、损坏文件、账号不符、清除及取消、延迟读取、会话撤销、断网队列、键盘和触控均通过|`export-check.log`、`export-check-repeat.log`|
|`tests/offline-export-browser.mjs`|断网拦截、答题补传、下载与完整进度比对、拒绝过时下载和跨标签退出通过|`offline-export.log`|
|`tests/integration-v010-browser.mjs`|学习报告、练习、离线重开、双标签、导出、退出锁定和窄屏导入通过|`integration-v010.log`|

新增浏览器脚本使用 `node --experimental-strip-types tests/export-check-browser.mjs`。Node 对直接导入现有 TypeScript 模块给出模块类型提示，脚本通过。三套脚本后核对 `public/sw.js`、`public/offline-store.js`、`public/offline-study.js` 和 `public/offline.html`，与初始 `logs/public.sha256` 一致。收尾只读复核主目录两份 CSV 和未跟踪浏览器脚本的三项 SHA-256，均与初始化一致，主目录暂存区为空。未改主目录、参考树、公共导航、版本、依赖、旧测试、导出协议、API、同步引擎和 SW，未接触正式库、切站、推送或发布。

**只读范围与验证边界**

- 两个临时账号每轮共主动下载三份副本。检查期间无新增写请求、额外下载或文件标记外发，未发现文件标记出现在页面或控制台。原账号同步仍会检查登录状态，浏览器脚本另行读取进度做对照。存储比对覆盖完整 localStorage 和 sessionStorage、待传键值、缓存请求地址列表与 IndexedDB 库目录，未逐字节审计浏览器内部缓存。
- 登录状态沿用原账号同步和本机访问标记。会话撤销后在原同步确认过期时清除，断网期间无法即时获知远端会话变化。实测 Next 导航及后退和真实会话撤销，另模拟 pagehide、读取失败与延迟。键盘和触控使用隔离桌面 Chrome，未验真机、Safari 或系统原生选文件对话框。
- 结构和计数检查不能认证文件、判断远端是否最新或证明可以完整恢复。仅统计文件中的自定义词书，待巩固按上次答错统计，导出时已到期按导出时间比较。归档历史计入这两项。公共面包屑、导航、版本和锁文件由协调窗口处理，当前预览页脚沿用 0.10.0。

**预览与证据**

- `127.0.0.1:41982` 仍由 PID `95847` 监听，进程工作目录为上述 `final/`，打开的数据库位于 `/tmp/lexi-export-check.lzm1I3/database/lexi.sqlite`。日志为 `/tmp/lexi-export-check.lzm1I3/logs/final-server.log`。收尾复查账号页和检查页均返回 HTTP 200，41945 和 41965 仍监听。勿在运行中的副本原地构建。
- 真实截图在临时根的 `final-shots/` 和 `repeat-shots/`。两套各含 `select-390.png`、`check-export-320.png`、`check-export-390.png`、`check-export-1280.png`、`damaged-390.png`、`mismatch-390.png`、`warning-1280.png`。已查看复跑的七张图。窄屏结果图滚动至摘要，三个宽度均无页面横向溢出。临时数据、日志和截图均未纳入 Git。

## 恢复与协调复验

如需接手，先核对当前聊天、附件、`git worktree list --porcelain`、`git status -sb -uall`、暂存与未暂存差异、分支、基线、未完合并、临时库、端口和进程。保留原现场，复用已有任务树。阶段 0 至 5 的保存点依次为 `eda90a7`、`b29868c`、`4c6264f`、`9f131f9`、`f182e21` 和 `0c65f10`。

收尾前再次运行 `compact-before-limit`，发现本聊天有一次已确认压缩标记。压缩后本地记录估计约 14 次模型响应，低于 80 次预警，服务端计数未知。

窗口 B 交接后停止开发写入。待四个窗口均停止写入后，由协调窗口固定本分支完整 HEAD，另用 `git archive` 导出干净副本，独立安装、构建、测试。另选空闲回环端口，`LEXI_APP_ORIGIN` 与 `LEXI_PWA_ORIGIN` 均设为对应的 `http://127.0.0.1:<端口>`，`LEXI_ISOLATED_PREVIEW=1`，`LEXI_DATA_DIR` 指向独立的 `/tmp/lexi-…/database`。沿用任务提示词指定的 Playwright 和 Chrome 路径，`LEXI_EXPORT_CHECK_SHOTS` 可指定新截图目录。按表复跑所有命令，浏览器脚本串行执行，避免使用本窗口临时账号和已启动的 41982。
