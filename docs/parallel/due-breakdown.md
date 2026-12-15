# 0.14.0 · 窗口 B · due-breakdown

## 任务与恢复

- 2026-12-14 洛杉矶，聊天 `01a27805-a360-7e61-9cc0-8f78f1a7d673`，本窗口独立执行。工作树 `/Users/lanmao/.codex/worktrees/due-breakdown/lexi-study`，分支 `codex/due-breakdown`，固定基线 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4`。完整任务见 `/Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study/docs/parallel/v0.14-prompts.md` 窗口 B。
- 独立临时根 `/tmp/lexi-due-breakdown.ljEZZH`，LEXI_DATA_DIR 为根下 database。LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42102，LEXI_ISOLATED_PREVIEW=1。仅回环、合成账号、独立上下文。日志在 logs，截图在 shots。依赖、构建和临时库不入 Git，不操作正式库。
- 接手前确认此聊天已停写，再查附件、git worktree list --porcelain、git status -sb -uall、git diff 及 --cached、git log、进程目录与临时根。保留未提交项和原树。提交号用 git log 查询。运行中的构建不可覆盖，端口归属先复核。
- 范围限统计日历、专属组件、分组逻辑、专项测试与本树报告和交接。只展示已有计划，防止到期边界过时、跨号残留和链接预取。保留原复习入口及七天日历。验收含单测、lint、生产构建、类型、API、词库、内容、质量、模拟 AI 和五套串行浏览器测试，逐套核对四项外壳。

## 开工 · WIP

已读入口、历史交接与核准提示。当前任务无旧树、分支、报告、临时根或其他同任务聊天，附件从空到已挂接。新树 HEAD 和基线一致，暂存、未暂存、未跟踪及合并均为空。主目录 main 4695265，参考目录 135365b。开工查见 3000、41961、42035 监听，全部原服务保留。42102 空闲，未启动。轮数开工本地估计 1。下一步独立离线安装、核读 Next 指南和已有排期，再开发、测试，当前未验收。

主目录原文件只读 SHA-256

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

## 分组与日历边界 · 专项通过

初始化 e979ae6。离线 npm ci 安装 357 包，既有 ESLint peer 警告，未改依赖。已核读安装版 Next 的 use client、Link、预取和 CSS Modules 指南，以及统计、计划、学习引擎、账号和原测试。e51d8eb583ccb77ba6390f00889b4b0f1a35e996 的 public 单独导出至临时根 v4/public。

分组只取 reviewPlan 已到期词条 ID，按 batch 和剩余 due 的原顺序展示。刷新边界取下次到期和本地午夜中较早者。测试用同形异 ID 的导入词复核跨书结果。专项在洛杉矶、上海、UTC 各 6/6，含回拨的两个 01:30、23/25 小时日、闰日、跨年与同刻。与 study-engine、study-insights、study-planner 合跑 31/31，定向 ESLint、Next typegen、tsc 通过，见 logs/logic*。WIP，下一步接入统计和账号可见性检查。尚未启动服务。

## 统计页接入 · 初验通过

分组提交 605291b。原“现在可复习”增加明细开关，展示本机统计时点、跨书计划的排序模式和上限。两组各先显示 4 词，每次再看最多 8 词，键盘继续时聚焦首个新增词。词条详情沿用 /words/<id>，关闭预取。当前书及跨书入口、原七天列表和排期不变。仅从在用词表显示明细，原学习记录中不可用词只保留序号和状态。复用现有账号访问标记，换号重建，已过期时隐藏日历，保留拼写区原过期提示。到期、午夜、焦点、重新可见和页面返回时更新。

定向 lint、tsc、生产构建 52/52 通过。Chrome 游客 320、390、1280 宽触控展开，本轮 3、后续 5、末批键盘焦点和无整页横向溢出通过。日志 logs/ui*，截图 shots/ui/smoke，四项外壳前后一致。仅本次直接子进程 51734 已在结束时停止。WIP，待账号、队列和完整回归。

## 浏览器专项 · 已通过

页面提交 09e7442。新增 tests/due-breakdown-browser.mjs，定向 lint 通过。首次 logs/try1 在页面加载前冻结浏览器时钟，等待明细按钮超时。改为页面就绪后暂停，精确推进到到期前 1 毫秒、到期、闰日午夜，再验证焦点和可见性恢复。logs/try2 已通过，补强午夜附近日期选择、长词布局、正式判分及两组截图后 logs/try3 再次通过，shots/try3/due-breakdown 下 9 张截图。三次直接子进程均已停止，含失败轮的四项外壳前后一致。

合成账号 23 个到期词按重点优先分为 6+17，原当前书复习仅 1 词。三宽、归档、恢复、正式复习后、离线、第二账号共 8 段操作均无请求和 Storage 写入。逐段比对完整进度、账号、导出内容（单独校验生成时间）、修订号、全部本地存储和待传操作。实际下载前后一致。双标签归档与恢复修订 27→28→29，按展示顺序完成正式 6 题后 35。断网答题 1 条，重连 36，投影、服务端及下载完全一致。撤销访问、重登、退出、换号均未残留旧词。WIP，待固定代码提交后从独立归档复跑通用和浏览器回归。

## 独立通用复验 · 通过

代码与专项固定为 354b5aad07f0491a91f8d4aa28bef5818f006163。git archive 此提交至临时根 final/site，独立执行 npm ci --offline --no-audit --no-fund。日志 logs/final/results 和各命令同名日志。npm test 246/246，失败与跳过均为 0。另跑 due-breakdown 6/6，原 study-engine、study-insights、study-planner、study-reports、report-overlap 39/39，均已包含在总数内。npm run lint、npm run build 52/52（构建 ID 0lN9h7XBHUTgd5FcsiupP）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（独立临时端口 57045）、test:wordbooks、test:content、test:quality 及 test:ai 均通过。AI 仅本地注入，真实调用 0。WIP，下一步在该归档中串行浏览器回归，另查原学习与拼写流程。
