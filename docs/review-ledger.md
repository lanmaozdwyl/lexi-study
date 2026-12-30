# 词舟 · 三册 150 词离线人工审校记录汇总工具

用本机 Chrome 打开 `review-ledger.html`，允许 JavaScript。文件预载三册 150 题（`D01–D50`、`S01–S50`、`W01–W50`）的原句、第二例句与实际作答顺序（`choiceOrder(word.id)`）四选项及原题解析，完全离线运行，不连接网络、不写入浏览器存储、不接入网站、账号或 Service Worker，也不修改三册正式 CSV 或引入 [11 道修订候选](content-quality-review.md#十一题待审稿)。

## 使用方式

1. **录入与导出单份审校记录**
   - 在顶部「匿名审校标签」填入本次审校代号（1–40 字，例如 `R1` 或 `审校A`，**请勿填写真实姓名、邮箱或设备信息**）。
   - 每题包含**原句（`context`）**、**第二例句（`second`）**与**选项（`choices`）**三部分，可分别选定状态（`待审 pending`、`通过 approved`、`需修订 revise`、`存疑 uncertain`）、勾选或添加审校标记（每部分最多 6 个、每个最多 24 字）并填写文字批注（最多 240 字）。
   - 点击「导出匿名 JSON」下载规范结构 `lexi-review-ledger`（版本 `1`）；也可用「载入单份继续编辑」重新读取已有文件继续修订，「清空草稿」立即丢弃当前输入。
2. **多份匿名 JSON 合并汇总与分歧对比**
   - 切换到「多份汇总与分歧」，点击「选择多份匿名 JSON」可一次多选（最多 200 份，单份 ≤ 768 KiB，合计 ≤ 16 MiB）。每次选择会替换上一批结果。
   - **去重与匿名边界**：按规范化内容严格去重（忽略缩进与对象键序）；同标签但内容不同的两份文件分别计入，不推断审校者身份，不按文件数折算独立人数。
   - **分歧标识**：按词书与 15 个主题统计已覆盖题数与各部分状态分布。只要同一题的同一部分存在 **2 种及以上不同非待审结论**（如 2 份通过、1 份需修订），即显式标为**存在分歧**，严禁按多数票捏造多人共识，严禁自动替换或改写正式 CSV。
   - 可点击「导出汇总 JSON」（格式 `lexi-review-ledger-summary` 版本 `1`，不能回导为单份审校记录），或点击「一键清空汇总」立即丢弃内存数据。
3. **筛选与 A4 纵向打印汇总表**
   - 支持按**词书**、**主题**、**状态**、**分歧与关注**（全部 / 仅多人分歧 / 需修订或分歧 / 含修订、存疑或分歧）及**题号**（如 `D05`、`d5`、`05`、`S`）组合筛选。
   - 点击「打印 A4 汇总表」，在打印设置选择 **A4 纵向**、默认边距（`@page { size: A4 portrait; margin: 14mm; }`）、100% 缩放，关闭浏览器页眉和页脚。第 1 页输出总览、按词书及 15 个主题汇总表，后续每页排布 3 题明细，每页均重复筛选范围与页码。

|题号|词书|原题与选项来源|第二例句来源|
|---|---|---|---|
|D01–D50|日常生活|[日常 CSV](../public/wordbooks/daily-life-50.csv)|[日常与校园补句](../content/second-examples.json)|
|S01–S50|学习与校园|[校园 CSV](../public/wordbooks/study-campus-50.csv)|[日常与校园补句](../content/second-examples.json)|
|W01–W50|职场沟通|[职场 CSV](../public/wordbooks/workplace-50.csv)|[职场补句](../content/workplace-second-examples.json)|

五份源文件均有固定 SHA-256 校验并据此计算确定性 `materialsSha256`。导入时使用 UTF-8 严格解码、冒号成员计数防重复键校验、结构字段检查与摘要匹配，拒绝损坏、越界、异版或重复键文件。

## 离线生成与复验

在独立源码副本使用 Node.js 22.6 或更新版本和本机已有的依赖缓存。输出只接受本人在 `/tmp` 直接新建的私有空目录（`/tmp/lexi-review-ledger.XXXXXX`），拒绝链接、重复使用或覆盖文件。

```sh
npm ci --offline --no-audit --no-fund
ROOT="$(mktemp -d /tmp/lexi-review-ledger.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types scripts/build-review-ledger.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/review-ledger.html"
```

隔离构建扫描与断网 Chrome + A4 打印验证：

```sh
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node --experimental-default-type=module --experimental-strip-types --test tests/review-ledger.test.ts
npm run build
node --experimental-default-type=module --experimental-strip-types scripts/build-review-ledger.mts --check-build
node --experimental-default-type=module --experimental-strip-types tests/review-ledger-browser.mjs --root "$ROOT"
/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python tools/review-ledger/check-print.py "$ROOT"/browser-*
```

隔离扫描检查 `.next` 顶层文件及 `.next/static`、`.next/server`、`public` 中的文件名与内容标记（含常见 `\uXXXX` Unicode 转义），仅忽略 `required-server-files.(js|json)` 中记录工作树自身根路径的字段。
