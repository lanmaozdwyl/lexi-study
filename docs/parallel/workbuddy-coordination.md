# 词舟协调监理 · 接手看板

> **交付方式**：本记录由 WorkBuddy 经**本地 Git 凭据**提交（`git:https://github.com`，用户 `lanmaozdwyl`），未走 GitHub 连接器写入通道。基线为 `codex/integration-v0.18 @ e43e192`，落在独立分支 `workbuddy/coordination-board`，不改动集成窗口 worktree 与任何活跃分支。

| 字段 | 值 |
| --- | --- |
| 任务代号 | `workbuddy-coordination` |
| 状态 | 第一轮两节已合入 `codex/integration-v0.18` 并在 Mac 完成 Chrome 并发复验 |
| 更新时间 | 2026-12-25（Mac 集成合入与复验同步） |
| 核对人 | WorkBuddy + Mac 集成窗口 |
| 基线 SHA | `05ff219` + `83ad8d0` 合并提交（原看板基线 `e43e192`） |
| 本任务分支 | `workbuddy/coordination-board` |
| 唯一真相 | 本文件（仓库版）；本地 `词舟-接手看板.md` 仅为只读镜像 |

## 2026-12-27 · Mac 集成窗口更新

ZTE 8012N 已在 `6e8028f` 完成 01–07 首轮操作。06 横屏开键盘后无法回看和关闭，05、07 出现成句按钮遮挡。候选 A、C 已分项回测，[横屏问答与成句补丁](integration.md#design12-android-layout)已接入本地集成线。设计窗口按新提交独立复验并留证，集成窗口核对版本及报告。

## 2026-12-26 · Mac 集成窗口更新

[设计 12](integration.md#design12-integration)已在第十六轮 `f87a8ca` 上应用 `431692d` 至 `9386e68` 的七文件补丁，包含独立前端第五、六轮。三引擎分别跑完 103 课的日夜两遍，合计 618 次完整研习。Android 预检遇到设备占用，设计窗口负责按[七项实机安排](integration.md#design12-android)复测，集成窗口不重复操作设备。

[第十六轮词书与小舟](integration.md#m21-sixteenth)已覆盖八册各前 1,600 词和小舟前 240 词。新增覆盖 371 个不同词条，首选译文净增 110 条。集成线 529 项测试通过。当时真机操作超时，日夜前端第五轮仍在另一棵工作树，沿用 `1ab2afe` 的界面。

## 2026-12-25 · Mac 集成窗口更新

[日夜界面已在本地整合](integration.md#m21-day-night-integrated)。基于第十五轮 `6eba74b` 接入 `431692d` 交付的 76 个文件，复验 527 项单测和 45 组日夜版浏览器检查。未推送或发布。当前预览和待处理项见[最新交接](../../HANDOFF.md)。

[第十五轮词书与小舟](integration.md#m21-fifteenth)已覆盖八册各前 1,500 词和小舟前 225 词。当时待补首选译文 4,551 条。

此前[第十四轮验收](integration.md#m21-fourteenth)已覆盖八册前 1,400 词和小舟前 210 词。当时的日夜设计 `431692d` 仅在隔离副本复验。此前快照中的等待状态、GitHub 和服务信息仅反映当时现场。本轮未向远端写入。

## 记录方式与授权范围

- 本任务最初经 GitHub 远程只读核对建立；现保留一个**本地浅克隆工作副本**（`D:/Software/workbuddy-workplace/2026-12-25-18-03-59/_lexi_repo`，分支 `workbuddy/coordination-board`），用于提交与本地验收。**没有端口、临时数据库或预览服务**；`node_modules` 由 `npm ci --ignore-scripts` 安装且被 Git 忽略，仅供纯 TS 单测与 lint，不占用集成窗口的 worktree。按 `AGENTS.md` 与 `docs/RECOVERY.md` 的任务记录要素维护本文件；`HANDOFF.md`、`README.md`、`PLAN.md`、版本号与锁文件按 `docs/PARALLEL.md` 由集成窗口统一整理，本任务不改动。
- 已授权：核对分支／交接／验收／集成状态，审 diff，维护本记录与下一步清单，每轮核对后更新实际状态。
- 边界：**不改功能代码、不合并 `main`、不发布线上、不操作真实用户数据或数据库备份、不代为配置远程或推送部署**。
- 能力边界（实测）：WorkBuddy 的 GitHub 连接器为**只读授权**（`POST /git/refs` 与 `PUT /contents` 均 403 `Resource not accessible by integration`），只能读；本记录改由**本地 Git 凭据**推送，属用户明确授权的方式。github.com 直连可用（HTTPS 200，约 3 秒），无需代理。

## 当前状态（2026-12-27）

- 集成窗口实际工作树为 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`，继续设计侧锁定版本 `162bcff`。第十七轮已完成本地内容、查词精确义项与回归接入，覆盖 13,501 个题位、7,463 个不同词、7,035 条去重听写句，小舟前 255 词。
- 隔离复验已通过 `npm test` 538/538、55 页 Next 构建、45 页 Pages 预览、类型检查、lint、API、AI 本地注入响应、Pages Worker + PostgreSQL，以及 Chrome 19 套串行脚本和 Firefox/WebKit 日夜读页。真实 Android、真实语音听感、专业真人审校、真实模型质量、`main` 合并、推送和部署仍未完成。
- 本轮变更仍在本地工作树。整合者接手时先核对 `AGENTS.md`、`HANDOFF.md`、当前分支、未提交 diff 与本条，再检查内容差异和冲突。历史快照保留原样。

## 基线与来源

- 基线提交：`e43e192`（2026-12-25 09:06 UTC / 17:06 北京时间）「记录深潜研习三关重构与百词多义课（103词）集成验收与交接」
- 来源分支：`codex/integration-v0.18`，当前最新且最完整的验收基线
- 核对材料：`AGENTS.md`、两分支 `HANDOFF.md`、`README.md`、`PLAN.md`、`docs/PARALLEL.md`、`docs/RECOVERY.md`、4 个分支及最近提交、Issues 列表、3 个功能提交与 1 个集成提交的 stats

## 历史快照（2026-12-25 · 合入 `83ad8d0` 并完成 Mac 并发复验）

| 分支 | HEAD | 最后活动 | 角色 |
| --- | --- | --- | --- |
| `codex/integration-v0.18` | `162bcff` 基线之上的第十七轮本地未提交改动 | 12-27 | 集成窗口，已完成第十七轮内容与查词接入，待整合者检查 diff 和冲突 |
| `codex/deep-study-corpus` | `c5832f4` | 12-25 11:20 | 仓库默认分支；深潜研习语料窗口，已合入集成；其 HANDOFF/README 落后属正常分工 |
| `codex/cizhou-day-night-ui` | `f6a260f` | 12-23 | 前端设计窗口，仍在等 `设计11/计划与契约.md` |
| `main` | `721b798` | 12-15 | 发布线，落后约 10 天，未合并本轮任何成果 |
| `workbuddy/coordination-board` | `83ad8d0` | 12-25 18:34 | 本任务看板分支，已合入本地 `codex/integration-v0.18` |

- 线上：Cloudflare Pages `https://cizhou-ag3.pages.dev` 仍为 M18+M19，M20/M21 全部未发布。
- 预览：`:42900` 隔离预览保持运行供本机体验；`:42912` 已关闭。历史 42205 等地址仅作记录，使用前需核实监听。
- Issues：0 个（状态全部压在 `HANDOFF.md` 与 `docs/parallel/integration.md`）。
- 最新 Mac 实测验收（`05ff219` + `83ad8d0` 合并后）：`npm test` **521/521**、`npx tsc --noEmit` 零错误、`npm run lint -- --max-warnings=0` 零警告、`scripts/audit-context-senses.mts --pending` 通过（38,846 词位 / 14,936 词条 / 前 1,300 词 6,069 去重词 / 10,136 译文词条 / 待补 4,800 / 小舟前 195 词 1,413 组提示与 2,616 条补例 / `reviewed-phonetics` 5,438 对）、Next **55 页** + Pages **45 页**（`--preview`）构建、`:42900` 5 路由 HTTP 200、**Next 与 Pages 并发负载下 `m21-consolidation`（含 `stageFocusRace`）均连续 3/3 通过**，另通过 `m20-learning`、`m21-study`、`m201-companion`、`study-shortcuts-mobile`。

## 已完成（本任务）

- 按 `AGENTS.md` 完成只读交接核对，确认交接未中断、最新基线位置与四分支关系。
- 识别并归档下述「已知问题与阻塞」，形成可执行下一步清单。
- 完成首轮 P0 状态核对（18:19）：五个分支 HEAD 与看板快照一致，`e43e192` 之后无新提交；`git push --dry-run` 正常，工作树干净。`设计11/计划与契约.md` 仍未落盘（远程无相关新提交）。
- **第一轮第 ① 节 · 看板 v2 与验收命令治理**：补机器可读字段、决策日志、验收证据索引；修 5 处面向未来的失效脚本指引；新增 `docs/VERIFY.md` 作为命令现状入口；把本地 `词舟-接手看板.md` 定为只读镜像，消除双份漂移。提交 `0a87f5a`。
- **第一轮第 ② 节 · 深潜研习聚焦竞态修复**：`components/ai-course-room.tsx` 把裸 40ms 定时器改为可取消、且感知 IME 守卫的延迟聚焦；`tests/m21-consolidation-browser.mjs` 增加"进入成句关后合成中不抢焦点"的回归断言。Windows 侧 `npm test` 506/520 与基线一致、lint 零警告、tsc 无新增错误、浏览器脚本语法通过；**Chrome 回归未执行**，按 `AGENTS.md` 不称该修复已验收。

## 决策日志

| 日期 | 决定 | 理由 |
| --- | --- | --- |
| 12-25 | 接手范围定为协调监理 + 看板，不改功能代码、不动 `main`、不发布 | 用户确认；Mac 上仍有活跃 Codex 窗口，须保持单一写入者 |
| 12-25 | 写入走本地 Git 凭据，不调 GitHub App 权限 | 本机已有 `git:https://github.com` 凭据且 github.com 直连可用；403 属权限范围问题，重连无效 |
| 12-25 | 看板放独立分支 `workbuddy/coordination-board`，基线 `e43e192` | 不占用集成窗口 worktree，便于独立审阅 |
| 12-25 | 旧脚本引用只改「操作指引」，不改历史验收记录 | 54 份文档有引用，绝大多数是当时真实执行的记录；改之等于改写历史，违背 `AGENTS.md` 的保留现场要求 |
| 12-25 | 用 `npm test` 统一替代旧三脚本，不补回脚本别名 | 不改 `package.json` 的验收语义；对应单测已在 `tests/*.test.ts` 中 |
| 12-25 | 本地 `词舟-接手看板.md` 降为只读镜像 | 面板预览需要保留文件，但唯一真相必须是仓库版 |
| 12-25 | 聚焦竞态用「局部函数递归 + 有限重试（10 次 / 40ms）」修，不引入新 hook 或改 `enterStage` 依赖 | 避免 react-hooks 依赖变化扩散；保持"进入成句关聚焦首格"的交互语义不变，同时让定时器句柄始终可取消 |
| 12-25 | 回归断言写进 `tests/m21-consolidation-browser.mjs` 而非新建单测 | 该竞态是 DOM/IME 定时器行为，项目没有 React 测试环境；现有浏览器脚本正是原偶发失败所在 |
| 12-25 | 合并 `05ff219` 与 `83ad8d0` 的聚焦守卫并统一用 `slotFocusTimerRef` | 同时保留「焦点已在任意词格内则不抢焦」「IME 合成态及 100ms 守卫期不抢焦」「挂起最多 10 次 × 40ms 重试」与全链路可取消清理，并在 Mac 上用 Next + Pages 并发连续 3/3 次 `m21-consolidation`（含 `stageFocusRace`）实测闭环 |

## 验收证据索引

| 结论 | 证据锚点 |
| --- | --- |
| 520/520 单测、55 页构建、Chrome 回归（M21 深潜研习 103 词） | `e43e192` 的 `HANDOFF.md` 首条；`docs/parallel/integration.md#m21-deep-study-103` |
| 511/511、双轨道 AI 小课 | `docs/parallel/integration.md#m21-dual-track` |
| 509/509、多阶巩固与搭配 | `docs/parallel/integration.md#m21-consolidation` |
| 505/505、前 1,200 词 | `docs/parallel/integration.md#m21-twelfth` |
| 0.18.0 四项与 10 段升级 | `docs/parallel/integration.md#v018-final` / `#v018-accepted` |
| Windows 506/520、lint 零警告、tsc 环境限制 | `docs/VERIFY.md`「Windows 侧实测边界」；本地工作日志 `2026-12-25.md` |
| 第一轮 ② 聚焦竞态修复与回归断言 | 本分支 ② 提交；`components/ai-course-room.tsx`；`tests/m21-consolidation-browser.mjs`（合并后已在 Mac 并发复验 3/3 通过） |
| 521/521、M21 第十三轮（`05ff219`）与 `83ad8d0` 合并并发复验 | `docs/parallel/integration.md#m21-workbuddy-sync`、`#m21-thirteenth` |
| 生产部署与运维手册 | `docs/DEPLOY.md` |
| 手机验收清单 | `docs/mobile-acceptance.md` |

## 已知问题与阻塞

1. **偶发聚焦竞态（已合入并完成 Mac 验收）**：原 `components/ai-course-room.tsx` 的 `enterStage(2)` 裸 40ms 定时器在首次并发负载下晚触发，使 Pages `m21-consolidation` 的 `compositionend` 焦点断言偶发失败。合并 `05ff219` 与 `83ad8d0` 后，已统一采用可取消 `slotFocusTimerRef` + 「焦点已在任意词格内不抢焦」+ 「IME 合成态/100ms 守卫期不抢焦」+ 挂起有限重试，并收编 `stageFocusRace` 回归断言。已在 Mac 上于 Next `:42900` 与 Pages `:42912` 并发负载下连续 **3/3 次**全部通过。
2. **日夜前端待合入后真机复核**　设计 09–12 和两次修复均已接入本地集成线。先回测 06 的横屏键盘与 05、07 的成句，再测连续阅读和后台恢复。原机无本地英语语音，听感待具备语音的设备验证。
3. **`main` 严重落后**：12-15 之后所有 M20/M21 成果均未合入；按 `PLAN.md` 的 M3，合入需用户明确授权，之后才是 Mac mini + Cloudflare Tunnel 邀请码试跑。
4. **交接信息分散**：`HANDOFF.md`、`docs/parallel/integration.md` 篇幅较长，下一步散落在各版本段落中；本看板即为收敛入口，不替代原交接。
5. **长期缺口**　M2 真实 HTTPS 手机闭环与首批内容真人审校、账号找回与个人导入恢复、异地备份与正式恢复方案、真实 AI 模型质量与费用验收、专业语言审校、姓氏 `Cance` 读音。第十七轮后全库已有 10,601 / 14,936 个词条配首选译文，待补 **4,335** 个。

## 下一步清单（按优先级，均可独立验收）

| 优先 | 状态 | 动作 | 前置／责任 | 验收条件 |
| --- | --- | --- | --- | --- |
| P0 | 历史快照已核对 | 核对 `origin/codex/integration-v0.18`（`e43e192`）与本地 `05ff219` + `83ad8d0` 合并快照 | 如需推回 GitHub 须用户确认 | 快照与分支 HEAD 一致，注明核对时间 |
| P1（第一轮 ②） | **已合入并完成 Mac 验收** | 修 `enterStage(2)` 聚焦守卫竞态 | 融合 `slotFocusTimerRef` 非抢焦守卫 + IME 感知 + 挂起重试 + `stageFocusRace` | Next `:42900` 与 Pages `:42912` 并发负载下连续 **3/3** 通过 |
| P1 | 已完成 | 第 13 轮语料扩编（`05ff219`：前 1,300 词 / 6,069 去重词 / 10,136 译文 / 小舟前 195 词 / 1,413 组提示 / 2,616 条补例 / 5,438 对音标 / `(wordId, context)` 双键隔离） | 无 | 详见 `docs/parallel/integration.md#m21-thirteenth` |
| P1 | 已完成 | 第 14 轮语料，新增 393 词、96 组提示、195 条补例 | Mac 集成窗口 | [语境审计、离线问答和浏览器复验](integration.md#m21-fourteenth) |
| P1 | 已完成 | 第 15 轮语料，新增覆盖 383 词、89 组提示、181 条补例 | Mac 集成窗口 | [语境、查词和听写验收](integration.md#m21-fifteenth) |
| P1 | 已完成 | 第 16 轮语料，新增覆盖 371 词、90 组提示、183 条补例 | Mac 集成窗口 | [单空还原、同句不同词与离线问答验收](integration.md#m21-sixteenth) |
| P1 | 本地已整合 | 日夜前端 `431692d` | 设计与集成窗口 | 已复核 103 课及输入法保护，已做安卓首轮，长时间阅读待验 |
| P1 | 首轮已执行，待新提交复验 | 设计 12 连续研习、收卷陪练、短横屏与小舟读页 | 设计窗口操作 Android，集成窗口复核版本 | 按[七项清单](integration.md#design12-android)复验，另做 20–30 分钟真人连续使用 |
| P2 | 待授权 | 按[主分支合入清单](integration.md#m21-main-preflight)保护未提交修改并处理交接冲突 | **需用户明确授权**才推送或动 `main` | 逐项 diff 审阅、复跑测试，记录不合并的原因 |
| P2 | 待启动 | M2 真机 HTTPS 闭环与首批内容真人审校 | 真实设备与真人 | 按 `docs/mobile-acceptance.md` 留证 |
| P3 | 本地已完成，待整合者复核 | 第 17 轮语料扩编（中考全册 1,601 词、另七册各前 1,700 词、小舟前 255 词） | Mac 集成窗口 | 审计 5,290 annotations、10,601 译文、4,335 待补；`npm test` 538/538 与浏览器批次已通过 |
| P3 | 待立项 | 真实模型验收、Android 客户端评估 | 另行立项 | 各自独立验收记录 |

## 协调分支原始验收记录（历史快照）

- 已执行：远程只读核对（分支、提交、commit stats、文件内容、Issues）、两分支 `HANDOFF.md` 对比、`AGENTS.md`／`PARALLEL.md`／`RECOVERY.md` 规范核对、写入权限实测、文档脚本与 `package.json` 比对、本地 `npm test`（**506/520**，14 项为 Windows 平台差异，①② 前后一致）、`npm run lint -- --max-warnings=0`（零警告）、`npx tsc --noEmit`（仅 3 个 Next 生成类型缺失，属环境未初始化，无新增错误）、`node --check tests/m21-consolidation-browser.mjs`、`git diff --check`。详见 `docs/VERIFY.md`。
- **未执行**：Next/Pages 构建、Chrome 回归（含新增的 stage-focus-race 断言）、本地预览服务、数据库备份与恢复演练、真实模型调用。原因是本任务环境为 Windows，无 Mac 运行环境、Chrome 验收链路与原生编译工具；`e43e192` 交接中的 520/520、55 页构建等结论均**引自交接记录，不是本任务重跑的结果**。第 ② 节因此只算「代码已修、静态与单测通过」，**不算验收通过**。
- 权限实测：GitHub 连接器 `POST /git/refs` 与 `PUT /repos/.../contents/...` 均 403（只读）；本地 Git 侧 `git ls-remote` 成功，凭据存在于 Windows 凭据管理器，本文件经本地 Git 推送。

## 服务、数据与备份

- 本任务未启动任何服务、未占用端口、未创建临时数据库或测试数据目录。
- 未执行数据库备份，备份路径／时间／完整性检查：无。
- 仍需保留的未提交或被忽略文件：本任务无；原项目 `data/` 下各轮编辑稿、基线与验收日志仍按原约定保留在本机忽略目录。

## 协调分支交付时的提交查询

`git log -3 --oneline`（在 `codex/integration-v0.18`）：`e43e192` → `c5832f4` → `ba5f018`；本分支提交用 `git log --oneline`（在 `workbuddy/coordination-board`）。

## 协调分支交付时的下一步（历史快照）

第一轮 ② 已合入本地 `codex/integration-v0.18` 并在 Mac 完成并发复验闭环；第 13 轮已于 `05ff219` 完成。后续待用户确认是否推送 `codex/integration-v0.18` 回 GitHub，或继续推进第 14 轮语料扩编（1,301–1,400 词、小舟 196–210 词）、最小 CI 与 `main` 合入清单。每轮开工仍先核对 `设计11/计划与契约.md` 是否落盘；`main` 合入、发布与任何会触发远程行为的动作都需用户明确授权。
