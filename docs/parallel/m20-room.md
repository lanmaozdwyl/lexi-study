# M20 学习室

工作目录 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，集成分支 `codex/integration-v0.18`，起点 `421d105` 及本地 M20 草稿。

轮内队列、当前位置、作答状态和撤销由 `lib/study-round.ts` 统一更新。移出最后一题后结算，不会回到已计分的卡片。仅一题时可以从结算撤销。隔题撤销时在未答位置恢复词卡，保留其余队列、重试和已计分结果，清除上一题的判定及复习时间。

学习设置收起，答后先呈现结果和「下一题」，搭配、同词族、助记及笔记放入「深入学习」。手机学习室的伴学入口随页面显示和隐藏，离开后恢复到底栏。

`tests/study-round.test.ts` 覆盖末题、单题、跨题、待重试和结算撤销。`tests/m20-learning-browser.mjs` 已在 Next 与 Pages 本地构建通过，含四级两题的计分复现和 320、390、1280 px 布局检查。完整结果见[集成记录](integration.md#m20)。
