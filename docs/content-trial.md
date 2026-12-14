# 词舟语境盲测 · 11 对待审题目

## 打开和试做

用 Chrome 打开生成的 **content-trial.html**。这是一个自包含的离线文件，打开后可以直接试做，无需登录、联网、启动网站或安装扩展。只需这一份文件。仓库中的 `tools/content-trial/index.html` 是生成模板。

1. 初次体验请保留「演示测试」。实际审阅者可以选「人工意见」。这只是自选标记，无法验证参与者身份或专业资质。
2. 保留自动生成的随机种子，或输入指定种子。点击「开始试做」。每轮 11 题，共两轮。
3. 先看遮词句，可记录一种或多种补法。点击「查看单词和选项」后，本题的初始补法锁定。选一项词义，觉得有双解就同时选两项。再次点选可取消，也可标记「无法判断」。选填语境线索与简短意见，记下哪些选项也合理，以及取舍依据。
4. 可以用数字键 1–4 选择，随后按 Enter 前进。也可用 Tab 切换焦点，按空格激活按钮。输入意见期间数字和换行只作用于文本。触屏直接点按选项和按钮。
5. 「跳过」会清除此题选择并保留备注。「提前结束」可先核对进度，回到漏答题或继续试做。至少提交一次选择或标记一次无法判断后，才可主动揭晓。提前揭晓也会列出全部题目，并区分跳过与未作答。揭晓后整轮锁定。
6. 在「逐题对照」按编号展开，对照两种写法、选项、自己的判断、目标释义、解析及编写理由。程序仅核对是否选中目标义，双选中的另一项是否合理需要独立复核。
7. 需要带走结果时点击「导出匿名 JSON」。清空并确认后回到起始页。答题中途也能清空。刷新或关闭会丢弃页面内存中的内容，已经下载的文件保留。

## 解读结果和隐私

- 默认记录为 `demo`，请与自选的 `review` 分开存放。演示输入、程序比对和候选编写理由均不能当作学习者盲测或教师审校结论。11 对材料仍为待审状态。
- 只在用户点击导出时生成 `content-trial-用途-种子.json`。格式为 `lexi-content-trial-results`，`schemaVersion` 为 1。保留材料摘要 `materialsSha256`、用途、种子、分类计数及 22 条按展示顺序排列的记录。每条含编号、版本、轮次、选项顺序、状态与所选释义。`targetIncluded` 为 true 或 false，无法判断、跳过、未作答均为 null。
- 不写姓名、账号、时间戳或设备编号。默认排除补法、线索和意见。只有勾选「附上补法、线索和意见」才附加 `guess`、`clue`、`opinion`。自由文本和自填种子可能含身份信息，分享前请自行检查。工具不上传、不写浏览器持久存储，也不会把结果导回正式进度。
- 同一份材料和同一种子可复现顺序。整数范围为 0–4294967295。希望两位审阅者先看到相反版本时，可分别用一个偶数和紧随其后的奇数，如 42 和 43。两个种子保留题序，逐题交换先出现的版本。每轮两版各有 5 或 6 题，同一目标词的两次展示至少间隔 5 道其他题。四个正确位置每轮及每版分别出现 2 或 3 次，全程分别出现 5 或 6 次。
- 第二轮可能受到练习和记忆影响。分析时保留先后顺序，优先比较首次接触的判断。盲测依靠页面分阶段呈现，静态文件本身含揭晓材料，查看源码可能获知答案。开始前请勿查看复核表或已揭晓的截图。

## 从源码生成

在独立工作树或源代码副本根目录，使用 Node.js 22.6 或更新版本。全新副本可先用 `npm ci --offline --no-audit --no-fund` 安装已缓存的锁定依赖。只使用成品时无需安装。

```sh
TASK_ROOT="$(mktemp -d /tmp/lexi-content-trial.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types \
  scripts/build-content-trial.mts --out "$TASK_ROOT"
open -a "Google Chrome" "$TASK_ROOT/content-trial.html"
```

末行是 macOS 的打开方法。生成器只写入直接位于 `/tmp` 或系统临时目录下的 `lexi-content-trial.*` 独立目录。拒绝将符号链接作为输出目录，目标文件存在时拒绝覆盖。临时目录可能被系统清理，可以重新生成。

生成前沿用已有的内容质量校验。D05、D09、D13、D16、D30、D36、D38、D43、D49、S23、S41 各取原题和建议稿，逐项核对十列、原词书和词条编号、四个选项、原书答案索引及待审状态。显示时再按种子打乱顺序。不会改动原 CSV、编号、补句或题库，不加入网站资源、账号或 Service Worker。

## 自动化复验

在上面的终端中运行。其他电脑请将两个浏览器变量改为当地可用的 Playwright 模块和 Chrome 可执行文件路径。

```sh
export LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
npm run test:quality
node --experimental-default-type=module --experimental-strip-types \
  --test tests/content-trial.test.ts
node --experimental-default-type=module --experimental-strip-types \
  tests/content-trial-browser.mjs --shots "$TASK_ROOT/shots"
```

浏览器脚本自己生成材料，用独立 Chrome 上下文断网打开本地文件，核对全部题面和乱序选项、两轮作答、键盘触控、提前结束、三次下载回读、清空、重新开始和页面外部请求。默认截图位置为脚本自行创建的临时目录，指定 `--shots` 时保存到指定位置。截图涵盖 320、390、1280 像素，均使用演示模式。

在无人使用的独立副本完成 `npm run build` 后，运行下列检查。已有预览运行的目录请勿原地构建。

```sh
node --experimental-default-type=module --experimental-strip-types \
  scripts/verify-content-trial-build.mts
```

检查器在 `.next/static/`、`.next/server/`、构建顶层及 `public/` 的文本产物中查找 11 条建议句、解析、编写理由、工具和候选文件名及导出标记，包含预渲染页、RSC、源映射与 SW。它检查已知文本和常见转义形式，无法排除任意编码。原题 CSV 仍是网站已有的公开资源。
