# export-check · 个人导出文件的本机只读检查

## 任务现场

- 状态为 WIP，首轮浏览器复验通过，仍需加强隔离检查。
- 当前聊天：`01a26f99-7382-7f63-9e4a-704653d85fe8`。
- 独立工作树：`/Users/lanmao/.codex/worktrees/export-check/lexi-study`。
- 分支：`codex/export-check`。
- 固定起点：`85511c9620d9dae5a38ae8c0109ec16538c33c7f`。
- 临时根：`/tmp/lexi-export-check.lzm1I3`。测试数据库目录为 `/tmp/lexi-export-check.lzm1I3/database`，日志和截图分别放在 `logs/`、`screenshots/`。
- 首选预览：`http://127.0.0.1:41982`，只绑定回环地址。初始化时端口空闲，没有启动服务。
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
- 本阶段验证：Git 初始状态干净；SHA-256 与 0.10 集成报告一致；41982 未监听。初始化提交为 `eda90a7135fd29f1d00071f0caa9d96971c6ac74`。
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

## 恢复方法

中断后继续使用本报告、当前 worktree、临时根和分支，不从主目录重建。先检查 `git status -sb -uall`、暂存与未暂存差异、当前 HEAD、端口 41982、相关进程和临时数据库；保留所有现存文件。仅终止本任务自己启动的服务。页面开发期间若有失败，记录复现、修复和重试结果后再推进。最终提交后停止所有本任务写入，报告准确提交、未提交项、测试、截图、服务状态与验收边界，等待总协调窗口独立审查。

### 阶段 4 · 计数和本地访问边界

基于 `9f131f9` 补测后，按编号去重，修正重复书号导致后续归档漏算，核对词条列表与拼写累计次数，复用原协议的拼写结果和自评枚举（含清空自评的 unmarked），支持旧计划缺少 strategy。严格区分缺失的可选字段与 null，不做默认补全。文件内 UTC 时间决定到期截点，历史、上次答错和导出时到期都含归档，不当作当前可练数。对账号编号与用户名均做本机比对，不展示文件中的身份或正文，无法据此认证文件真伪。10 MiB 允许恰好达到上限，超出时在读取前拦截，兼顾现有 10 本、每本最多 180,000 字节的词书、格式缩进、历史和解析开销。

引入现有 offlineOwner 只读检查，账号或本地访问标记失效时撤下选择区，读取前后再核验。Next.js 缓存隐藏、pagehide、切换账号、重新打开文件选择器与清除都让旧读取失效。已移除结果旁“未选择任何文件”的歧义提示。专项 11/11、专项 ESLint、构建含类型检查及 52 页通过。原浏览器用例需适配新摘要和无访问时的控件隐藏，并增加真实非空副本与待传检查，仍在验收中。
