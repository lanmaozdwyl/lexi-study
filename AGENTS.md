# 项目交接约定

- 开始工作时先读 `HANDOFF.md` 和 `README.md`，再查看实际工作区。交接信息可能过时，运行地址、Git 状态和测试结果应按需核实。
- 每完成一个可独立验收的小阶段、变更目标、遇到阻塞或结束当前工作前，更新 `HANDOFF.md` 的当前进度、实际验证结果和下一步，不要等到对话轮数告警才记录。
- 将长任务拆成能独立验收的小阶段。未完成工作必须写明卡在哪一步及接下来要做什么，避免新对话重复调查。
- 同时保留已有修改和生成文件；不凭交接文件的旧版本信息回退工作区。代码保存与数据库备份分别记录，不声称未执行的测试或备份已完成。
- 用户问网站地址时，先确认服务状态；区别本机、局域网和公网地址。手机不能通过电脑的 `localhost` 访问网站，局域网 IP 也可能变化。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
