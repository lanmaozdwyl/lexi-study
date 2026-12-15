# import-overlap · 词舟 0.14.0 窗口 D

## 开工 · 2026-12-14 洛杉矶 · WIP

- 聊天 01a27805-fe96-7f52-a042-bec688126fa2。当前窗口独立负责导入预览的本机同形词对照。已核对最近聊天、附件、各工作树、分支与历史，没有同任务旧现场。开工轮数本地记录估计 1，80 预警，未提供自动压缩接口。
- 从固定验收基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 新建并挂接 /Users/lanmao/.codex/worktrees/import-overlap/lexi-study，分支 codex/import-overlap。开始时索引、工作区干净，无未完合并。参考树 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study 的 135365b 含本轮提示词。
- 本任务临时根 /tmp/lexi-import-overlap.dMWxNi。LEXI_DATA_DIR=/tmp/lexi-import-overlap.dMWxNi/database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42104，LEXI_ISOLATED_PREVIEW=1。42104 绑定探测空闲，未启动服务。保留原监听 3000、41961、42035 和所有其他任务。主目录 main 4695265 原三项只读验 SHA-256，见临时根 main.sha。
- 只改导入组件，新增专用组件、逻辑与两份测试，另维护本报告和本树交接。先独立离线安装，读 Next 指南、现有解析、目录与测试。再依次验证去重和边界、页面生命周期、同步隔离与实际导入。风险包括共享词条误计、旧文件迟到、账号变化和重试重复提交。保留原校验、容量、成绩和协议。
- 尚未验收。计划跑通用九项、专项及五套串行 Chrome，保留截图、日志与每套前后四项外壳哈希。只用临时合成数据和模拟 AI，未动正式库、主站或执行正式备份。
- 中断先确认原窗口停写，再核对附件、git worktree list --porcelain、git log -5 --oneline、git status -sb -uall、暂存与未暂存、未完合并、临时根、服务归属与日志。沿用本树与现场，不覆盖在用构建。后续记录按时间追加。

## 比对逻辑通过，页面 WIP

- 初始化 e14b21f。Node 22.24.0，npm ci --offline --no-audit --no-fund 在本树安装 357 包，已有 ESLint 同伴依赖警告，未改依赖。已读 Next 16.5.1 的 use-client、组件边界、preserving-ui-state 和 CSS Modules 指南。历史 e51d8eb583ccb77ba6390f00889b4b0f1a35e996 的 public 已单独解至临时根 v4/public。
- lib/import-overlap.ts 复用原预览，仅有效文件再用原分隔解析器取真实起始行号。忽略大小写、首尾空白，连续空白按一个空格比，保留连字符及不同撇号。按拼写组列原行及独立 ID，多个词书共用时保留所有书名。只取 catalogBooks 和 catalogWords 的在用数据，不读作答明细，不改词条。
- tests/import-overlap.test.ts 5/5，合跑原 wordbook-import、wordbook-editor、collection-filter、report-overlap 共 30/30，含 100 行对 500 词、重复导入与原记录。日志 special.log、logic.log。首次裸 tsc 缺 Next 生成的 PageProps 和 LayoutProps，见 logic-types.log，运行本树 next typegen 后 tsc --noEmit 与两文件 ESLint 通过。
- 尚无测试服务。下一步接入导入页，验证重选、取消、离页、跨标签、同步重试和窄屏。

## 导入页接入，联测 WIP

- 比对逻辑提交 442097e。components/wordbook-importer.tsx、新增 components/import-overlap/comparison.tsx 和 comparison.module.css。有效文件才提供明确的展开按钮，收起即移除候选。只向比对组件传自定义词书和元数据，沿用现有学习空间订阅与本机访问标记。无新增请求、存储、URL 参数或日志。原确认、整书校验、主动提交与排队函数不变。
- 清除选择会重置文件名、书名、来源、确认、错误与展开状态。每次读文件使用独立序号，读完和提交前复核空间。换号重新挂载，过期隐藏表单，处理跨标签撤权、浏览器 pagehide 和 Next Activity 隐藏。保留公开模板与三册下载入口。
- 本树 ESLint 专项、类型、生产构建 Bcg0TRqxqzdZ0LHwLizLa 52/52、构建后类型均通过。仅本窗口启动并核实 127.0.0.1:42104，初验 PID 52448，目录为本树，实际打开临时根 database/lexi.sqlite。勿覆盖此构建。
- initial/content-expansion 50 题与 200 个选项通过。初验内联脚本第一次 shell 重定向位置有误，未执行，修正后 initial/smoke 键盘展开、两个同形词、触控取消及 320/390/1280 无横向溢出，两套前后四项外壳均一致。已看初图，桌面截图滚动未稳定，后续专项等待画面稳定再截图。下一步补全浏览器专项并跑通用及串行复验。
