# 0.15.0 C · 三册选择题离线审校

2026-12-15。聊天 01a27932-df85-7673-8dda-a9bf3d23dd90，任务 choice-review，分支 codex/choice-review，目录 /Users/lanmao/.codex/worktrees/choice-review/lexi-study。从完整验收基线 ef184a180ec9339e1d7cc4a8fedac6f072e17b3a 独立建立并挂接，没有旧任务、未提交文件或未完合并。任务说明见协调树 docs/parallel/v0.15-prompts.md 的 C 段。

临时根 /tmp/lexi-choice-review.4Dorny。仅在 127.0.0.1:42113 执行生产浏览器验收，数据库用根下 database，外壳旧版来自 e51d8eb 的独立 public，环境保存在 env。此时尚未启动服务。主目录两份 CSV 和原有未跟踪浏览器脚本的哈希见 main.sha，保留现有服务和工作树。开工本地轮数估计未知。

## 计划与风险

正式 CSV 经原导入流程交叉核对 150 个题号、600 个选项和正确项位置。离线工具独立输出题面和答案，按词书、主题和题号筛选，留多解、难度和修改建议手写栏。不得改动原题、候选、站点、数据、协议或原测试。先完成生成器和单测，再核对打印、无网络存储、浏览器与构建隔离，最后回归原四个工具和通用检查。尚未验收，断线时复用本树、报告和临时根。

## 原题与选项核对

离线 npm ci 完成，原依赖有 peer 提示，见 ci.log。阅读静态导出与 public 约定。原题工具只读取本树三册固定 CSV，校验 SHA-256，再用 starterPreview 与 readDelimited 对照每行、词条编号和选项集合。试学与正式练习都通过 choiceOrder(word.id) 展示稳定排列，导入预览采用另一顺序，因此按实际作答顺序印制并重算正确字母。node --experimental-default-type=module --experimental-strip-types --test tests/choice-review.test.ts 通过 2 项，见 data.log。三册 150 题，600 个选项，排除 11 份改稿。尚未生成工作表或运行浏览器。轮数重新检查可用，当前本地估计约 10。

## 首版单文件生成

数据核对提交 e06ecbe。现有工具保持不动，沿用第二例句工具的临时根限制和已知构建标记检查。工作表 HTML 只把当前所选题面或答案核对页加入页面，单击切换保留范围。三栏用于纸面书写。7/7 专项通过，ESLint 定向通过。首次未生成 Next 类型直接执行 tsc 时原页面的 PageProps、LayoutProps 未定义，见 types1.log。执行 node node_modules/next/dist/bin/next typegen 后 tsc --noEmit 通过，见 typegen.log、types2.log，未改站点或类型。首个输出 /tmp/lexi-choice-review.C1f1Iy/choice-review.html，SHA-256 1a329fe4dcab4b1a7c948d45ee6ddf952a63277549225d3ccc479acb7df136bb。下一步实测离线切换、PDF 及生产回归。

## 离线浏览与打印核验

生成器首版 2a3b60f。新增独立浏览器脚本及 tools/choice-review/check-print.py。首轮 Chrome 断网操作、PDF 页数和外壳通过，见 try1.log，浏览器截图在 /tmp/lexi-choice-review.C1f1Iy/browser-jNL9eQ。查看渲染页后增大答案字号和字距，另建输出 /tmp/lexi-choice-review.Fwlbq8。第二轮浏览器日志 try2.log，截图和 10 份 PDF 位于该输出的 browser-19FoIY。首轮几何检查在 D36 发现 Chrome 的文字层用部首「⻢」表示「马」。用 pdftoppm 实际渲染核对字形后，在比较脚本增加该映射。未变更题库、PDF 或可见文字。见 print2.log、print3.log。两版页面、两份答案及 320/1280 界面样张均已查看。第二轮 152 页题目、选项、答案、解释、页码、手写空间与边距通过，最小边距 13.90 mm。尚需生产构建、全量测试和原工具回归。
