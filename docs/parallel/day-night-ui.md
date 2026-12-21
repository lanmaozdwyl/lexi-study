# 日夜小舟前端接入

2026-12-20（America/Los_Angeles） · 本地首轮验证通过，待集成窗口复核。独立设计预览站已发布。学习应用尚未发布本轮界面。

## 范围与接手位置

- 分支 `codex/cizhou-day-night-ui`，工作树 `/Users/lanmao/.codex/worktrees/cizhou-day-night-ui/lexi-study`。从 `codex/integration-v0.18` 已验收的 `1f8d190` 开始。在本目录运行 `git status --short --branch`、`git log -3 --oneline`、`git diff --stat 1f8d190 HEAD` 可找回保存点和完整文件清单。
- 集成工作树在 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，本轮只读核对。保留另一窗口进行中的第六轮内容、发音与题面修改。沿用[双方分工](integration.md#2026-12-19--设计探索与学习功能分工)。旧 main 未参与。
- 设计目录在 `/Users/lanmao/Documents/Codex/设计探索/词舟-01`。设计 05 保留源图和规范，设计 06 的 [本地对照册](/Users/lanmao/Documents/Codex/设计探索/词舟-01/设计06/日夜前端对照.html) 收录本分支使用全新访客资料的浏览器截图。切换九个页面和四种窗口，点击可放大。
- [独立设计预览](https://cizhou-daynight-preview.pages.dev/) · [场景索引](https://cizhou-daynight-preview.pages.dev/guide/) · [动作册](https://cizhou-daynight-preview.pages.dev/actors/)。知道地址的人可以查看。仅部署静态演示，沿用设计 05 的八册样题、边界题及示例问答。试学进度刷新重置，外观偏好保存在浏览器。演示站没有账号、服务器问答和学习数据接口。未向[现有内测站](https://cizhou-ag3.pages.dev/app)部署任何文件。

## 体验与交互契约

| 入口 | 本分支已接入的体验 | 继续由学习功能提供 |
| --- | --- | --- |
| 首页与日程 | 纸船海湾配分段进度，月夜灯塔配波形进度。读出当前词书和目标，首要操作沿用开始或继续学习。换书、待复习、计划与分析可达 | 当前词书、每日目标、今日完成、连续天数、待复习量和原有学习入口。未修改计算和队列 |
| 背词 | 阅读区域保留单词、音标、例句与作答控件的优先级。手机小舟收进学习栏，桌面避开答题区域。揭晓后保留反馈和进入下一题的原有规则 | 词条、题型、选项、音频、判分、释义是否可见、复习和记录写入 |
| 词书 | 八册与自建词书共用扁平封面。列表、详情和换书抽屉沿用原选择和设置操作 | 书目、已学与总数、顺序、过滤、覆盖率与加入状态 |
| 问答 | 点击小舟可查看语境和快捷提问。待答可点提示，答后可追问例句。拼写隐藏词不从题头显示。无词时引导输入，等待中显示思考，失败可重发。同题关闭再打开保留草稿，换题清空 | 现有问答上下文、词典和回答来源、答案可见性与实际输出。无新增模型调用或服务接口 |
| 外观 | 顶栏保留快捷深浅色切换，「日夜」提供自动、固定白天、固定夜晚和减少动态效果。夜间首页海浪声默认关闭，手动开启，在离页、切换白天或页面隐藏时停止 | 仅设备本地偏好，不写入用户进度或云端 |

自动按设备本地时间从 06:00 开始白天、18:00 开始夜晚，可调整并支持跨午夜。已有 `lexi-theme-v1` 的固定选择优先，自动模式清除固定选择。新增 `lexi-day-night-v1` 保存 `day`、`night`、`quiet`。若存储被禁用，设置仅对当前页面生效。支持系统减少动态效果，内存较低且浏览器公开该指标时减少动作。专注学习时用表情反馈，限制大幅动作。

`components/study-room.tsx` 只增加事件常量导入，以及在 `[cardKey, finished]` 改变时发出不带数据的 `lexi-study-turn`。定时换色避开当前题、弹窗和编辑状态，下一题或收尾再同步。事件只让外观组件重读时间，不提交答案、改题序或清空学习会话。合入时保留功能窗口后续的例句、发音、题型与答案判断。

## 文件与资源

- `app/layout.tsx`、`app/day-night.css`、`lib/day-night.ts` 与 `components/theme-toggle.*` 控制首帧、颜色变量、字体和本地时钟。暖纸白 #FCF8EF 配深绿 #164F43，深蓝 #0C1227 配薄荷色 #8CF1DB。使用系统中文宋体、拉丁衬线后备和原有界面字体。
- `components/` 中的 app-shell、landing-page、landing/hero-sandbox、boat-mark、dashboard、day-route、harbor、sea-sound、study-plan、animated-number 和 confetti-burst 负责导航、欢迎页、首页与动效。volume-cover、wordbook-library、wordbook-detail、wordbook-shelf 和 book-switcher-drawer 负责词书。
- `components/study-companion.tsx` 和同名 CSS 模块保留两套 SVG 的七个状态。薄荷船长与星灯水母共用纸冠与表情规则。状态为待机、答对、答错、连对、专注、思考和鼓励。companion-slot、floating-companion、use-companion-dock、study-room 与 study-deck-controls 负责位置、问答和题面。以本分支的 React 与 CSS 为后续维护源。
- `public/day-night/bay.webp` 是设计稿海湾图的 WebP 版，505,314 字节。夜景 `public/day-night/lantern.svg` 来自设计稿的本地矢量图。图标沿用 lucide-react，声景用 Web Audio 合成。未引入新运行时依赖、远程字体或外部音频。演示词条许可与署名留在设计 06 发布包，正式内容继续遵循项目词库许可。
- 新增 `tests/day-night.test.ts` 与 `tests/day-night-browser.mjs`。调整 `tests/m20-motion-browser.mjs`，移除旧立体书悬浮和倾斜预期，核对书名与焦点稳定、切书标识、两种角色的正常与减少动态效果。

## 实际验证

- `npm test` 487/487，`node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint app components lib scripts tests cloud`、`npm run build`、`npm run build:pages -- --preview` 通过。Pages 命令仅构建本地预演目录。
- 生产构建的本地 Chrome 回归 15/15。对应 `tests/<名称>-browser.mjs`，分组日志在忽略目录 `data/day-night/final-{a,b,c}.log`。
  - study-expressions、day-night、m20-motion、m201-character、m201-dock。
  - study-shortcuts-mobile、m201-companion、m20-learning、m201-flow、m21-study。
  - study-visual、study-input、study-cues、m201-spelling、study-planner。
- 专项验证在模拟上海时区 17:59 打开四级 movement，在 18:00 保留当前题、选项与提问草稿，提示未暴露“社会运动”，首次提交只记一次，进入 wave 才切换到夜间。另核对海浪声开关、偏好持久化、专注模式、小屏大字、横屏、长词和连续作答。专项脚本只接受 `LEXI_APP_ORIGIN` 指向 127.0.0.1，依赖本地 Chrome 和 Playwright。
- 320 × 568、390 × 844、768 × 960、1366 × 830 的日夜各九个页面共 72 张截图，检查时未观察到页面横向溢出。对照册在离线浏览器逐张解码通过。在线演示另在 390 × 844 与 1366 × 800 试用，核对了两种形态、两套七个动作、提示、答题、下一词和 16 个场景入口。线上演示主页、动作册、索引、WebP 与发布包校验一致。内测站 /app 返回内容与发布前校验一致。
- 仅用临时测试数据库和独立浏览器上下文。测试服务 127.0.0.1 的 42672 端口已停，本轮临时 SQLite 已清理。未接触真实学习数据，无数据变更或迁移。构建和日志位于忽略目录，复查时可用 `data/day-night/`。一次性转换参考稿在该目录的 `first-conversion/`，不可回写覆盖已经精修的组件。

## 交给集成窗口

1. 等集成窗口保存第六轮后，在新验收点复核本分支增量。交接时用共同基线只读三方试合 `components/study-room.tsx` 成功，尚未实际合并。合入时同时保留双方的 HANDOFF 记录。保留本分支的换题通知以及集成侧的发音和题面更新。
2. 用最新的四级、六级例句和发音、隐藏拼写、长释义、问答重试、换书和跨日夜连续学习复验。核查离线资源更新、PWA 恢复、Android 软键盘和真机安全区。完整的真机连续学习 20–30 分钟、次级页面逐页精修、账号同步与全量功能回归留待后续。
3. 集成窗口负责最终功能验收和后续内测版发布。当前仅完成独立分支本地保存与隔离的演示上线，未合入、推送或更新正式学习站。

## 第二轮 · 2026-12-20 晚（洛杉矶）

用户认可当前日夜视觉，沿用两套同身份角色与主题。在本分支的 `b8b7af6` 上纳入集成窗口已验收的第七轮 `13b8fd7`，未触碰其工作树内第八轮的变更。先对照已有页面与实际数据，再精修复习和报告、单词详情、账号、设置及常用入口。重新验证日夜、读音与逐句听写、报告和表单。集成和发布责任不变。本阶段开始时设备列表无可用手机，计划用独立测试资料验证浏览器布局与交互，单独记录真机缺口。

2026-12-20 第八轮同步。前端已在 `80a39b1` 完成第七轮基线接入，工作中集成方保存了 `411bda2`，本次继续纳入该验收点。确认其没有与第二轮 UI 修改重叠的组件。中兴 ZTE 8012N Android 10 已接入，Chrome 通过 USB 反向转发连接 127.0.0.1 的临时访客站，验证日夜、问答、软键盘、连答、学习报告、登录表单入口和词典布局。未登录个人账号。实测系统未提供可用的英语本地语音。记录本轮需要复核的旧脚本、字色与例句位置问题，第二轮代码与最终验证待下个保存点。
