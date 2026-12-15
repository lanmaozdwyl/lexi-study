# import-overlap · 词舟 0.14.0 窗口 D

## 开工 · 2026-12-14 洛杉矶 · WIP

- 聊天 01a27805-fe96-7f52-a042-bec688126fa2。当前窗口独立负责导入预览的本机同形词对照。已核对最近聊天、附件、各工作树、分支与历史，没有同任务旧现场。开工轮数本地记录估计 1，80 预警，未提供自动压缩接口。
- 从固定验收基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 新建并挂接 /Users/lanmao/.codex/worktrees/import-overlap/lexi-study，分支 codex/import-overlap。开始时索引、工作区干净，无未完合并。参考树 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study 的 135365b 含本轮提示词。
- 本任务临时根 /tmp/lexi-import-overlap.dMWxNi。LEXI_DATA_DIR=/tmp/lexi-import-overlap.dMWxNi/database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42104，LEXI_ISOLATED_PREVIEW=1。42104 绑定探测空闲，未启动服务。保留原监听 3000、41961、42035 和所有其他任务。主目录 main 4695265 原三项只读验 SHA-256，见临时根 main.sha。
- 只改导入组件，新增专用组件、逻辑与两份测试，另维护本报告和本树交接。先独立离线安装，读 Next 指南、现有解析、目录与测试。再依次验证去重和边界、页面生命周期、同步隔离与实际导入。风险包括共享词条误计、旧文件迟到、账号变化和重试重复提交。保留原校验、容量、成绩和协议。
- 尚未验收。计划跑通用九项、专项及五套串行 Chrome，保留截图、日志与每套前后四项外壳哈希。只用临时合成数据和模拟 AI，未动正式库、主站或执行正式备份。
- 中断先确认原窗口停写，再核对附件、git worktree list --porcelain、git log -5 --oneline、git status -sb -uall、暂存与未暂存、未完合并、临时根、服务归属与日志。沿用本树与现场，不覆盖在用构建。后续记录按时间追加。
