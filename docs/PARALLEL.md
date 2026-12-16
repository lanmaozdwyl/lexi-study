# 多窗口并行开发提示词

## 当前分工

多项独立任务默认并行。各开发窗口自行建立专属分支、worktree、报告、构建、临时库、端口和浏览器上下文。当前聊天保留为协调窗口，统一处理共享入口和集成。用户开窗前先提供可复制的开发、协调和接手提示词。

[0.14.0 已通过本机验收](parallel/integration.md#v014-final)。[0.15.0 已通过本机验收](parallel/integration.md#v015-final)。[0.16.0 已通过本机验收](parallel/integration.md#v016-final)。[0.17.0（公网发布准备 M1）已通过本机验收](parallel/integration.md#v017-final)。**[0.18.0（体验与数据安全完善）已通过本机验收](parallel/integration.md#v018-final)**：四项（`content-patch-preview`、`export-restore-preview`、`study-shortcuts-mobile`、`offline-quota-guard`）已按 **C → A → B → D** 独立复验并合并至 `codex/integration-v0.18`，详细终验与 10 段升级记录见[集成记录](parallel/integration.md#v018-accepted)，生产部署参考[生产部署与运维手册](DEPLOY.md)。原体验优化备选[0.17 分工草案](parallel/v0.17-prompts.md)的 4 项诉求已在本轮 `0.18.0` 落地（端口规划按 `42201–42205` 执行）。

全部明确收尾并停写后，固定准确提交，分别审查完整 diff、独立安装、构建与复验，通过后逐项纳入。中断复用原现场。历史任务可查 [0.11.0 提示词](parallel/v0.11-prompts.md)、[0.10.0 提示词](parallel/v0.10-prompts.md) 与 [0.11.0 验收](parallel/integration.md#v011-final)。

## 历史分工

整理日期：2026-12-12。建议四个独立开发窗口，当前聊天负责最终集成。本次只分工和编写提示词，尚未创建开发窗口、worktree 或实现下列功能。

## 使用方法

每个新窗口只复制对应的完整提示词。每个窗口自行创建并使用独立 worktree，不能同时在主目录开发。优先用 Codex worktree 工具；没有该工具时可使用 Git worktree。各窗口提交留在自己的分支，最后由集成窗口审阅、合并、回归。

所有窗口还须执行 [中断保存与接手约定](RECOVERY.md)：先建任务记录、阶段性提交、检查本地轮数，预警先保存，再压缩或换聊天。已经开过的任务使用其中的“替换开发窗口”提示词，复用原 worktree，不重复创建任务。集成窗口中断有单独的接替提示词。

任务报告分别写到 `docs/parallel/<任务名>.md`。各窗口仍应按 AGENTS.md 更新自己 worktree 内的 HANDOFF.md；合并时由集成窗口整理这些交接，保留每条有效记录。README、PLAN、版本号、依赖清单和锁文件由集成窗口统一调整，其他窗口把建议写到任务报告，避免多方同时改动。

不同端口仍可能共享同一主机的 Cookie。浏览器验收用独立浏览器上下文或临时测试账号，不能只依赖换端口隔离账号。所有测试使用自己 worktree 的临时数据目录，不能指向主项目 `data/`；不要操作正在运行的 3000 端口。

本轮四个任务已完成。用户计划启动新一轮双窗口开发，最新的功能拆分与可直接复制提示词见 [下一轮双窗口提示词](parallel/next-window-prompts.md)。新任务代号为 `offline-study` 与 `account-export`，不可复用下方已完成任务的 worktree。主目录中的未提交文件须先核对并保留。

## 窗口 A：题目编辑与版本保存

```text
你负责词舟网站的“自定义词书题目编辑与新版本保存”。请实际实现、验证、记录并提交，不要停在方案。

先读取主仓库最新 docs/RECOVERY.md，启用 compact-before-limit skill；开工、长任务约每 10 次模型响应及收尾检查本地轮数。先建立本 worktree 的 docs/parallel/wordbook-editor.md 并提交，再开发；每个小阶段更新记录与 HANDOFF 并保存，预警先做明确标注的 WIP 保存点再提示压缩。若本任务已存在，按恢复流程复用原 worktree，确认旧聊天停止写入后接手，不从 main 重建。不能保证自动压缩，不删除工作目录。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study。
先读取 AGENTS.md、HANDOFF.md、README.md、PLAN.md 和 docs/PARALLEL.md，核对 Git 和已有实现。先检查当前聊天附件，复用本任务已有 worktree；没有则从主仓库当前已提交 main 创建独立 worktree，任务名 wordbook-editor、分支建议 codex/wordbook-editor；主目录若有未提交改动，保留它们，不复制或暂存。记录基线提交，之后只在独立 worktree 中开发和提交。

本阶段：在自定义词书详情增加编辑入口，编辑单词、释义、音标、词性、例句、解析、主题和三个干扰项；支持校验、预览、取消与保存。沿用现有内容哈希和导入/同步机制：内容变化保存为新版本词书，原词书及其历史继续保留；未改内容重复保存不创建重复词书、不重置已有进度。保存前明确说明新版本的学习记录规则。不要实现原位改题、自动迁移历史或永久删除。

优先修改 components/wordbook-detail.tsx；新增 components/wordbook-editor.tsx、app/wordbooks/[bookId]/edit/、编辑专用工具、测试和 CSS Module。尽量复用现有导入及同步 API。避免修改公共学习引擎、同步协议、全局样式、依赖、版本号、README、PLAN；必要的跨模块调整先记录原因并保持最小范围。

验收涵盖非法例句/重复选项、取消不保存、无变化去重、内容变化新版本、原书记录保留、容量上限及账号同步。执行适当自动化检查和浏览器验收；检查失败或无法完成的项目如实记录。Next.js 改动前读 node_modules/next/dist/docs/ 相关指南。

只用独立端口与临时测试数据，不操作主目录和 3000 服务，不使用真实账号。涉及实际数据迁移先遵守备份约定，本阶段优先避免迁移。新增 docs/parallel/wordbook-editor.md，写明基线、分支、worktree 路径、改动、验证、限制和合并提示，并更新自己 worktree 的 HANDOFF.md。只提交自己的文件，不推送、不合并 main、不发布。沿用仓库已有作者身份；缺少配置时仅为本次提交设置。最终给出提交号、预览方式和未完成项。
```

## 窗口 B：第一批原创词库

```text
你负责词舟网站第一批原创测试词库。请完成可导入内容、校验脚本、质量记录与本地提交。

先读取主仓库最新 docs/RECOVERY.md，启用 compact-before-limit skill；开工、长任务约每 10 次模型响应及收尾检查本地轮数。先建立本 worktree 的 docs/parallel/starter-wordbooks.md 并提交，再开发；每个小阶段更新记录与 HANDOFF 并保存，预警先做明确标注的 WIP 保存点再提示压缩。若本任务已存在，按恢复流程复用原 worktree，确认旧聊天停止写入后接手，不从 main 重建。不能保证自动压缩，不删除工作目录。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study。
先读 AGENTS.md、HANDOFF.md、README.md、PLAN.md 和 docs/PARALLEL.md，检查当前实现。先检查附件并复用本任务 worktree；没有则从当前已提交 main 建独立 worktree，任务名 starter-wordbooks、分支建议 codex/starter-wordbooks；记录基线。保留主目录未提交修改，后续只在自己的 worktree 操作。

准备 100 个词，分成日常生活、学习与校园两本，每本 50 个。定位为通用英语测试内容，不标称完整四六级或考研词库。每条含 word、meaning、context、phonetic、partOfSpeech、explanation、unit、distractor1–3，遵守现有导入格式和长度限制。例句、解析和选项原创编写，音标有把握才填；释义对应语境，三个干扰项互不重复且不能在当前句中同样成立。不要复制参考网站或付费词书内容。

只在 public/wordbooks/、scripts/verify-starter-wordbooks.mts、tests/starter-wordbooks.test.ts（必要时）以及 docs/parallel/starter-wordbooks.md 内工作。不要修改现有词库引擎、组件、导入容量、package.json、锁文件、全局样式、README 或 PLAN；页面接入口由集成窗口处理。

用现有 previewWordbook 和 makeImportedBook 真实验证两份 CSV、总数、跨书重复、字段长度、正确答案和干扰项。逐条检查语言与教学歧义；程序校验通过与人工/语言审阅分开记录，不声称专业审校已完成。提供最简单的手动导入和下载说明，不写入主项目数据库，不把内容自动塞进用户账号。

在任务报告记录基线、分支、worktree、文件、执行命令、实际检查结果和待复核点，并更新自己 worktree 的 HANDOFF.md。只提交自己的文件，不推送、不合并 main、不发布。沿用仓库已有作者身份，缺配置时仅为本次提交设置。最终返回提交号、两个 CSV 的位置和内容质量边界。
```

## 窗口 C：AI 翻译点评的第一阶段

```text
你负责词舟网站 AI 翻译点评的独立试用入口。请实现可验证的一条端到端流程并本地提交。

先读取主仓库最新 docs/RECOVERY.md，启用 compact-before-limit skill；开工、长任务约每 10 次模型响应及收尾检查本地轮数。先建立本 worktree 的 docs/parallel/ai-feedback.md 并提交，再开发；每个小阶段更新记录与 HANDOFF 并保存，预警先做明确标注的 WIP 保存点再提示压缩。若本任务已存在，按恢复流程复用原 worktree，确认旧聊天停止写入后接手，不从 main 重建。不能保证自动压缩，不删除工作目录。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study。
先读 AGENTS.md、HANDOFF.md、README.md、PLAN.md 和 docs/PARALLEL.md，检查已有账号与 HTTP 辅助函数。先检查附件并复用本任务 worktree；没有则从当前已提交 main 创建独立 worktree，任务名 ai-feedback、分支建议 codex/ai-feedback，记录基线。后续只在独立 worktree 操作，保留主目录修改。

本阶段新增 /ai-practice 独立页面和 /api/ai/feedback：登录用户选择其有权访问的词条，根据英文例句提交中文翻译，服务端调用可配置模型，返回是否通过、错误类型、解释、参考译文和改进建议。题目和正确内容在服务端读取校验，不信任客户端传入的参考答案。接入一个明确的可配置模型提供方/兼容接口，密钥与服务地址只在服务端配置；兼容接口不代表全部供应商均已验证。

实现结构化输出校验、输入上限、鉴权、同源验证、超时、有限重试与服务端请求限额；模型返回值仅按数据处理。未配置密钥时显示“尚未配置 AI 服务”，不能把模拟反馈显示为真实 AI 结果。自动化测试使用注入的假响应，覆盖成功、非法 JSON、超时、权限和限额；真实模型未调用时明确说明。不要询问用户把密钥贴进聊天，不擅自购买服务或发起收费调用。

范围优先 app/ai-practice/、app/api/ai/feedback/、components/ai-practice.tsx、lib/ai/、lib/server/ai-*.ts、专用测试及 CSS Module。复用已有账号/内容读取 API，不改登录协议、选择题判分、复习排期、同步数据结构或数据库 schema；本阶段不把 AI 成绩混进现有学习统计。主导航入口由集成窗口接入。避免修改依赖、版本号、全局样式、README、PLAN。

使用独立端口、临时数据库和测试账号，不能使用主项目 data/ 或现有 3000 服务；浏览器用独立上下文。Next.js 代码前阅读安装版本文档。执行适当逻辑测试、构建和接口验证。配置变量说明与模型接入步骤写 docs/parallel/ai-feedback.md，并记录基线、分支、worktree、验证结果、真实调用状态和剩余工作；更新自己 worktree 的 HANDOFF.md。只提交自己的文件，不推送、不合并 main、不发布。沿用已有作者身份，缺配置时仅为本次提交设置。最终返回提交号、预览入口和真实可用条件。
```

## 窗口 D：PWA 基础与离线提示

```text
你负责词舟网站 PWA 基础：安装入口条件、离线提示与版本更新。请完成一个可独立验收的小阶段并本地提交。

先读取主仓库最新 docs/RECOVERY.md，启用 compact-before-limit skill；开工、长任务约每 10 次模型响应及收尾检查本地轮数。先建立本 worktree 的 docs/parallel/pwa-foundation.md 并提交，再开发；每个小阶段更新记录与 HANDOFF 并保存，预警先做明确标注的 WIP 保存点再提示压缩。若本任务已存在，按恢复流程复用原 worktree，确认旧聊天停止写入后接手，不从 main 重建。不能保证自动压缩，不删除工作目录。

主仓库：/Users/lanmao/Documents/Codex/xingchi/lexi-study。
先读 AGENTS.md、HANDOFF.md、README.md、PLAN.md 和 docs/PARALLEL.md，检查现有 manifest、layout、账号同步和断网暂存。先检查附件并复用本任务 worktree；没有则从当前已提交 main 创建独立 worktree，任务名 pwa-foundation、分支建议 codex/pwa-foundation，记录基线。只在独立 worktree 开发，保留主目录修改。

本阶段完善 Manifest/图标，加入 Service Worker 注册、基础离线回退页和可理解的更新提示。先实现断网导航时可显示离线提示，区分“已打开页面可继续暂存答题”和“完整离线学习”。不要承诺离线打开学习空间已完成，也不要为了离线支持缓存所有请求。

优先只缓存离线页、公开图标和经过核对的静态资源；不缓存 /api/、账号响应、含用户进度的内容或不明的 Next.js RSC 响应。新版本不能强制刷新导致草稿或待同步记录丢失，更新由用户主动选择。检查恢复联网、更新、缓存清理和账号切换行为。

范围：app/manifest.ts、app/layout.tsx、public/sw.js、public/offline.html、public/icons/、components/pwa-register.tsx、组件自己的样式及专用测试。不要修改学习引擎、账号同步协议、数据库、AppShell 导航、全局样式、依赖、版本号、README、PLAN。Next.js 与缓存相关实现前先读安装版本文档。

使用独立端口、测试数据库与独立浏览器上下文，不能在现有 localhost:3000 注册实验 Service Worker，也不操作主目录服务或真实账号。验收在线首次访问、断网导航回退、已有页面断网答题和恢复同步、重新上线、版本更新、API 不入缓存；浏览器不具备条件的检查如实记为未验证。

在 docs/parallel/pwa-foundation.md 记录基线、分支、worktree、缓存范围、实际验证、限制和撤销步骤；更新自己 worktree 的 HANDOFF.md。只提交自己的文件，不推送、不合并 main、不发布。沿用已有作者身份，缺配置时仅为本次提交设置。最终返回提交号、预览方式及已完成/未完成的离线能力。
```

## 集成窗口：等各任务完成后使用

```text
你负责词舟网站并行任务的最终集成。

先读取主仓库最新 docs/RECOVERY.md，启用 compact-before-limit skill。立即建立或恢复 docs/parallel/integration.md，记录 worktree、基线、分支和各任务的实际集成状态；每次合并更新并提交，临近预警先保存。若原集成目录已有未完合并或冲突，先接手现场，不重建、不自动 abort/reset；确认原协调聊天已停止写入。没有真实压缩工具就提醒用户处理，不声称自动压缩成功。
先读取 /Users/lanmao/Documents/Codex/xingchi/lexi-study 内的 AGENTS.md、HANDOFF.md、README.md、PLAN.md、docs/PARALLEL.md，核对主仓库状态。列出当前聊天附件、Git worktree、分支和各自提交，不仅凭分支名推断任务已完成。只读检查各任务报告与 diff，等待相应窗口明确收尾后再合并；不擅自结束其进程。

四个任务分别是 wordbook-editor、starter-wordbooks、ai-feedback、pwa-foundation。优先按题目编辑→词库→AI 点评→PWA 的顺序逐个审阅并集成，每次保持可恢复的提交。主目录若有他人未提交修改，先在独立集成 worktree 操作，不混入这些修改。兼容性冲突由你解决，保留各任务有效行为；不要使用 git add -A 混入无关文件，也不自动删除任务 worktree。

统一接入词库下载和 AI 页面入口，整理依赖、版本号、README、PLAN 和 HANDOFF；合并各窗口交接信息与真实测试结果。涉及实际数据迁移或批量改写前，先执行正式数据库在线备份并确认完整性；优先在副本演练。没有迁移则不要虚构备份需求或结果。

集成后运行 npm test、npm run lint、npm run build、npm run test:api，补做受影响的浏览器流程与手机尺寸检查。AI 的模拟验证与真实调用、PWA 的离线提示与完整离线学习分别写清；真实密钥缺失不等于真实模型验证通过。每个独立阶段更新 HANDOFF 并本地提交；最终告知纳入了哪些提交、验证结果、预览入口及剩余限制。没有额外指示不推送或发布公网。
```
