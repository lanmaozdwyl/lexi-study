# 11 道候选内容离线试做工具

该工具把现有 D05、D09、D13、D16、D30、D36、D38、D43、D49、S23、S41 的原题与建议稿生成一个独立 HTML 文件。它不接入学习网站，不写 `public/`，不修改词书 CSV、题目编号、第二例句、正式题库、Service Worker、账号或学习进度。

## 生成与使用

在本 worktree 安装过依赖后，可从项目根目录运行：

```sh
TASK_ROOT="$(mktemp -d /tmp/lexi-content-trial.XXXXXX)"
node --experimental-default-type=module --experimental-strip-types \
  scripts/build-content-trial.mts --out "$TASK_ROOT"
open "$TASK_ROOT/content-trial.html"
```

生成器会先运行已有内容质量核对，验证题号、原题十列、答案索引、11 组版本及候选状态，再将单个自包含 HTML 写入新临时根。生成位置只能是以 `lexi-content-trial.` 开头的临时目录，目标文件已存在时拒绝覆盖。文件内联脚本和样式，设有禁止联网的内容安全策略，可直接在断网状态下打开。试做状态只在当前标签内存中，刷新或关闭即清除。

也可只在本机用 HTTP 查看已生成文件：

```sh
mkdir -p "$TASK_ROOT/site"
cp "$TASK_ROOT/content-trial.html" "$TASK_ROOT/site/"
python3 -m http.server 41983 --bind 127.0.0.1 --directory "$TASK_ROOT/site"
```

该命令只共享 `site/` 中的一份静态 HTML，避免暴露临时根中的其他文件。之后在本机浏览器打开 `http://127.0.0.1:41983/content-trial.html`。完成后在对应终端按 Ctrl+C 停止本地静态服务。

## 试做方式与记录

- 选择 0–4294967295 的整数种子。相同种子复现题目、版本和选项顺序。相邻一对种子使用相同的题序但切换每题哪个版本先出现，以平衡 11 题的先后顺序。
- 每题先遮词填空，然后主动显示目标词和四个乱序选项。11 道候选各有两个版本，分属两轮；第二轮重做同一候选会有练习效应。编号、原题/建议稿标签、正确选项和编写理由都在最后统一揭晓。
- 每版正确选项均沿用原书答案索引。选项乱序按种子重现，每轮及每版本的位置分布尽量平均。每次组合覆盖 5–6 题，四个位置分别有 1–2 个答案。
- 可单选、双选、标为无法判断或跳过。也可记下遮词补法、语境线索和简短意见。内容只留在内存。
- 揭晓页按候选编号并排展示两个版本、选项、当前目标释义、解析、作者给出的候选理由和本次作答。程序只比较选择内容是否包含目标释义，不评估另一词义能否适用于句子。
- 导出按钮由使用者主动触发。JSON 不写入姓名、账号、时间戳或设备编号。导出意见为可选项，因为自由文本仍可能包含个人身份信息。分享前应自行检查并去除身份信息。文件带有演示测试或人工意见的自选标记，工具不核实是否有真人参与。
- 清空操作会删除当前页面内存记录并回到起始页。已经另行下载的 JSON 文件不会被清除。

演示测试和人工意见在起始页分开选择，默认是演示测试。人工意见标签由使用者自行选择，不能证明意见来自其他人。程序校验和作者说明都不是教师审核、专业审校或真实学习者试测结论；候选仍是待审状态。

## 自动化复验

```sh
npm run test:quality
node --experimental-default-type=module --experimental-strip-types \
  --test tests/content-trial.test.ts
LEXI_PWA_PLAYWRIGHT="/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright" \
LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node --experimental-default-type=module --experimental-strip-types \
  tests/content-trial-browser.mjs --shots "$TASK_ROOT/shots"
```

浏览器脚本会自行生成临时材料，在离线 Chrome 上打开；不依赖固定工作树路径或开发服务器。测试覆盖键盘、触摸、跳过、漏答、乱序、双选、无法判断、揭晓、结果 JSON 回读、清空、320/390/1280 像素宽度和外部请求为零。截图由 `--shots` 指定，默认保存在浏览器测试的独立临时根。要在另一台电脑复跑，应提供该机可用的 Playwright 和 Chrome 路径。

在运行生产构建后，执行 `node --experimental-default-type=module --experimental-strip-types scripts/verify-content-trial-build.mts`。该检查扫描 `.next/static/` 和 `.next/server/app/` 中的浏览器脚本、样式与预渲染页面，核对建议稿例句、解析、编写理由及独立导出标记没有进入网站构建。原题 CSV 本来就是网站提供的原始公开文件，因此原句仍可在原 CSV 中读取；工具不会向网站增加另一份候选数据资产。
