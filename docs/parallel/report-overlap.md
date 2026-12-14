# 词舟 0.13.0 窗口 B · report-overlap

## 开工与恢复 · 2026-12-14 07:54 洛杉矶

- 任务为在 /reports 的周报中展开「对照两周词条」。仅聊天 01a27541-439f-7f23-bb2b-33afc9d52e1f 执行。已核查聊天、空附件、worktree、分支、三类改动、提交、报告、临时根与监听。无同任务旧现场。主仓库 main 4695265 暂存为空，参考树 codex/integration-v0.12 在 d30f61c，干净。指令见 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md 的窗口 B。
- 从完整验收提交 fc1a4f97e0a3a66d369a71d769f63f03d7c88787 新建并挂接 /Users/lanmao/.codex/worktrees/report-overlap/lexi-study，分支 codex/report-overlap。初始 HEAD 等于基线，工作区与暂存干净，无未完合并。只改本报告、HANDOFF.md、components/study-reports/，新增 lib/report-overlap.ts、tests/report-overlap.test.ts 和 tests/report-overlap-browser.mjs。保留公共入口、统计、原测试、依赖、版本、SW、协议及服务端。
- 新根 /tmp/lexi-report-overlap.xHI0Pn，仅在此放日志、截图和临时账号库。LEXI_DATA_DIR=/tmp/lexi-report-overlap.xHI0Pn/database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 同为 http://127.0.0.1:42032，LEXI_ISOLATED_PREVIEW=1。42032 空闲，未启服务。开工 lsof 和 netstat 在指定旧端口中仅见 3000、41961 监听。所有既有服务与工作树原样保留。无正式数据读写、迁移或备份。
- 主树三项只读哈希保存在根下 main.sha，daily-life-50.csv 为 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6，study-campus-50.csv 为 a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d，未跟踪 tests/integration-browser.mjs 为 4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200。
- WIP，开工轮数本地估计 3，未验收。先离线安装、读本树 Next 指南、周报代码及原测试。核实日期截断、按 ID 去重、无日期/归档/不可识别边界，验证账号切换与只读性。待通用九项、专项和五套隔离 Chrome，含三种宽度、键盘及触控。只用模拟 AI。
- 中断先确认本窗口停写，复用本树和临时根。核查 git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、git rev-parse HEAD、端口归属、构建、日志及最新交接。保留未提交文件与忽略的本地依赖和构建，禁止重建覆盖在用服务。每阶段审查差异、暂存和本地提交，交总协调独立审阅。

## 阶段一 · 日期与词条分组

- 初始化 0d91bbb。Node 22.24.0、npm 10.9.9，npm ci --offline --no-audit --no-fund 安装 357 个包，保留原 ESLint peer 警告。阅读本地 Next 16.5.1 的客户端边界、CSS Modules 与 Link 预取指南，核实 report-page.tsx、review-advice.tsx、report.module.css、lib/study-reports.ts、study-insights、study-engine、原周报及统计测试。next typegen 成功，原 reports、insights、engine 合跑 27/27。
- 新增 lib/report-overlap.ts 和 tests/report-overlap.test.ts。复用 reportHistory 返回的两段首日及截止日，本地日历逐日查活动，剔除无效日。每段按 ID 去重，保留首次出现顺序。只为当前可见词返回拼写及释义，归档及未知仅返回状态和内部键。原 normalizeProgress 通常已剔除未知 ID，保留到周报的未知 ID 用直接构造的进度验证，不读原始存储绕过清理。
- node --experimental-default-type=module --experimental-strip-types --test tests/report-overlap.test.ts tests/study-{reports,insights,engine}.test.ts 通过 32/32，其中新增 5 项。各夹具核对三组 ID、总数、并集互斥、周报两个 distinct 与输入快照，含跨年、周一、闰日、夏令时、时区、空周、重合/无交集、旧进度、归档恢复、同形及跨书。文件级 ESLint、tsc --noEmit 均通过，日志在 logs/logic*。未启服务。WIP，待接入界面并验证真实操作。

## 阶段二 · 周报界面

- 逻辑提交 1e58441。仅接入 components/study-reports/report-page.tsx、week-overlap.tsx、report.module.css。使用原页面同一份进度和 history，复用原账号权限与计时刷新。默认折叠，展开才计算并挂载。选择日期、本机今日或账号变化时重建对照，三组各先显示 4 条，每次加 8 条。可用词按原 /words/ 详情路径并关闭预取，仅主动进入才导航。归档和未知无链接，不显示原文。空周、单侧无记录及无日期另提示。
- 文件 ESLint、tsc --noEmit、npm run build 52/52 通过。本树构建 reJ1RrDnEvKVWKKgP7aJV，已核实直接子进程 97077 只监听 127.0.0.1:42032，暂供专项，禁止原地重建。Chrome 159.0.8154.59 合成游客初验，前周与所选周各 6，三组 5/1/1，共 7。键盘展开、触控加载与换日清空、1280/390/320px 无横向溢出，操作区间无请求。见根下 logs/ui-* 和 shots/probe-*.png。WIP，待账号、队列、完整导出、浏览器脚本与通用回归。

## 阶段三 · 生产浏览器专项

- 功能提交 0f54d43。新增 tests/report-overlap-browser.mjs，脚本仅允许隔离回环预览和临时库。首轮 logs/try1.log 在 320px 换日区间捕获原错题、专项路由与 JS 预取，严格零请求断言失败。独立游客保持面板收起，在窄屏滚到每日控件也出现 Next-Router-Prefetch 1 的 /mistakes 和 JS，见 logs/mobile-control.log。仅将换日和归档检查的加载视口设为 1280×1600，让现有入口在基准快照前加载。展开、分批与收起仍实测 1280/390/320，未过滤任何请求或改旧组件。
- logs/try2.log 与 shots/try2/ 通过。固定浏览器日期的临时账号，前周同期及本周各 18 词，13/5/5 共 23 个，逐条核对链接，两个 allocate 同形分列，检查 80 字符词。归档后仅状态、恢复后可进详情。闰日、夏令时同一时刻洛杉矶周日与上海周一、全重合、无交集、部分、旧版缺日期、跨年换日/换周、跨标签退出与新号通过。检查区间在动作前后单独通过测试客户端读取 /api/progress 及 /api/account/export 完整 JSON。校验并单独排除生成时间 exportedAt，比较其余所有字段、修订号及 localStorage 与队列原始值摘要。六个操作区间均无页面请求和 Storage 写入，资料一致。修订号 47，测试主动归档与恢复分别至 48/49。另一标签真实离线答题，1 条待传期间保持 49，联网仅至 50。第二账号 0。
- 已核实本窗口服务端口、目录、临时库和进程句柄。WIP，待补核键盘加载后的焦点体验，再用固定提交的独立副本串行执行全部通用和五套 Chrome。

## 阶段四 · 键盘加载与焦点

- 浏览器脚本提交 5456b8d 后补查。320px 下 Enter 展开最后一批，原按钮卸载后焦点落到 BODY，再按 Tab 已跳过新增词。见 logs/focus-before.log。已从直接句柄停 97077，确认释放后重建。在 week-overlap.tsx 与模块样式中让键盘触发的加载聚焦首个新增链接或状态行，触控不主动抢焦点。补充脚本覆盖 Space 开第二批、Enter 开末批和归档行。
- 定向 lint、tsc、生产构建 52/52 通过。已核实 PID 99733 目录、42032 和临时库。logs/focus-after.log、logs/try3.log 和 shots/try3/ 显示焦点正确、六个只读区间均通过。99733 已从直接句柄停止。WIP，下一步从本阶段提交导出 final 独立全验。

## 阶段五 · 固定功能与测试提交的通用验收

- 功能与测试 53cb51b0fa01bb018bb9cbd3f4bc172f5247564c。git archive 精确提交到临时根 final，独立 npm ci --offline --no-audit --no-fund，使用开工段双 origin、临时库和隔离标志，NEXT_TELEMETRY_DISABLED=1。所有命令在 final 内执行，证据在 logs/final/source、results 和同名 .log，原 ESLint peer 警告未改依赖。
- npm test 219/219，失败、跳过、取消均 0。node --experimental-default-type=module --experimental-strip-types --test tests/report-overlap.test.ts 5/5，原 tests/study-{reports,insights,engine,planner,planner-sync}.test.ts 用同一命令复验 41/41，专项已含在 219 中。npm run lint、npm run build（52/52，构建 qeEj53k2wQlB8F3EuKLK7）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（临时回环 57490，原脚本自管库）、npm run test:wordbooks、npm run test:content、npm run test:quality、npm run test:ai 全部成功。三册 150 词、300 语境和 11 道候选校验通过。只用本地模拟响应，未调用真实模型。外壳和主目录三项哈希复核一致。
- 当前 42032 空闲。WIP，待 final 内串行运行五套浏览器验收并检查进程与差异。
