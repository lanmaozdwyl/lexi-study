# M20 学习计划和词书统计

2026-12-19，工作目录 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`，基线 `421d105`。保留 M20 在地草稿。与主任务分文件并行，本组代码与专项检查已完成。全局构建、浏览器回归、主交接和本地提交由集成任务统一完成。

## 本组改动

- `lib/study-deck.ts` 的词条选择同时供出题和统计使用。按真实词条 ID 去除手动移出和基础词，避免重复扣减。自动精简会跳过低阶新词，已学词仍按既定排期复习。若手动移出最后一个高阶词，不会把精简词重新塞回队列。自建词书不使用官方难度过滤。
- `getBookStats(progress, bookId, membership, settings)` 返回原词数 `wordCount` 和保留词数 `effective`，以及 `skippedEasy`、`manuallyExcluded`、`effectiveFloor`。已学和百分比以保留词为准。未传设置仍可按原书统计。
- `QueueDeckOption` 包含 `settings`，可选 `membership` 和 `membershipPending`。官方书等待索引期间不预告原顺序，加载失败后可按现有词表回退。学习计划、首页、统计和周报共用 `studyAction(..., deck)`，`queue` 仍是计划内队列，`nextQueue` 对应实际入口，包含加练和跨书复习。恢复默认目标改为沿用新用户初始值 15 词，同时修正 `tests/study-planner-browser.mjs` 的原断言。
- `freshWordCount` 统计未学保留词。常规学习、加练、本书复习、跨书复习、错题本和错词专项统一暂停手动移出的目标，复习列表在截取本轮上限前先做排除。日历、当前记忆健康、统计明细和周报建议同步更新。点选单词、原书差集等专门入口保留独立范围。
- `restoreAllExcludedWords(bookExcludedIds)` 只恢复传入的 ID，空列表不恢复其他书。共用 ID 的词在各书同步生效。无参数保留原全量恢复用法。学习记录、答题历史、热力图、当天已用新词额度均保留。排除设置继续使用浏览器本地存储，不改数据库或账号协议。

## 实际验证

- 新增 `tests/m20-study-deck.test.ts` 共 8 项，连同学习计划、出题、复习、错题、词书、记忆和周报相关测试共 93/93 通过。官方书使用仓内公共数据，自建词书和答题记录均为模拟，恢复测试用内存模拟 localStorage。
- 复现并验证精简词全学完后四级 3151 / 3151、雅思 3309 / 3309、GRE 6356 / 6356 均为 100%，加练为 0。四级首词 movement，雅思加练首词 raid。移出唯一到期词后到期数为 0。M11 样本的六级进度为 1 / 3291，未学 3290。
- 另用内存脚本交叉核对 8 册 × 6 种精简设置 × 3 种出题顺序，共 144 种组合，逐项比较保留、已学、未学、计划预览与加练顺序，全部通过。
- `node_modules/.bin/tsc --noEmit --incremental false` 在其他组补齐编辑中的 JSX 后复跑通过。本组改动文件 ESLint、浏览器脚本语法及 Git 差异格式检查通过。未启动服务或构建，未运行浏览器回归，未访问用户记录、数据库或线上服务。主任务继续做集成验收。
