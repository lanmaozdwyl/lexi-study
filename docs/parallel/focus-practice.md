# 词舟 0.10.0 · 窗口 A · focus-practice

2026-12-13（洛杉矶）。生词本专项练习、看中文选英文、听发音选释义、混合题和错词重练。每阶段进度按时间追加，以末节为准。

## 现场与恢复

- 原聊天 `01a26f35-9eac-7e23-abb1-2c6375120218`，挂接 `/Users/lanmao/.codex/worktrees/focus-practice/lexi-study`，分支 `codex/focus-practice`，固定起点 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。以 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 A 段为准。
- 独立临时根 `/tmp/lexi-focus-practice.bu2Ta3`，预留 127.0.0.1:41961，数据放 database，测试日志和截图分别放 logs、shots。临时文件可能被系统清理。未操作正式数据库或正式备份。
- 接替时先确认旧聊天停止写入，按 docs/RECOVERY.md 核对附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -6 --oneline、合并状态、HANDOFF、临时根与 lsof 监听。复用现场和未提交文件。不要原地重建正在预览的构建、跑 SW 更新、重建任务或改主目录。
- 运行环境如下，均在本任务独立目录使用。仅在端口空闲、已有服务停止后启动。

```sh
export ROOT=/tmp/lexi-focus-practice.bu2Ta3 LEXI_DATA_DIR=/tmp/lexi-focus-practice.bu2Ta3/database LEXI_APP_ORIGIN=http://127.0.0.1:41961 LEXI_PWA_ORIGIN=http://127.0.0.1:41961 LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' LEXI_PWA_SHOTS=/tmp/lexi-focus-practice.bu2Ta3/shots
```

## 01 · 初始化

- 主目录 main e40dab0 及参考目录 codex/integration-v0.9 b22f2aa 已只读检查。主目录暂存为空，两份 CSV 和未跟踪 tests/integration-browser.mjs 的 SHA-256 与 0.9 集成报告末表一致。保留 3000、41932、41941、41945。初查未发现同任务聊天、分支、工作树、合并、报告、临时根或进程，41961 空闲。新工作树起点核对干净。开工轮数本地估计 3，预警 80。
- 进行中。仅建立本报告和 HANDOFF，尚无应用测试或服务。下一步离线安装、读本版 Next 指南，分阶段交付组题与单测、/practice 与生词本入口、浏览器验收和交接。仅本轮保存成绩，检查统计、归档、跨账号与语音清理。公共导航、版本、依赖、学习室留给协调窗口。
- 验收计划包括 npm test、npm run lint、npm run build、npm run test:api、npm run test:wordbooks、npm run test:content、固定数据专项和隔离 Chrome 320/390/1280 宽度，区分设备语音事件、模拟与人工评听。
