# 0.15.0 D · 词书详情按主题浏览

2026-12-15 开工。聊天 01a27850-e9fe-7652-9708-c4948cd849b7 在独立任务树 /Users/lanmao/.codex/worktrees/book-topics/lexi-study，分支 codex/book-topics，基线 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a。临时根 /tmp/lexi-book-topics.XnmeAt，库为其下 database，预留 127.0.0.1:42114，尚未启动。

主题与搜索、状态筛选取交集，切换工作区清理内存条件，保留整书学习与导出。只改详情、专项组件、辅助函数及独立测试。下一步核对状态、分批显示和词条归属，做实现与独立验证。测试只用临时库，不能改主站或旧预览。中断后检查本树现场和协调树中的 v0.15-prompts.md。

### 主题与交集

已读 Next 客户端、样式和预取指南。按原有 unit 依书中首次出现顺序列出及计数，空导入沿用“我的词汇”，真实空字段单独表示。键入或切换条件重置为 20 条，隐藏路由清空，过期和账号不一致时移除旧内容。7/7 专项通过，见 topics.log。下一步做生产构建、浏览器实测和整书导出比较。

### 首轮验收与细节调整

离线安装、272 项测试、lint、build、tsc、API、wordbooks、content、quality、模拟 AI 均通过。原六套串行 Chrome 通过，见 browser-qxe1a24k。尝试启动第二组时端口仍在用，自动检测中止，等前组退出后再启动。新专项在 macOS 下拉列表方向键未切换值，改为显式选项并用 Tab/Enter 验证焦点、状态筛选和清除。browser-uftge2o0 通过，320、390、1280 截图已复核。截图显示两层焦点框，调整样式仅在外层显示焦点，增大窄屏状态字号。下一步重验。

### D 独立验收完成，停止写入

最终功能 6cd46e0。retest.log 为修正后的 272/272、lint、生产构建 52/52、tsc、API、三项词书和模拟 AI。browser-7580xwaa 下依次通过 book-topics、study-framework、content-expansion、content-quality、word-audio、import-overlap、integration-v014，56 个外壳哈希均一致。shots-book-topics 三张截图，复查长主题无横向滚动。Chrome 独立上下文实测 TSV 100 词、三册原 CSV、共用与同形词、双标签换号与过期、键盘焦点和触摸。通过项目解析及同步接口导入，筛选前后完整导出和排期相同，实际下载 CSV 含全书，断网改名保留原队列且补传仅一次。归档隐藏练习、可恢复。未验实体手机、Safari。未动正式数据。42114 子进程退出。下一步协调独立复验。
