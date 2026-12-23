# 日夜小舟前端接入

2026-12-22（America/Los_Angeles） · [第三轮交付](#第三轮交付--2026-12-22洛杉矶)已在独立前端分支 `codex/cizhou-day-night-ui` 完成，已同步学习窗口第十一轮验收提交 `5505829`。含中兴 Android 10 新构建真机复验、22 组通过的 Chrome 回归、临时 API/模拟 AI/Pages Worker 检查以及相对 `5505829` 的可合入代码补丁。独立设计预览站仍为首轮，正式学习应用尚未发布本轮界面。下文按时间保留现场，接手时先看第三轮。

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

## 第二轮交付 · 2026-12-21（洛杉矶）

### 当前基线与使用方式

本轮只在 `codex/cizhou-day-night-ui` 工作。第七轮和第八轮验收点已分别经 `80a39b1`、`181e85c` 同步到前端分支。最近纳入的集成提交为 `411bda2`，交接时集成工作树仍有后续的未提交修改。先以 `git diff --stat 411bda2 HEAD` 看含首轮的完整前端差异，用 `git diff --stat 181e85c HEAD` 只看本轮。正式集成时先检查两个分支的共同基线，保留学习窗口后续的例句、词义和问答更新，合并时保留双方交接记录。旧 main 未参与。

本轮没有部署。独立在线演示仍是设计 06。设计 07 的[离线单文件](/Users/lanmao/Documents/Codex/设计探索/词舟-01/设计07/词舟日夜对照-单文件.html)展示接入正式词书后的本地画面。支持切页、日夜、尺寸与原图放大，图中按钮仅展示布局。对照册使用全新的本地访客样本，不含手机屏幕内容或个人资料。

### 页面和数据约定

| 页面 | 交互与反馈 | 接入约束 |
| --- | --- | --- |
| 首页和计划 | 安装提示出现时为开始按钮留空间，横屏时表单在导航上方滚动。触摸、键盘和关闭安装提示后均能继续学习 | 沿用现有每日目标、计划设置、下一轮预览及储存方式。安装提示标记仅用于布局 |
| 统计和复习 | 练过词且仍有计划内题目时显示“继续学习”。7 天或 30 天历史可选日期，定位到期明细、未来 7 天、记忆和拼写。无记录时显示空态 | 保留原有 `studyAction`、`dailyDone`、队列、到期时刻、掌握度和复习入口。加练与跨书复习不受改名影响 |
| 学习报告 | 周报、上一周与今天、每天回顾和复习建议。图表数字和选中日期在夜间保持可读 | 沿用本地时区、历史日期和跨词书计数。未新增指标或改公式 |
| 单词详情 | 先看词形、读音、当前词性和语义、例句及译文。标题旁展开全部，折叠时保留所选例句。朗读本句合并到播放区的“朗读例句”，展开后仍可逐句播放。手机上下排列，桌面双栏 | 继续使用现有例句 ID、当前语境释义、发音来源及播放设置。保留搭配、词形、词典和出处。未发现可用本机语音时不自动切换到联网发音 |
| 生词本、错题本和工具箱 | 按任务分组，保留检索、过滤、专项练习、撤销和错题巩固。两种主题共用按钮与文字层级 | 沿用词书、收藏、熟悉程度、错题及练习入口。未改答题与记录规则 |
| 账号与离线管理 | 创建账号或已有账号，登录后显示小舟头像和同步状态。数据副本、密码与离线管理可直接定位 | 复用当前账号、会话、导出及离线组件。仅在本地临时数据库测试注册和导出，未在真机登录 |

样式入口为 `app/day-night.css`、`app/globals.css`、`app/theme-dark.css` 和对应组件的 CSS Modules。沿用首轮日夜配色、中文标题、正文和英文阅读字体，输入框在手机上优先 16px，主要触摸目标至少 44px。保留减少动态效果和静心设置。Impeccable 扫描提示两处通用字体，分别是全局字体栈和音标后备字体。为延续排版与音标覆盖保留，未增加网络字体或运行时库。未申请新增后端字段或 API。

### 本地验证记录

- 497 项单测通过。TypeScript、ESLint、Next 生产构建、Pages 本地预览构建和 Git 空白检查通过。没有发布到 Cloudflare。
- 通过 22 组浏览器检查。脚本位于 `tests/`，以下均省略 `-browser.mjs` 后缀。
  - 日夜与学习流程包括 `day-night`、`m201-flow`、`m20-motion`、`m20-learning`、`m21-study`、`study-planner`、`m18-memory-health`。
  - 小舟与交互包括 `m201-character`、`m201-companion`、`m201-dock`、`m201-spelling`、`study-visual`、`study-shortcuts-mobile`、`study-expressions`、`study-input`、`study-cues`。
  - 词条与发音包括 `m21-pronunciation`、`m14-confusable`、`m13-guides`、`word-audio`。另有 `install-banner` 和新建的 `day-night-pages`。
- 新脚本 `tests/day-night-pages-browser.mjs` 只在独立 127.0.0.1 预览、临时数据目录和新浏览器上下文中运行。核对横竖屏学习计划、第二个标签页中的 2 / 15 与继续学习、按题切换日夜、统计与周报、词条例句切换、收藏搜索与撤销、错题筛选、临时账号与导出。浏览器时钟从 17:46 加速至 18:11，四级 15 个词加 1 次重测，原词进度各登记 1 次。此项不代表真人连续学习 25 分钟。
- 安装提示测试在一次性副本中模拟安装事件、离线、恢复和待升级状态。原工作树和副本的 Service Worker 完成后校验一致。真机未安装应用，未更改系统语音。安装测试只改页面定位并增测两种主题和小屏，保留原对比度和触达断言。角色与记忆曲线测试固定初始白天，避免夜晚运行时切反。
- 在 Chrome 测试视口 320 × 568、390 × 844、740 × 360、768 × 960 和 1366 × 830 检查日夜 11 个场景，未发现页面横向溢出。横屏学习计划修复后，在 568 × 320 到 820 × 410 的六组横屏尺寸及两组竖屏下复核了表单底部、保存和底栏点击位置。对照册的目录版与单文件版均通过离线验证，每版 110 张图。
- Android 10 物理设备 ZTE 8012N 的 Chrome 通过 USB 临时转发访问本机访客站。实测白天与夜晚、小舟快捷提示、软键盘和草稿、连续作答 movement 与 wave、2 / 15 统计、周报切换、账号入口、词典和例句切换及展开，修正“暂不安装”的夜间对比度。恢复测试连接后能从 adult 继续，前两题仍在。未登录个人账号，未授权语音或定位。手机 Chrome 未提供可用的本地英语语音，未验收真实出声。未做整段真人学习、手机 PWA 安装、Android WebView 或多设备同步的完整验收。

### 保留的失败与下一步

对未修改的 `411bda2` 导出副本和本轮前端分别运行旧脚本，以下 10 组两边都未通过，没有计入上面的 22 组。9 组的首个错误或等待目标一致，不能据此断定后面的全部路径都一致。未为测试修改词库、进度校验或服务端。

| 旧脚本 | 实际停点 |
| --- | --- |
| `study-reports`、`weekly-books`、`report-overlap` | 旧进度缺失日期的词数与脚本期待不一致 |
| `due-breakdown`、`book-mastery` | 旧到期日期条目、旧“日常核心”词书无法匹配 |
| `word-collection`、`mistake-filter` | 生词本入口定位失败，旧题目未找到对应的 answerIndex |
| `collection-filter`、`export-check` | 构造测试资料时接口返回 HTTP 400，尚未进入目标页面的断言 |
| `study-framework` | 本分支停在旧文案“今日目标”，基线停在 `.search-result`。脚本还依赖 allocate 等旧词条及路由 |

排查建议先迁移示例词库、词条 ID 和旧页面定位，再保留原有的历史记录、跨词书重叠与导出断言逐项复测。新建的日夜流程检查可以验证当前词书下的主要交互，不能替代全部旧测试。日志位于本机忽略目录 `data/day-night-2/` 的 `legacy1-*`、`legacy2-*` 和 `control-*`。临时服务、USB 转发、一次性项目副本及临时数据库已清理。手机端未清除浏览器数据，若原始测试标签页仍在，127.0.0.1 的临时地址已经失效。

下一步在学习窗口提交后，按最新验收点核对代码差异。优先复验发音与语境的衔接、低端机长时学习和离线升级。保留当前计划、答题与数据库逻辑，最终集成与内测发布由学习窗口决定。

## 第三轮开始 · 2026-12-21

用户确认继续推进小舟生命感、长时手机体验和正式集成准备。本轮先在独立分支补充 zhou-look 低幅度视线回看。只应用于大尺寸、非背词连续操作的待机状态，减少动态效果、静心模式、小尺寸和背词状态均关闭。m20-motion-browser.mjs 增加了对应的有动效与减少动态效果断言。角色节奏说明见设计 07 的 角色微交互说明.md。

本轮回归已通过 m20-motion-browser 的正常与减少动态效果模式、m201-companion-browser 的正常与减少动态效果模式，以及 day-night-pages-browser 的计划横屏、跨傍晚 15 词加一次重测、统计、报告、单词详情、收藏、错题、账号和导出流程。Next 构建、TypeScript、ESLint 和 497 项单测继续通过。真机长时验收已准备重新开始，手机当前一次进入锁屏，等待设备重新解锁后再进行，不把加速浏览器测试当作真人长时验收。

集成准备会在本轮保存后生成相对于 411bda2 的二进制补丁和文件清单。集成窗口不要直接复制 data/、build/、对照册截图或临时数据库。优先检查 app/day-night.css、app/globals.css、app/theme-dark.css、components/ 和 tests/ 的冲突，再合入 lib/day-night.ts 与 public/day-night/。本轮不修改集成工作树，不推送，不发布。

## 第三轮交付 · 2026-12-22（洛杉矶）

### 基线同步与本轮改动

- 已将学习窗口第十一轮干净验收提交 `5505829`（八册前 1,100 词、小舟前 165 词和词形联动）同步到独立前端分支 `codex/cizhou-day-night-ui`，未修改 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study` 工作树。
- **小舟微交互与鼠标跟随解耦**（`components/study-companion.tsx`、`components/study-companion.module.css`）：将眼睛拆入独立 `<g className={styles.eyes}>` 承载 `zhou-look` 视线微动效（仅大尺寸 `home`/`lg` 且非学习页待机启用），与 `.features` 上的桌面鼠标跟随解耦，避免两者互相覆盖；减少动态效果、静心模式、小尺寸及背词栏继续关闭循环动效。
- **背词页延后安装横幅**（`components/pwa-register.tsx`）：在组件内部使用 `<Suspense>` 包裹并监听 `usePathname()`，处于 `/study` 或 `/study/*`、或存在存储/同步警告时延后展示「将词舟添加到设备」安装横幅，避免与错题反馈或断线提示叠加挤压题面；离线、恢复联网、版本更新与存储告警仍正常显示，离开背词页后安装提示恢复。保持 `app/layout.tsx` 原样以通过 `tests/browser-compat.test.ts`。
- **窄屏快捷提问与 270px 手机横屏适配**（`components/floating-companion.module.css`、`components/study-room.module.css`）：调整小舟弹窗 5 枚快捷提问的弹性分配，使 320px / 360px / 390px 屏幕下无需横向滚动即可点全 5 个按钮（每项 ≥ 44×44px）；紧凑弹窗改用 `height: var(--chat-height)` 释放手机横屏约 270px 可视高度下的消息区空间；640–820px 宽且高度 ≤ 310px 时将返回、进度与控制条合并至首行，保证四选项与快捷评定留在底栏上方。
- **浏览器回归补充**：`tests/m20-motion-browser.mjs` 增测 `zhou-look` 与鼠标跟随共存、背词栏/导航图标静止；`tests/m201-companion-browser.mjs` 增测 320/360/390px 五枚快捷提问无横滚与 740×270 横屏首行可见；`tests/day-night-pages-browser.mjs` 增测 740×270 横屏快捷评定位于底栏上方；`tests/install-banner-browser.mjs` 增测 `/study` 延后安装提示、离线/联网提示不延后以及返回 `/app` 后恢复。

### 本地与真机验证

- **静态与构建**：`node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint app components lib scripts tests cloud`、`git diff --check`、`npm run build`（55 页）和 `npm run build:pages -- --preview`（45 页）全部通过。
- **单元测试**：`npm test` 504/505 通过，其中 `tests/browser-compat.test.ts` 8/8 通过。唯一失败项为 `tests/retention-target.test.ts` 第 323 行（脚本硬编码 `now = new Date("2026-12-17T08:00:00Z")` 而 `past` 取 `Date.now() - 5d`，在 2026-12-22 运行时 `past > now`）。已在未修改的集成基线 `5505829` 上单独复现同一失败，按分工前端分支不改该学习算法测试，交由集成窗口处理。
- **Chrome 回归与后端/云端检查**：22/22 组通过（含 `day-night`、`day-night-pages`、`m20-motion`、`m201-companion`、`m201-character`、`m201-dock`、`m201-flow`、`m201-spelling`、`m20-learning`、`m21-study`、`m21-pronunciation`、`study-shortcuts-mobile`、`study-visual`、`study-expressions`、`study-input`、`study-cues`、`study-planner`、`m18-memory-health`、`m14-confusable`、`m13-guides`、`word-audio` 以及一次性副本中的 `install-banner`）。`npm run test:api`、`npm run test:ai`、`npm run test:pages`（Pages Worker + 本地 PostgreSQL）全部通过。
- **Android 10 真机复验（ZTE 8012N Chrome，独立访客站）**：
  - 验证 `/app` 日夜首页均清晰可读，真实 Chrome `beforeinstallprompt` 在 `/app` 展示，进入 `/study` 后自动延后消失，返回 `/stats` 与 `/app` 后立即恢复。
  - 验证 `/study` 中小舟五枚快捷提问（给我一点提示、词根、搭配、例句、辨析）在 360dp 真机单行完整展示无裁切；点击提示返回语境引导且不泄题。
  - 连续完成 `movement`（故意答错，错题反馈与下一题无横幅挤压）→ `wave`（答对）→ `adult`（答对）→ `movement`（第 4 题本轮重测通过，显示「重测已完成 · 不改变原复习时间」）；转到 `/stats` 与夜间 `/app` 均准确显示 `3 / 15`（正确率 67%、「继续学习」），未因重测重复计数。
  - 临时测试服务、USB 反向转发和 `/tmp/lexi-android-dn3` 均已清理，未登录个人账号，未改手机系统设置，未安装应用。截图保留在 Git 忽略目录 `data/day-night-3/android-v2/`。
- **仍待后续验收项**：真人连续学习 20–30 分钟的视觉与操作疲劳度、本机英语语音实际出声（该测试机无可用本机英语语音）、以及旧 10 组历史浏览器脚本迁移。

### 给内容与集成窗口的备注

1. 查词与背词中 `angle` 例句 2/4（`The angle would be too narrow.`，Tatoeba `#43006`）译文目前为繁体 `這個角度會過於狹窄。`，前端分支保持原样，请内容窗口按需校订为简体。
2. `tests/retention-target.test.ts` 第 178 行固定基准日期 `2026-12-17T08:00:00Z` 与第 296 行 `Date.now() - 5 * 86_400_000` 在 2026-12-22 之后会产生时间倒挂，建议学习窗口在集成侧统一基于 `now` 构造 `past`。
3. 相对于 `5505829` 的最新二进制代码补丁（不含 `HANDOFF.md` 与 `docs/parallel/day-night-ui.md`）与文件清单已存放于设计 07 目录，并在当前干净的集成工作树上只读通过 `git apply --check`。
