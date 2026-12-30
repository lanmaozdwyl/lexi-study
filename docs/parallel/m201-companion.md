# M20.1-C 伴学弹窗与本地词典速答

**后续验收** 从 `be43f38` 继续细化了停靠位置、目光和摇摆、问答位置、草稿隔离和拼写遮词。新增的 `tests/companion-layout.test.ts`、`tests/m201-dock-browser.mjs` 和词义回归见 [小舟交互细化](integration.md#boat-followup)。下文保留首轮实现记录。

2026-12-19，集成工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`，基线 `3852120`。与本次会话其他任务按文件分工，主任务负责集成验证及 Git 保存。

## 单个角色「小舟」

按用户追加要求，参照用户提供的词灵录屏中独立漂浮、简洁表情和小幅动作的设计方式，为词舟重新绘制纸船帽、水滴形身体和鲸尾。角色的矢量轮廓和动作由 `components/study-companion.tsx` 和同名 CSS 模块绘制，未导入第三方角色图片或录屏帧。

- 删去四套旧形象及所有切换入口。小舟会轻浮、眨眼、摆尾，鼠标悬停时挥手，并根据学习反馈变化表情。减少动态效果时保留静态表情。问答打开后仅在对话框中显示形象。
- 电脑端默认按住拖动，轻点提问。可在问答标题栏锁定，拖动后可复位。原有手动保存的位置与锁定保留，旧版仅切换形象生成的默认锁定不影响首次拖动。沿用本机 `lexi-companion-v1`，不修改账号或学习进度。
- 1200 像素及以上的学习页初始停在题卡右侧，较窄的学习页使用 44 像素的工具栏入口，820 像素及以下的其他页面在底栏。避免遮住答案和输入框。

## 对话和词义

- `components/floating-companion.tsx` 与同名 CSS 模块让对话记录单独滚动，保留标题、关闭和输入栏。监听 `visualViewport` 可见高度和位移，并在切换方向或收到新回复时定位到回复开头。
- `lib/companion-ask.ts` 和 `lib/companion-dictionary.ts` 保留查询词的大小写，优先使用当前例句已核对的义项。查询其他单词时切换到对应的词条。变形 `tore` 采用 `tear` 撕裂义，`tears` 保留复数和动词可能。普通 `raid` 排除磁盘阵列例句，明确查 `RAID-1` 仍支持技术义。显式小写 `polish` 与 `Polish` 共用词库组的读音和释义区分。针对明确动词变形，遇到名动同形词时优先使用带有动词线索的例句。

## 验证和边界

- `node --experimental-default-type=module --experimental-strip-types --test tests/m201-companion.test.ts tests/dictionary-search.test.ts` 通过 12/12。伴学 8 项读取本地词典分片，另 4 项覆盖现有查词逻辑。伴学组件、两个逻辑模块和两个新增脚本的 ESLint 及浏览器脚本语法检查通过。
- 集成负责人首轮已在隔离 Next 与 Pages 上运行 `tests/m201-companion-browser.mjs`。脚本从 `/study/dict-bovine` 切到 740 × 320、320 × 340 并恢复竖屏，检查新回复首行实际可见、关闭与输入可点击、无形象选择器、普通及减少动效，再检查 `/study/dict-raid`。最终构建与回归结果见[集成记录](integration.md#m201)。
- `tests/m201-character-browser.mjs` 在宽屏实测拖动和单击分离、锁定、刷新、键盘打开、复位、边界限制、旧位置恢复、深浅色和窄屏切换。M19 和 M20 浏览器脚本改查单个入口、旧偏好兼容与弹窗焦点，继续覆盖页面切换和答题反馈。
- 词义来自已核对的语境、词形与大小写规则。未覆盖的多义词仍可能混义，过滤冲突后可能仅剩当前例句。模拟视口不覆盖真实系统软键盘行为，下一步可在真机上复验横屏提问、旋转和收起键盘。本组未启动服务，未操作用户数据、账号、密钥或真实模型。
