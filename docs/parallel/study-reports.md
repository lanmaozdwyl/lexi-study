# 词舟 0.10.0 窗口 B · study-reports

2026-12-13（America/Los_Angeles）。任务为每日学习回顾、学习周报与复习建议。阶段记录按时间追加，以末节为准。

## 任务现场与恢复

- 聊天 `01a26f35-ca37-7811-a577-745f36341401`，独立工作树 `/Users/lanmao/.codex/worktrees/study-reports/lexi-study`，分支 `codex/study-reports`。固定基线 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。执行依据为 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 B。
- 本机临时根 `/tmp/lexi-study-reports.j1mIld`，仅用其 database 子目录，测试日志存 logs，截图存 shots。仅绑定 127.0.0.1:41962，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41962，LEXI_ISOLATED_PREVIEW=1。测试用独立 Chrome 上下文和临时账号。无正式数据操作、迁移、备份、真实 AI、外发、推送或发布。
- 中断时先按参考目录 docs/RECOVERY.md 确认旧窗口停止写入，复用本工作树、分支和临时库。核对聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -6 --oneline、合并现场、本报告、HANDOFF.md 和 lsof 监听。保留原文件及未提交工作。预览运行时禁止原地重建和改写 SW。失败或交接时标明 WIP。每阶段先记录、检查差异、只暂存任务文件并本机提交。
- 开工和约每 10 次响应及收尾用 compact-before-limit 检查本地估计。80 次预警先保存交接，缺少真实压缩接口时按技能提醒并等待。

## 初始化 · 进行中

- 已通读指定提示词、项目约定、并行与恢复说明及 0.9 验收。当前聊天初始无附件，无同代号旧分支、报告、工作树、临时根或写入进程。已创建并挂接工作树，基线、分支、空暂存及工作区验证通过。当前仅新增本报告和更新本树 HANDOFF.md。本地响应估计 9。
- main e40dab0 的两份 CSV 未暂存、tests/integration-browser.mjs 未跟踪，三者 SHA-256 与 0.9 验收报告一致，暂存区空。参考树 b22f2aa 干净。保留 3000、41932、41941、41945 的原进程。41962 空闲，尚未启动测试或预览。
- 下一步先离线安装锁定依赖并阅读随包 Next 指南。分阶段实现只读聚合与单测、/reports 与 /stats 最小入口、隔离 Chrome 浏览器专项和回归。公共导航、首页、版本及跨任务联动交协调窗口。保持原历史、日历、拼写和同步行为。
- 待验收 npm test、lint、生产 build、test:api、test:wordbooks、test:content、报告专项及 320/390/1280px 键盘触控、账号切换、归档恢复、前后进度与待传队列对照。统计只采信真实日期和词条 ID，当前状态与历史分开。

## 阶段一 · 聚合与建议通过专项验证

- 初始化 `cfe4b111c51f8ad37dbc1d6978be47932fa9bbab` 后执行 `npm ci --offline --no-audit --no-fund`，Node 22.24.0、357 个包，保留既有 ESLint 插件 peer 范围提示。随包 Next 16.5.1 指南位于 node_modules/next/dist/docs/app/getting-started/，已读页面、组件边界、use client、导航与 CSS Modules。
- 新增 lib/study-reports.ts 与 tests/study-reports.test.ts。以提交时的本地日期键聚合，周一至周日，当前周截至本机今天，与上周同样经过的自然日比较，未来不补零。按 ID 统计活跃天、不同词、跨日再练、当日词条和“首次有记录”。旧版无日期的词仅参与当前状态。累计拼写保留归档历史，可练词按当前目录过滤。依次建议到期批次、错题、拼写、自评、收藏或计划，沿用既有排期与链接。全为进度快照的只读计算。
- `node --experimental-default-type=module --experimental-strip-types --test tests/study-reports.test.ts` 通过 9/9，TZ 分别为 Asia/Shanghai、UTC、America/Los_Angeles 时也各 9/9。覆盖跨年、闰日、七日边界、夏令时、两设备不同日期、上周为零、共享及同形词、旧版、归档恢复和建议次序。专项 eslint 通过。第一次直接 tsc 缺少基线页面使用的 PageProps、LayoutProps，执行 `node_modules/.bin/next typegen` 后 `node_modules/.bin/tsc --noEmit --incremental false` 通过。未改框架配置。日志在 logs/spec-*.log。最新本地估计 19。
- 仍在开发，下一步完成页面与统计入口，待全套测试和浏览器验收。

## 阶段二 · 页面与生产构建

- 聚合提交 `e4cbf31028505fe4c76624f1eee70855c5ecb1ea`。新增 app/(workspace)/reports/page.tsx、components/study-reports/{report-page.tsx,review-advice.tsx,report.module.css}，仅在 components/study-stats.tsx 加一处入口。使用已有账号状态与进度订阅，按账号重新挂载，过期隐藏报告。日期输入、周与日切换、按日双柱趋势、最近一次练习、每日词义与详情、当前建议、状态、自评及累计拼写均在站内呈现。仅在用词条提供详情或练习。
- 已通过 next typegen、tsc --noEmit --incremental false、npm test 139/139（无跳过）、npm run lint、npm run build（Next 16.5.1，50/50，/reports 静态入口）、npm run test:api（临时端口 55189，含临时备份，已停）、npm run test:wordbooks 和 npm run test:content（基线两册与三册 150 词、250 句）。见 logs/ui-*.log、books.log 和 content.log。
- 公共 components/app-shell.tsx 暂无 /reports 映射，桌面面包屑会回落到“账号与同步”。请协调窗口接入学习统计导航与首页并统一标题。版本仍为 0.9.0。下一步启动 41962 隔离生产构建，补 Chrome 专项、截图和实际 API 对照，未完成浏览器验收。

## 阶段三 · WIP，浏览器验收中

- 5010804250a4839eb926297078b8e8ebb2cac014 生产预览仅绑定 127.0.0.1:41962，PID 74951，日志 logs/preview.log。Chrome 159.0.8154.59，Playwright 1.62.1。tests/study-reports-browser.mjs 首轮已验证上海日期、空与旧本机进度、跨年、半周对照与长词布局，仍未完成。Next 保留了 /stats 的折叠项，宽泛的 main summary 同时命中两个元素导致严格模式失败（logs/browser-1.log），将按“日期与统计说明”定位后复验。

## 阶段三 · 浏览器通过

- 将脚本定位改为精确的“日期与统计说明”后，`node tests/study-reports-browser.mjs` 在独立 Chrome 159.0.8154.59 连续两轮通过（logs/browser-2.log、browser-3.log）。Node 22.24 直接导入 .ts 时提示按 ES 模块重解析，不影响校验。npm run lint 通过。
- 独立上下文与随机临时账号，经 /api/progress 提交 23 个操作。固定浏览器时钟到洛杉矶 2025-01-01（周三），本周 3 天、4 个不同词、2 个跨日再练，上周同期 2 天、3 个词、0 个跨日再练。上周四在完整周计入，在周一至周三比较时排除。上海相同时刻为 1 月 2 日。验证跨年、夏令时边界、旧版 v1 未写回、上周为零、同形词、关闭后累计拼写、80 字母词。点击和 Enter、空格、触控通过。
- 从 /stats 实测 7/30 天、七日复习日历与拼写可用。报告跳转到跨书复习、错题、生词本、拼写记录和详情并实际打开，前后 GET /api/progress 全对象与 revision 23 一致，页面没有进度写请求，队列为空。主动归档与恢复使 revision 到 25，活动量不变，归档词不再链接。另页断网实际作答 1 题，报告翻周后待传键值逐字节不变，服务端保持 25，重连仅到 26。跨页退出、换号、日期重置与过期隐藏通过。未观察到外部学习请求或页面错误。
- 核看 shots/reports-{320,390,1280}.png、archived-{320,390}.png 和 empty-320.png，未见横向溢出。整页截图中的手机底栏固定在截取时的视口边缘。手机为 Chrome 模拟，未验真机与 Safari。下一步补查日期键盘编辑及离线访问标记，之后复核最终分支和服务。

## 阶段四 · WIP，日期键入和访问边界

- 浏览器专项提交 `8eeeec7456e0db70ac5bfc5dd93179a13bd031d6`。补查逐个数字键编辑日期，复现输入年份首位后浏览器发出 0002-01-01，受控字段把中间值重置成今天。此前完整日期填入、键盘按钮通过，未覆盖此路径。下一步允许保留中间输入，补测逐键编辑及另一页已确认登录失效后账号接口不可达的情况。先停本窗口 PID 74951 并核实无监听再构建。

## 阶段四 · WIP，已复现两种边界情况

- logs/browser-4.log 确认原控件逐键输入 2024 后仍显示 2025。独立复现用另一标签确认过期，再让报告重载时无法连接 /api/account，logs/probe-expired.log 显示原页面重新呈现缓存报告。需与既有单词详情一样遵守本机访问标记。已停本窗口首个预览，未改动其他进程。

## 阶段四 · 日期与账号修正通过

- 日期编辑保留原生控件的中间值，失焦恢复有效选择。报告复用现有 offlineOwner 与当前账号状态，访问失效会隐藏报告，无需改动同步、离线存储或 API。窄屏新增“复习建议”页内跳转，日期范围换行时保持完整日期。
- 第一次修复后复测的年份断言仍失败（logs/browser-5.log）。测试停在 12 月 30 日，只改年份却期望 1 月 1 日。改为先点今天、核对完整初值再逐键输入，复测通过。中英文环境独立试输 20241231 均得到 2024-12-31。logs/browser-6.log 通过，新增未来日期、触控跳到建议、在线过期复验后，browser-7.log 和 browser-8.log 均通过。核对 shots/advice-320.png 的跳转落点与按钮无遮挡。
- 本轮 npm run build 50/50、npm test 139/139 和 npm run lint 通过（logs/edge-*.log）。已停第一版后再构建，新版 41962 PID 76965。未开启其他开发服务。下一步对最终代码与已有统计相关脚本复验，检查提交范围、原文件哈希与运行状态。
