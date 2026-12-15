# 0.15.0 A · 筛选错题专项

2026-12-15。任务 mistake-practice，子聊天 01a27931-ec3e-7b83-a292-44c6f9c2d32c，协调聊天 01a27850-e9fe-7652-9708-c4948cd849b7。工作树 /Users/lanmao/.codex/worktrees/mistake-practice/lexi-study，分支 codex/mistake-practice，从 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a 新建。任务说明见 /Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study/docs/parallel/v0.15-prompts.md 的 A 段。

## 开工

临时根 /tmp/lexi-mistake-practice.Ql2lic，库在其 database 目录，env 保存了本机验证的路径和变量。仅 TASK 测试使用 127.0.0.1:42111，开工时未监听。主树原有修改只查哈希，见 main.sha，原外壳哈希见 shell.sha。旧版 public 来自 e51d8eb。旧展示与正式数据均保留。开发中断须核对停写后复用本目录和分支。

目标是从全部筛选命中错题开始本页内存专项，保持原练习和同步不变。重点检查跨标签消错和归档导致题目或选项失效，保留条件与列表批次，练习答对不改进度，用户主动收藏或自评独立保存。下一步读共享专项与错题模块，开发单测、页面与浏览器回归。尚未验收。

## 范围与题量

已读 Next.js 的 use-client 和 CSS Modules 指南。npm ci --offline --no-audit --no-fund 完成，现有 ESLint 同级依赖告警见 ci.log。沿用 filterMistakes、prepareCards、roundSize 和 startRound。对同数量但不同词条的跨标签替换拒绝直接开练。选项来自全部在用词书，目标只从筛选命中中抽取。单测 5/5 通过，含 101 个词随机抽 100、共享词、同形异义、归档、不可练、跨标签变更和重练无写入。见 unit.log。下一步接入本页交互。

## 页面接入与通用检查

错题本筛选框下显示实际可练和本轮题量。沿用共享 Training 和 usePracticeSession，文字、听力和混合题、语音回退与重练一致。正式消错或归档触发整轮结束，返回聚焦命中摘要，保留原筛选和批次。自评变化不改变已发题，回到列表后重算。离页、过期、换号清除。顶部原有两个链接和单题正式练习保持不变。未写入筛选或专项成绩。

本树 npm test 270/270，npm run lint、npm run build（ZqsEjwrMzH6sowLC2zdFG）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、test:wordbooks、test:content、test:quality、test:ai 均通过，详见临时根 checks、test.log、lint.log、build.log、types.log 及各专项日志。AI 仅用模拟。待在 42111 串行验证六套浏览器脚本。
