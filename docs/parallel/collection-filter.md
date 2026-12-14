# 0.13.0 窗口 A · collection-filter

## 开工 · 2026-12-14 · WIP

- 聊天 `01a27541-2876-76c0-8d88-efc2ebaec7ca`。仅本窗口写入。工作树 `/Users/lanmao/.codex/worktrees/collection-filter/lexi-study`，分支 `codex/collection-filter`，基线 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`。任务书在 `/Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md` 的窗口 A 段。
- 读过主目录与参考目录交接及项目约定。开工无同任务聊天、附件、分支、工作树、任务报告或临时根。按指定基线新建并挂接，HEAD 一致，未合并项、暂存、未暂存、未跟踪均空。Git 默认身份不可用，提交逐条取基线作者，不改配置。主目录 main 4695265 的两项修改与一项未跟踪只核对 SHA-256，清单 main.sha 在临时根。
- 独立临时根 `/tmp/lexi-collection-filter.gR1uUG`，LEXI_DATA_DIR 指向其 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:42031`，LEXI_ISOLATED_PREVIEW=1。仅监听回环。端口预检空闲，尚无本任务服务。保留旧服务，开工监听抽查见 listeners-before.log。Node 22.24.0、npm 10.9.9。仅用临时合成账号、数据与模拟 AI，无正式库操作或备份。compact-before-limit 开工本地估计 2 次，80 次预警。
- 目标为生词本筛选结果在当前页直接练习，保留既有入口、网址与专项规则。仅改生词本页面和样式、专项组件，新增筛选逻辑、专项单测与浏览器脚本，另维护本报告和 HANDOFF。重点防止遗漏分页外词条、同形误合并、归档或换号后残留、临时信息外传与正式进度变化。
- 下一步为离线安装，阅读 Next 本地指南和现有代码，分阶段实现与核验。待验通用九项、专项、word-collection、focus-practice、practice-recap、integration-v012 和新增 Chrome 流程，检查 320/390/1280、键盘触控、双账号双标签、弱网、进度与队列，保留原始日志与截图。
- 中断后先确认旧窗口停写，按参考目录 docs/RECOVERY.md 核对附件、本树 HEAD、历史、暂存与未跟踪、临时根、构建和服务归属，沿用原树和现场。勿在服务使用中构建。未验项保持 WIP。交总协调独立审阅，不合 main、不推送、不发布。

## 筛选与出题逻辑

开工提交 `8417279e848c3ced7c415f28d51e929bf4b1f3c0`。离线安装 npm ci --offline --no-audit --no-fund 成功，原 ESLint peer 提示见 ci.log。已读当前 Next 的 use-client、server-and-client-components、preserving-ui-state、css 指南及原生词本、专项和两份指定浏览器脚本。路由实际在 app/(workspace) 下。复用 practiceCatalog、prepareCards、roundSize 与 startRound，分页仅用于列表。对比当前完整命中集合，开始前同数量换词也不自动出题。空集与无适配选项返回空。单测 `node --experimental-default-type=module --experimental-strip-types --test tests/collection-filter.test.ts` 5/5，含 38 条分页、103 抽 100、同形、交集、归档、跨账号缺失与选项冲突。两份新文件 ESLint 通过。日志 core-unit.log。下一步接入界面，整体仍 WIP。
