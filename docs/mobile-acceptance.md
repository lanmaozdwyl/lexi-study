# 手机与浏览器离线验收

2026-12-13（洛杉矶），窗口 D。只用独立回环生产构建、全新浏览器上下文与临时账号。证据根目录为 `/tmp/lexi-mobile-offline.GKA8Us`。截图只含测试数据，保存在本机临时目录。

## 基线复现

在 e51d8eb 的生产构建注册临时账号，在 /wordbooks 滚到“离线学习”，切到“日常核心”并轻触准备。用 Chrome 159 无头、isMobile 和 hasTouch、320×620 CSS 像素。在 DevTools 或 Playwright 切换离线，旋转至 740×320，将移除按钮滚到视口中央。再用同一浏览器断网打开 /app，选书，按 1，点选答案。实测脚本和输出在 before.cjs、before.log。

| 步骤 | 原版实测 | 截图（shots/） |
| --- | --- | --- |
| 320px 准备 | 选择框字号 13px，高 40px。移除按钮高 40px，打开链接高 21.4px。仅下拉标记保存，没有总词量 | before-320.png |
| 740px 横屏断网 | 没有水平溢出，但 elementFromPoint 在移除按钮中心命中浮层段落，挡住按钮 | before-landscape.png |
| 320px 断网重开 | 移除按钮宽 34.5px，页脚链接高 21.4px | before-offline.png |
| 键盘和触屏答题 | 数字 1 未选答案。轻触后焦点回到 body，反馈在下方屏外 | before-answer.png |
