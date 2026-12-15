# 0.15.0 · B 周报按词书回看

本任务 weekly-books，聊天 01a27932-3a06-7c80-b526-b2c69f2154da，目录 /Users/lanmao/.codex/worktrees/weekly-books/lexi-study，分支 codex/weekly-books，基线 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a。任务全文见 /Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study/docs/parallel/v0.15-prompts.md 的窗口 B。

2026-12-15 开工。全新独立工作树，主目录原始两 CSV 和未跟踪浏览器测试哈希只读保存在 /tmp/lexi-weekly-books.NIoIiQ/main.sha。临时根 /tmp/lexi-weekly-books.NIoIiQ，测试库 /tmp/lexi-weekly-books.NIoIiQ/database，预留 127.0.0.1:42112。旧版 public 从 e51d8eb 独立归档至 /tmp/lexi-weekly-books.NIoIiQ/v4/public。验收环境见 /tmp/lexi-weekly-books.NIoIiQ/env。未启动服务。轮数本地估计暂不可用。

仅改周报相关组件，新增周报按词书汇总工具、单元测试和浏览器脚本。沿用已有日期、可见性与当前词书归属，隐藏不再可见的历史内容，页面只读。先核对原逻辑和指南，再独立实现与检查，串行复验六套浏览器流程。当前未验收。中断后核对停写并复用本树、分支与临时根。

## 日期与归属汇总

依赖按锁文件离线安装通过（357 个包，既有 ESLint peer 提示）。已读 Next.js 16.5.1 本地客户端边界、Link 预取与 CSS Modules 文档。汇总函数直接沿用 reportHistory 的实际日历行，只处理计数非空的日期。按词条 ID、当前书名和在用目录分组，无命中的词书不列出。全周总计与原周报一致，不能根据各书小计相加推算。不可见历史仅返回合计。没有存储或网络。

node --experimental-default-type=module --experimental-strip-types --test tests/{weekly-books,study-reports,report-overlap}.test.ts 共 19 项通过，其中新增 5 项。见 logs/domain-final.log。覆盖空与无日期、跨月跨年、闰日、无效日期、换时区、夏令时首尾、同形独立与跨书共用、重命名、归档恢复、不可见项合计及不改进度。下步实现周报展开和浏览器验收，未启动服务。

## 周报页面接入

在两周对照下增加“按词书回看”。总数、统计日期、当前词书归属说明、隐藏与缺日期合计分开呈现。按书展开，每本首批 4 个词，再按 8 个追加。提取原有两周对照的列表复用，保留键盘焦点和禁用预取。随原周报订阅进度，换周、跨日或时区变化时重建展开状态，换号和授权失效沿用父页面的访问检查。

独立工作树执行 npm test 270/270，npm run lint、npm run build、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、npm run test:wordbooks、npm run test:content、npm run test:quality 与 npm run test:ai 通过。API 自带临时服务选 57887，AI 仅本地模拟。日志在 logs/。下一步启动 42112 临时服务并逐项核对浏览器和截图。仍未完成浏览器验收。

## 2026-12-15 独立验收与停写

本地保存点 c2144e2 开工、9eed442 数据与专项、a575e1b 界面。生产构建 tRbZW7mDYukhTPi1LWd1c，52/52 页。独立启动 node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 42112，核实进程 731 在本树，实际打开 /private/tmp/lexi-weekly-books.NIoIiQ/database/lexi.sqlite。该测试服务已定向停止，42112 已释放，无后台任务。

浏览器环境为双 origin http://127.0.0.1:42112、LEXI_ISOLATED_PREVIEW=1、LEXI_DATA_DIR 指向临时根 database，LEXI_V4_PUBLIC 指向上述独立 v4/public，LEXI_PWA_PLAYWRIGHT 与 LEXI_PWA_CHROME 按 B 提示词。新脚本可指定 LEXI_WEEKLY_BOOKS_SHOTS 输出目录。使用 Chrome 159.0.8154.59 和全新上下文，串行执行 node --experimental-default-type=module --experimental-strip-types tests/名称-browser.mjs。使用临时账号，未接触正式学习库。

- 原 study-reports、report-overlap、study-planner、due-breakdown、integration-v014 全通过，见临时根 base/results、base/各脚本名.log 和 base/shots-*。
- 新 weekly-books 首次通过，见 run1。复核样张时发现 320px 长词截图下部未绘制完整，补等字体和绘制后重拍，保留初版证据。脚本重跑通过，使用 run2/weekly-books.log 和 run2/shots-weekly-books/ 下的 6 张 PNG。320、390 和 1280px 无横向溢出，检查键盘两批焦点、触摸、长词、实际详情跳转、日期切换和空状态。七次执行各自前后核四项外壳 56 次均一致。新增浏览器脚本后又复跑 lint、tsc 通过。
- 跨年选周、自编同形词、内置跨书共用及重复作答产生 15 个全周词条，按当前归属分在五本书。归档后只在新面板给出 13 个不可见词条合计，无该书名、词文、编号或链接。恢复后可重看。原有日视图仍沿用其历史规则。空记录、缺日期、闰日、夏令时、两个时区同一时刻及开页跨日通过。未知词条在汇总函数专项测试，正常客户端会在进度校验时过滤未知编号。
- 查看、换周、归档或恢复后展开、待传期间及第二账号均实测无新增页面请求或存储写入。对照前后完整进度、含排期与操作的账号导出（仅排除生成时间）、修订和本机队列。两标签断网新增一条，周报总数由 15 至 16，队列原样保留，恢复网络只增加一次修订 27 至 28。退出、换号与另一标签发现登录过期后均清空原明细。原有定时账号同步机制不变。
- 主目录受保护的三份文件 SHA-256 复查一致。轮数本地估计已恢复并在结束前复查，未到预警。没有变更对外接口、公共入口、服务工作线程、版本、既有测试或正式数据。未验证手机实机、Safari 与公网。已停止开发写入，交由协调窗口独立导出复验后决定合入。

协调可在 /reports 的学习周报点击“按词书回看”，区域“周报词书明细”下按各书名展开。仅显示所选期间有命中的在用词书。按当前归属展示，同一编号全周只计一次，不能反推当时选书。
