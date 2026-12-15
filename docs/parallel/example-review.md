# 词舟 0.14.0 · 窗口 C · example-review

## 开工 · 2026-12-14（America/Los_Angeles）· WIP

- 目标为三册 150 题的独立离线审校工作表，按 D/S/W 与书内序号核对原语境、释义和第二句。打印人工记录，不判断教学质量，不改原题或接入站点。
- 当前聊天 `01a27805-d117-7811-bfef-56646fb1dcd0`。查最近聊天、附件、worktree、分支、提交、报告和临时根，未发现同任务现场。主目录 main 4695265 有三项原文件，暂存为空。参考树 135365b 干净，已读其 0.14 提示词 C 段与 0.13 最终复验记录。
- 从 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4` 新建 `codex/example-review`，目录 `/Users/lanmao/.codex/worktrees/example-review/lexi-study` 已挂接，初始 HEAD、分支符合，暂存、未暂存、未跟踪及合并状态均为空。
- `mktemp -d /tmp/lexi-example-review.XXXXXX` 得 `/tmp/lexi-example-review.bCWSY5`。留空待首次生成。LEXI_DATA_DIR 为其 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42103，LEXI_ISOLATED_PREVIEW=1。42103 空闲，尚未启动进程或建库。保留所有原服务，包括 3000、41961、42035。无正式库操作或备份。
- 主目录保护文件只读 SHA-256 如下，未复制或暂存。

|路径|开工 SHA-256|
|---|---|
|public/wordbooks/daily-life-50.csv|86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6|
|public/wordbooks/study-campus-50.csv|a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d|
|tests/integration-browser.mjs|4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200|

本次只写报告与本树 HANDOFF。下一步离线安装，核对正式内容和编号，再分阶段实现、测试生成、过滤、打印分页、隔离扫描，跑通用检查及五套串行浏览器。风险包括错配、混入候选、覆盖已有文件、筛选和纸面不符。尚无功能验收。开工轮数本地记录估计 1，预警 80，非后台压缩。

中断时确认本窗口已停写，再查聊天附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -5 --oneline、报告、临时目录和进程归属。保留原树、暂存和证据。临时文件可能被系统清理，未随 Git 保存。

## 一 · 正式材料和题号 · 已验数据层

开工提交 bd8b23b。Node 22.24.0，npm 10.9.9。独立 npm ci --offline --no-audit --no-fund 装入 357 包，已有 ESLint 同伴版本警告，未改依赖。安装后第一次用旧目录名查指南失败，按实际目录读 Next app/getting-started/project-structure、api-reference/file-conventions/public-folder、guides/testing/playwright，工具在 app 与 public 外。

核对内容审查、原质量脚本、三册 CSV、两份补句和原清单文档，逐行另对照审校表中的 150 个编号及拼写。新增 tools/example-review/data.mts 和 tests/example-review.test.ts。固定五文件字节，按文件绑定前缀，以现有导入器算书号，按词条编号和拼写找第二句，保留实际 CSV 行号。生成输入无候选。三册各五主题，每主题十题。

`node --experimental-default-type=module --experimental-strip-types --test tests/example-review.test.ts` 4/4，含原质量验证、运行时逐条对照、11 道候选排除、调序及异常夹具。文件级 ESLint、next typegen 和 tsc --noEmit 通过。轮数本地估计 10。尚未生成 HTML 或启动预览，下一步实现筛选、打印、受限生成器与构建扫描。

## 二 · 单文件与打印布局 · 已验生成器，浏览器及生产扫描待验

数据提交 a41fde7。新增 scripts/build-example-review.mts 与 tools/example-review 下的 index.html、styles.css、app.js，扩展专项。哈希约束的内联脚本与样式，正文用文本节点，按同一批已选条目每两题排一张，显示实际连续或离散题号。题号空白显示全部，05 跨册，D05 单题。筛选在本页内存，四栏仅供纸笔。

`node --experimental-default-type=module --experimental-strip-types scripts/build-example-review.mts --out "/tmp/lexi-example-review.bCWSY5"` 首次生成 example-review.html，权限 0600，SHA-256 dbbbc136db359f5a32b28d456777d6d6cb218a0817f326203fd84cbd0b80d906。随后创建 database、logs、history9，git archive e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public 至 history9。外壳基准 logs/shell.reference。未起服务。

专项 9/9，见 logs/data-html.log。覆盖模板转义、无存储和网络接口、生成一致性、非空/非专用目录、并发独占写、四处扫描正反夹具。首次 lint 提示入口未使用，改为内联模块导出后文件级 ESLint 与 tsc --noEmit 通过。轮数本地估计 19。待真实断网交互、PDF、原工具及通用生产回归。

## 三 · 浏览器与 PDF 初验

生成器提交 889624e。新增 tests/example-review-browser.mjs、docs/example-review.md。用下节共同环境在本树执行 `node --experimental-default-type=module --experimental-strip-types tests/example-review-browser.mjs --root "$ROOT"`，Chrome 159.0.8154.59 断网。logs/preview-1.log 与 .before/.after，四文件前后 8/8 一致。证据 browser-ZtGqil，18 张截图及 5 份 PDF。三种宽度实际逐题对照两句、词义、题号与出处、标记和四栏，遍历 15 主题与三册，检查重置、冲突、刷新、触控与键盘、D01、W50、S06 撇号、W34 长句。无溢出或意外请求，Cookie、本地及会话存储、IndexedDB、Cache Storage 均为空。按钮以拦截 window.print 计数，另用 Chrome page.pdf 实际打印，未打开系统打印对话框。

pdfinfo 与 pdftoppm 核对 A4，首张、长句等肉眼复核。首次 pdf-check.py 文本比对遇到 PDF 字体映射的“⻚”与“页”不同，pdfminer 另有 FontBBox 警告。保留原脚本和 logs/preview-pdf.log。对四个部首形式做等价转换后，pdf-verify.py 逐页按坐标比对页码、范围、实际题号、CSV 行号、词义、原句、补句、四栏文字及横线，108 页全过，最小实测距离约 13.9 mm。见 logs/preview-pdf-2.log。只调整本机校验程序，没有替换 PDF 或放宽内容检查。轮数本地估计 30。待从本阶段提交独立归档，复测通用项、四种工具扫描与五套串行 Chrome。
