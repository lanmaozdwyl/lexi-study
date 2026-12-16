# 词舟 · 三册 150 词离线内容补丁预览与草案工具

用本机 Chrome 打开 `content-patch-preview.html`，允许 JavaScript。文件预载三册 150 词正式材料（[日常 CSV](../public/wordbooks/daily-life-50.csv)、[校园 CSV](../public/wordbooks/study-campus-50.csv)、[职场 CSV](../public/wordbooks/workplace-50.csv)、[日常与校园补句](../content/second-examples.json)、[职场补句](../content/workplace-second-examples.json)）以及第 6 份源文件 [11 对修订候选](../content/revision-candidates.json)，完全离线运行，不连接网络、不写入浏览器存储、不接入网站或 Service Worker，也不修改任何正式 CSV 或 `content/` 文件。

## 双 SHA-256 材料锚定

1. `ledgerMaterialsSha256`（`d115920a4e649cb9a11e40978c652ebeca9cc077cf4912fd1270fa36f9c8dc6b`）：与 [review-ledger](review-ledger.md) 的 5 份正式源文件摘要完全一致，用于校验载入的 `lexi-review-ledger-summary`（版本 `1`）匿名审校汇总 JSON。
2. `materialsSha256`：覆盖全部 6 份源文件（含 `content/revision-candidates.json` 固定 SHA-256 `8366c174ed9ccdf86e971fafd70c1ceeb1d18bea24d1a09c44086eed519d8d1e`），锚定本工具导出的补丁草案 JSON 与回导校验。
3. 可选盲测参考同时绑定 `lexi-trial-summary`（版本 `1`）摘要 `c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e`。

## 使用方式

1. **载入人工审校汇总与盲测参考（可选）**
   - 点击「导入审校汇总 JSON」，选择由 [审校记录汇总工具](review-ledger.md) 导出的 `lexi-review-ledger-summary` v1 文件；校验文件体积、UTF-8 编码、结构完整性、防重复键及 `ledgerMaterialsSha256`，异版或损坏文件一律拒绝并明确提示。
   - 可选点击「导入盲测汇总参考（可选）」，载入由 [盲测结果汇总](trial-summary.md) 导出的 `lexi-trial-summary` v1 文件作为 11 候选补充参考。
   - 审校分歧（同一部分存在 2 种及以上非待审结论）显式标为「存在分歧」，严禁按多数票捏造审校共识。
2. **筛选对照与检索**
   - 支持按**词书**（全部 / D / S / W）、**状态**（全部 / 需修订 / 存在分歧 / 有 11 候选 / 待人工定稿 / 已录草案）与**题号或关键词**（如 `D05`、`d5`、`05`、`blanket`、`流动`）组合筛选。
   - 卡片逐条展示原内容（原句、第二例句、音标、词性、释义、实际作答顺序 `choiceOrder` 四选项与原解析）、11 对候选差异对比与 `reason`（如有）及已载入的人工审校统计/高频标记/匿名批注。
3. **内存中录入草案与导出 JSON / CSV**
   - 可在内存中对任意条目选定意向（`pending`、`keep`、`adopt-candidate`、`custom`、`defer`）并编辑待定文本（`context`、`second`、`meaning`、`explanation`、`distractor1..3`、`note`）；有 11 候选的条目可一键「填入 11 候选作为草案起点」。
   - 「导出补丁草案 JSON」输出 `lexi-content-patch-draft`（版本 `1`），支持通过「载入草案 JSON 继续编辑」回导并校验字段长度、控制字符与双哈希。
   - 「导出补丁草案 CSV」输出 UTF-8 CSV，严格使用 RFC 4180 引号转义，并对 `=`、`+`、`-`、`@`、`\t`、`\r` 开头的公式风险字符串前置单引号 `'`。
   - 「打印 A4 补丁清单」采用 A4 纵向分页（`@page { size: A4 portrait; margin: 14mm; }`，首张总览 + 后续每页 2 题明细）。

## 离线生成与复验

```sh
npm ci --offline --no-audit --no-fund
ROOT="$(mktemp -d /tmp/lexi-content-patch-preview.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types scripts/build-content-patch-preview.mts --out "$ROOT"
open -a "Google Chrome" "$ROOT/content-patch-preview.html"
```

单测、隔离扫描与断网 Chrome + A4 PDF 验证：

```sh
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node --experimental-default-type=module --experimental-strip-types --test tests/content-patch-preview.test.ts
npm run build
node --experimental-default-type=module --experimental-strip-types scripts/build-content-patch-preview.mts --check-build
node --experimental-default-type=module --experimental-strip-types tests/content-patch-preview-browser.mjs --root "$ROOT"
```
