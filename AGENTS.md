# 项目交接约定

- 开始工作时先读 `HANDOFF.md` 和 `README.md`，再查看实际工作区。交接信息可能过时，运行地址、Git 状态和测试结果应按需核实。
- 每完成一个可独立验收的小阶段、变更目标、遇到阻塞或结束当前工作前，更新 `HANDOFF.md` 的当前进度、实际验证结果和下一步，不要等到对话轮数告警才记录。
- 将长任务拆成能独立验收的小阶段。未完成工作必须写明卡在哪一步及接下来要做什么，避免新对话重复调查。
- 同时保留已有修改和生成文件；不凭交接文件的旧版本信息回退工作区。代码保存与数据库备份分别记录，不声称未执行的测试或备份已完成。
- 用户问网站地址时，先确认服务状态；区别本机、局域网和公网地址。手机不能通过电脑的 `localhost` 访问网站，局域网 IP 也可能变化。

## 固定协作与阶段收尾

- 词舟后续有多项可独立验收的任务时，默认按独立窗口并行拆分，主动写好并在聊天中发出各窗口可直接复制的提示词、协调提示词及中断接手提示词。按依赖和可写范围安排窗口数量，共享接口指定唯一负责人。用户自行开窗时不重复启动任务，单一任务的执行窗口不再向下拆窗。先核实最新验收基线和已有现场，保留当前聊天协调。各窗口独立分支、worktree、报告、构建、端口、临时数据库及浏览器上下文。下一轮使用最近完整验收提交，提示词若在后续文档提交中需给出参考目录绝对路径。待全部明确收尾后再逐项审查 diff、复跑测试并决定是否合入。

- 用户说明目标后，将较大需求拆成能独立验证的小阶段，先完成当前阶段。用户确认界面和产品效果；执行检查、记录交接和本地版本保存由 Codex 负责。
- 当前项目采用阶段性本地保存：完成代码阶段后执行适合该改动的检查，更新 `HANDOFF.md`，核对 diff，只暂存本阶段相关文件并创建本地 Git 提交。收尾告知完成内容、验证结果、提交号和下一步；无需每次再次询问是否保存。用户明确要求不提交时遵从用户要求。
- 开始前检查已有修改和暂存区，不能把他人的未完工作混入本阶段提交。检查失败时记录失败原因和未完成项，不把该阶段称为已验收；需要保存未完成工作时明确标记其状态。
- 数据结构迁移、批量修改学习数据或恢复数据库前，先用 `npm run backup` 在线备份并确认完整性检查成功；失败则暂停数据变更。包含实际数据变化的阶段收尾再建立一个备份，纯界面或文档变更不必重复备份。数据库不存在时说明尚无数据可备份。
- 备份放在被 Git 忽略的 `data/backups/`，交接记录写明路径、时间和验证结果，不记录账号内容。此路径与代码都在本机，只能提供本地恢复保障；外部磁盘或远程保存需有明确目标，不能声称本地文件已异地备份。
- 新对话接手时先读交接文件、总体计划和 Git 状态，核对最近保存点；完成记录中的下一项已授权工作，不重复实现已完成内容。计划中的候选功能尚未得到实施授权时先说明可选下一步。
- 不让两个对话同时修改同一项目目录；发现另一对话正在写文件或操作暂存区时，先做独立只读核对，等其阶段收尾后再修改。并行开发需要独立工作目录并明确合并责任。
- 本地提交不等于远程推送或公网发布。没有用户的相应请求时只完成本地保存，不代为配置远程、上传数据库或发布网站。

## 对话轮数与中断恢复

- 多窗口开发和接替任务先读 `docs/PARALLEL.md`、`docs/RECOVERY.md`。每个任务从开工就建立自己 worktree 中的 `docs/parallel/<任务代号>.md`；集成任务使用 `docs/parallel/integration.md`。记录目标、路径、分支、基线、改动、实际检查、未完成项、运行状态与下一步，不能等最终交付才写。
- 用户已要求持续轮数检查。使用可用的 `compact-before-limit` skill，在开工、长任务每约 10 次模型响应、结束长任务前检查当前聊天；默认 80 次预警。数值只能称为本地估计，失败或不可用时标为未知；不把轮数检测说成后台自动压缩。
- 预警或主动换聊天前先保存文件、更新任务记录和 HANDOFF，并只提交本任务变更；允许清晰标注未完成/未验收的 WIP 保存点。没有真正可调用的压缩工具时，按 skill 提醒用户在客户端单独发送 `/compact` 并等待，不用普通总结冒充完成压缩。
- 接替窗口先核对附件和 `git worktree list --porcelain`，复用原任务 worktree，保留暂存、未暂存和未跟踪文件。确认旧聊天不再写入后才接管；不能只从 main 重新创建目录而遗漏原任务。没有任务记录时依据实际 diff 重建，不能静默丢弃现场。
- 任务 worktree 使用具名分支保存提交；未经集成确认，不删除/归档 worktree，不通过 reset、clean 或强制检出来丢弃工作。代码 Git 保存与被忽略的数据库/密钥分开处理。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
