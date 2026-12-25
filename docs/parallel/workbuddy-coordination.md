# 词舟协调监理 · 接手看板

> **交付方式**：本记录由 WorkBuddy 经**本地 Git 凭据**提交（`git:https://github.com`，用户 `lanmaozdwyl`），未走 GitHub 连接器写入通道。基线为 `codex/integration-v0.18 @ e43e192`，落在独立分支 `workbuddy/coordination-board`，不改动集成窗口 worktree 与任何活跃分支。

任务代号：`workbuddy-coordination`
状态：进行中（协调监理 · 只读核对 + 本任务记录）
更新时间：2026-12-25（Asia/Shanghai）

## 记录方式与授权范围

- 本任务最初经 GitHub 远程只读核对建立；现保留一个**本地浅克隆工作副本**（`D:/Software/workbuddy-workplace/2026-12-25-18-03-59/_lexi_repo`，分支 `workbuddy/coordination-board`），仅用于提交本记录，**没有端口、临时数据库或 node_modules**，也不占用集成窗口的 worktree。按 `AGENTS.md` 与 `docs/RECOVERY.md` 的任务记录要素维护本文件；`HANDOFF.md`、`README.md`、`PLAN.md`、版本号与锁文件按 `docs/PARALLEL.md` 由集成窗口统一整理，本任务不改动。
- 已授权：核对分支／交接／验收／集成状态，审 diff，维护本记录与下一步清单，每轮核对后更新实际状态。
- 边界：**不改功能代码、不合并 `main`、不发布线上、不操作真实用户数据或数据库备份、不代为配置远程或推送部署**。
- 能力边界（实测）：WorkBuddy 的 GitHub 连接器为**只读授权**（`POST /git/refs` 与 `PUT /contents` 均 403 `Resource not accessible by integration`），只能读；本记录改由**本地 Git 凭据**推送，属用户明确授权的方式。github.com 直连可用（HTTPS 200，约 3 秒），无需代理。

## 基线与来源

- 基线提交：`e43e192`（2026-12-25 09:06 UTC / 17:06 北京时间）「记录深潜研习三关重构与百词多义课（103词）集成验收与交接」
- 来源分支：`codex/integration-v0.18`，当前最新且最完整的验收基线
- 核对材料：`AGENTS.md`、两分支 `HANDOFF.md`、`README.md`、`PLAN.md`、`docs/PARALLEL.md`、`docs/RECOVERY.md`、4 个分支及最近提交、Issues 列表、3 个功能提交与 1 个集成提交的 stats

## 状态快照（2026-12-25 18:19 北京时间，P0 核对无新提交）

| 分支 | HEAD | 最后活动 | 角色 |
| --- | --- | --- | --- |
| `codex/integration-v0.18` | `e43e192` | 12-25 17:06 | 集成窗口，**最新验收基线**，已 ff 合入 `c5832f4` |
| `codex/deep-study-corpus` | `c5832f4` | 12-25 11:20 | 仓库默认分支；深潜研习语料窗口，已合入集成；其 HANDOFF/README 落后属正常分工 |
| `codex/cizhou-day-night-ui` | `f6a260f` | 12-23 | 前端设计窗口，仍在等 `设计11/计划与契约.md` |
| `main` | `721b798` | 12-15 | 发布线，落后约 10 天，未合并本轮任何成果 |
| `workbuddy/coordination-board` | `a8a68f5` | 12-25 18:17 | 本任务看板分支，基于 `e43e192`，仅新增 1 个文档文件 |

- 线上：Cloudflare Pages `https://cizhou-ag3.pages.dev` 仍为 M18+M19，M20/M21 全部未发布。
- 预览：`:42900` 隔离预览保持运行供本机体验；`:42912` 已关闭。历史 42205 等地址仅作记录，使用前需核实监听。
- Issues：0 个（状态全部压在 `HANDOFF.md` 与 `docs/parallel/integration.md`）。
- 本轮验收（引自 `e43e192` 交接，非本任务重跑）：`npm test` 520/520、`npx tsc --noEmit` 零错误、`npm run lint -- --max-warnings=0` 零警告、`scripts/audit-context-senses.mts --pending` 通过（38,846 词位 / 14,936 词条 / 前 1,200 词 5,627 去重词不变量不变）、Next 55 页 + Pages 45 页构建、`:42900` 10 路由 HTTP 200、5 组 Chrome 回归、Pages 2 组回归。

## 已完成（本任务）

- 按 `AGENTS.md` 完成只读交接核对，确认交接未中断、最新基线位置与四分支关系。
- 识别并归档下述「已知问题与阻塞」，形成可执行下一步清单。
- 完成首轮 P0 状态核对（18:19）：五个分支 HEAD 与看板快照一致，`e43e192` 之后无新提交；`git push --dry-run` 正常，工作树干净。`设计11/计划与契约.md` 仍未落盘（远程无相关新提交）。

## 已知问题与阻塞

1. **偶发聚焦竞态（未修）**：`components/ai-course-room.tsx:294` 的 `enterStage(2)` 40ms 自动聚焦定时器在首次并发负载下晚触发，使 Pages `m21-consolidation` 在 `compositionend` 焦点断言处偶发失败；单跑重试即通过，未改动代码，可按需加聚焦守卫。
2. **设计窗口依赖未到**：`codex/cizhou-day-night-ui` 与 `/Users/lanmao/Documents/Codex/设计探索/词舟-01` 正等待 `设计11/计划与契约.md`；完成后可直接提取本分支已合入的 103 词深潜语料。
3. **`main` 严重落后**：12-15 之后所有 M20/M21 成果均未合入；按 `PLAN.md` 的 M3，合入需用户明确授权，之后才是 Mac mini + Cloudflare Tunnel 邀请码试跑。
4. **交接信息分散**：`HANDOFF.md` 1,433 行、`docs/parallel/integration.md` 421KB，下一步散落在各版本段落中；本看板即为收敛入口，不替代原交接。
5. **长期缺口**（来自 `PLAN.md` 与最新 HANDOFF）：M2 真实 HTTPS 手机闭环 + 首批内容真人审校、账号找回／个人导入恢复、异地备份与正式恢复方案、真实 AI 模型质量与费用验收、专业语言审校、第 13 轮语料扩编（八册第 1,201–1,300 词、小舟第 181–195 词）、姓氏 `Cance` 读音、全库约 4,946 词条缺首选译文。

## 下一步清单（按优先级，均可独立验收）

| 优先 | 动作 | 前置／责任 | 验收条件 |
| --- | --- | --- | --- |
| P0 | 每轮开工先核对 `e43e192` 之后是否有新提交，更新本看板状态快照 | 无 | 快照与分支 HEAD 一致，注明核对时间 |
| P1 | 修 `enterStage(2)` 聚焦守卫竞态 | 需授权改代码；由 Mac 上窗口执行本地验收 | 并发负载下 `m21-consolidation` 连续多次通过，不改交互语义 |
| P1 | 跟进 `设计11/计划与契约.md` | 设计窗口 | 契约落盘后确认 103 词语料的提取与对接方式 |
| P2 | 收敛集成分支与 `main` 的差距，形成合入清单与 diff 审阅结论 | **需用户明确授权**才动 `main` | 逐项 diff 审阅、复跑测试，记录不合并的原因 |
| P2 | M2 真机 HTTPS 闭环与首批内容真人审校 | 真实设备与真人 | 按 `docs/mobile-acceptance.md` 留证 |
| P3 | 第 13 轮语料扩编、真实模型验收、Android 客户端评估 | 另行立项 | 各自独立验收记录 |

## 实际执行的检查 / 未执行的检查

- 已执行：远程只读核对（分支、提交、commit stats、文件内容、Issues）、两分支 `HANDOFF.md` 对比、`AGENTS.md`／`PARALLEL.md`／`RECOVERY.md` 规范核对、写入权限实测。
- **未执行**：`npm test`、tsc/lint、Next/Pages 构建、Chrome 回归、本地预览服务、数据库备份与恢复演练。原因是本任务环境为 Windows，只有浅克隆副本、没有 node_modules 依赖与 Mac 运行环境；本看板中的验收数据均引自 `e43e192` 交接记录，**不是本任务重新跑出的结果**。
- 权限实测：GitHub 连接器 `POST /git/refs` 与 `PUT /repos/.../contents/...` 均 403（只读）；本地 Git 侧 `git ls-remote` 成功，凭据存在于 Windows 凭据管理器，本文件经本地 Git 推送。

## 服务、数据与备份

- 本任务未启动任何服务、未占用端口、未创建临时数据库或测试数据目录。
- 未执行数据库备份，备份路径／时间／完整性检查：无。
- 仍需保留的未提交或被忽略文件：本任务无；原项目 `data/` 下各轮编辑稿、基线与验收日志仍按原约定保留在本机忽略目录。

## 最近提交查询

`git log -3 --oneline`（在 `codex/integration-v0.18`）：`e43e192` → `c5832f4` → `ba5f018`。

## 下一步具体操作

下一轮核对 `codex/integration-v0.18` 与 `codex/cizhou-day-night-ui` 是否有新提交，确认 `设计11/计划与契约.md` 是否落盘，并更新本看板的「状态快照」与「已知问题」两节；任何代码改动、`main` 合入或发布动作都需用户单独授权。
