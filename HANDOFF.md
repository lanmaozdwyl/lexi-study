# 词舟项目交接

最后核对日期：2026-12-12，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。

## 产品方向与重要决定

- 项目目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`；与同级 `论文解读/` 是独立项目。
- 暂定名：**词舟 / LEXI STUDY**，当前版本 `0.5.0`。
- 原始参考网站已从归档聊天恢复：**ClingWord**。用户最初提供 `https://clingword.com/home`；历史调查确认官网为 `https://www.clingword.com/`，学习应用为 `https://next.clingword.com/home`。本次未重新访问这些参考网址，不把历史状态写成当前在线验证。
- 参考方向：学习仪表盘、词书选择、语境学习、错题复习、学习统计和 AI 翻译点评；总体阶段与验收见 `PLAN.md`。
- 原先讨论的路线：先做响应式网站/PWA，Mac mini 开发和内测，后续 Android 复用同一套 API。正式公网部署环境仍待确认，原建议为云服务器。
- 当前实际技术为 Next.js 16.5.1、React 19.3.1、TypeScript、SQLite（better-sqlite3），Node.js 需 22.6 或更新版本。原规划中的 PostgreSQL、模型 API、完整 PWA 和 Android 均未实现。

## 最新工作与下一步

- 窗口 B 原创测试词库已完成并准备本地提交：独立 worktree `/Users/lanmao/Documents/Codex/xingchi/lexi-study-starter-wordbooks`，分支 `codex/starter-wordbooks`，基线 `f683584e6c45eee98a1fcbf62c759aa753a7f111`。交付 `public/wordbooks/daily-life-50.csv`、`study-campus-50.csv`，各 50 词，十列完整，合计 100 个不重复目标词；`scripts/verify-starter-wordbooks.mts` 经现有 `previewWordbook`、`makeImportedBook` 真实校验通过。新增专项 5/5、全套 `npm test` 46/46、lint 通过；初次 tsc 缺少 Next.js 生成的 LayoutProps，执行 `next typegen` 后 tsc 通过，未改页面代码。最终 diff 空白检查通过。内容已逐条做作者语言自审，专业审校、浏览器/手机、构建和 API 集成验收尚未进行。质量记录、内容编号、手动导入/下载、命令和合并提示详见 `docs/parallel/starter-wordbooks.md`；最新保存点用该分支 `git log -3 --oneline` 查询。
- 窗口 B 未修改主目录工作文件、3000 服务、真实账号或正式数据库，无数据迁移和正式备份；不推送、不合并 main、不发布，保留 worktree。收尾只读发现协调窗口已将 main 推进到 `c23aace`，已读取新恢复约定但保留原基线。已启用 compact-before-limit，最后本地轮数估计 34 次，低于预警阈值（服务端计数未验证）。下一步由集成窗口审阅分支，将下载入口接入页面，并安排音标/地区用法/干扰项难度的独立内容复核。无运行中的本任务服务或测试进程。
- 用户计划多窗口并行推进，本次已整理 `docs/PARALLEL.md`：四个开发窗口分别负责题目编辑与新版本、100 个原创测试词条、AI 翻译点评独立入口、PWA 基础；当前聊天/集成窗口统一审阅合并。每份提示词要求独立 worktree、独立测试数据和端口、各自提交与任务报告；本次仅编写分工，尚未创建窗口/worktree 或开发上述功能。接手先看实际任务报告和 Git，不把分工当作完成结果。
- 并行提示词阶段仅修改文档，已检查四份开发提示词、一份集成提示词、任务报告路径、Markdown 代码块和 diff 空白；未重跑应用测试，未修改学习数据。文档保存说明为 `docs: add isolated parallel task prompts`，实际最新提交以 Git 为准。
- 词舟 v0.5 已在另一对话完成本地保存：`98821a6`，提交说明 `feat: save Lexi Study v0.5 platform and project plan`。包含网站功能、测试、总体计划和交接记录；不是仅有初始提交的状态。
- 用户当前询问如何落实分阶段开发、版本保存、数据备份和中断后接手。本次已将固定协作方式写入 `AGENTS.md` 和 README：用户负责需求与效果反馈，Codex 负责阶段检查、交接、本地提交；实际数据变更前和含数据变化的阶段结束时备份。
- 本次执行 `npm run backup` 成功，正式数据库备份已通过完整性检查，路径见下方“启动、数据与恢复”。本次仅修改协作说明，检查文档 diff；没有重新运行完整代码测试。
- 仓库本次核对未配置远程地址，代码和数据库备份仍只在本机。没有远端推送或公网发布，也没有配置定时备份。
- 仓库未配置 Git 作者信息，本次提交通过单次命令参数沿用初始提交已有的作者标识；未修改全局 Git 配置。
- 推荐下个开发阶段：题目内容编辑和版本/进度规则、首批 100–300 个审核词条，然后 AI 翻译点评、账号恢复、PWA 和部署。用户本次要求整理计划，并未要求立即实施这些后续功能。
- 历史 API 链路曾出现 `session_turn_limit_exceeded`；交接文件用于恢复任务，不能声称服务端轮数限制已修复。

## 当前功能与边界

- 已实现：介绍页、学习仪表盘、词书分类与搜索、语境选择题、结果页、错题重练、每日目标、到期复习与真实统计，电脑和手机布局。
- 已实现：注册登录退出、服务端持久化、账号隔离、跨设备同步、操作去重、已打开页面断网答题暂存及恢复补传。
- 已实现：CSV/TSV 导入、全题预览、自定义词书同步、词书详情与状态筛选、改名、CSV 导出、归档与恢复。
- 当前内置仅 8 个体验词条，另有 12 个原创词条导入模板；没有完整考试词库。
- 待完成：原位题目编辑、管理后台、AI 翻译点评、密码找回、邮箱验证、完整离线 PWA、正式公网部署。当前 Manifest 不等于完整 PWA，尚无 Service Worker。
- 复习是基础规则（答错 10 分钟，答对逐步 1/3/7/14/30 天），不是 FSRS。
- 字段、容量、同步规则及恢复流程详见 README，不把候选功能当作已实现。

## 当前运行状态

- 本次核对：3000 端口有 Node 进程监听所有 IPv4 地址；未停止或重启既有服务。
- 本机介绍页 `http://localhost:3000/`、学习空间 `http://localhost:3000/app`，通过 `127.0.0.1` 请求均返回 HTTP 200。
- 网卡 `en1` 当前局域网 IPv4 为 `192.168.43.108`；同一局域网手机可尝试 `http://192.168.43.108:3000/app`，本次未做手机实机验证。网络和 IP 会变化，下次重新核对。
- 账号入口 `/account`，导入入口 `/wordbooks/import`；本次 API 验证同时检查了这些页面路由。
- 没有已验证的公网域名或 HTTPS 地址。手机上的 `localhost` 指手机自身，不能当作 Mac mini 的地址。

## 实际验证结果

此前保存 v0.5 的开发对话于 2026-12-12 执行并通过（本次仅调整协作说明，未重复执行）：

- `npm test`：**41/41 通过**。
- `npm run lint`：通过。
- `npm run build`：通过，包含 TypeScript 检查与页面生成。
- `npm run test:api`：通过。使用独立临时数据库和端口，覆盖注册登录、Cookie、双会话同步、账号隔离、重传去重、校验、跨源拦截、退出、词书导入作答、改名/归档/恢复同步、页面路由和临时数据库备份。
- 代码变更通过 `git diff --check`，提交时另核对暂存文件和 Git 状态。

这些检查未包含浏览器点击/视觉验收、手机实机验收、AI 调用或公网测试。本次另行完成了正式数据库在线备份，不能与 API 测试的临时数据库备份混为一谈。

## 启动、数据与恢复

```sh
npm install
npm run dev
```

手机局域网访问可用 `npm run dev -- --hostname 0.0.0.0`。已有服务时先确认用途，避免结束他人进程或启动冲突端口。

生产启动：`npm run build` 后运行 `npm run start -- --hostname 0.0.0.0 --port 3000`。API 验证也需要先构建，详细命令见 README。

- 数据库默认 `data/lexi.sqlite`；`LEXI_DATA_DIR` 可覆盖数据目录，`LEXI_APP_ORIGIN` 配置公开访问源。
- `.gitignore` 排除 `data/`（含数据库备份）、`.env*`、依赖和构建产物；代码 Git 提交不包含实际学习数据或密钥。
- `npm run backup` 使用 SQLite 在线备份并验证完整性，默认输出 `data/backups/`。本次于洛杉矶时间 **2026-12-12 18:28** 执行成功：`data/backups/lexi-2026-12-13T02-28-16.412Z.sqlite`，完整性检查通过。文件名使用 UTC；这只是本机备份，并未复制到外部磁盘或远程。
- 恢复数据库先停服务、保留整个旧数据目录，再按 README 在新目录恢复并用 `LEXI_DATA_DIR` 启动，不混用旧 WAL/SHM 文件。
- 不将密钥、密码、Cookie 或账号数据写入交接文件。

## Git 与交接维护

- 本地分支 `main`；v0.5 功能保存点为 `98821a6`，此前初始提交为 `a0aa92c`。协作流程文档会单独保存为后续提交，最新提交号用 `git log -3 --oneline` 核对。
- 接手用 `git status --short --branch` 和 `git log -3 --oneline` 核对实际保存点，保留后续未提交修改，不使用 reset、clean 或 checkout 丢弃文件。
- 每完成一个可独立验收的小阶段、改变目标、遇到阻塞或结束工作前，更新本文的进度、真实验证结果和下一步；总体范围变化同时更新 `PLAN.md`。
- 中断后在同一项目新建对话，要求读取 `AGENTS.md`、`HANDOFF.md` 和 `PLAN.md`，核对保存点后接手；旧对话仍在写同一目录时，不要同时开始修改。
