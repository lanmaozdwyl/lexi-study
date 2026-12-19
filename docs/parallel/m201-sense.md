# M20.1-A · 词书语境检查

基线 `3852120`，集成工作树 `/Users/lanmao/.codex/worktrees/integration-v0.18/lexi-study`，分支 `codex/integration-v0.18`。当前会话分文件进行语境义项修复和八册质量检查，集成负责人统一执行浏览器验收、更新交接和本地提交。保留原始公开词库、用户自建词、词条 ID 和答案位置，不连接数据库或线上服务。

## 已完成

- `content/context-senses.json` 记录 206 个词头的 241 条语境义项。按官方词条 ID、例句来源编号和区分大小写的短语共同匹配。伴学只有句子时仍校验短语和词边界。未匹配的句子沿用既有释义，大小写疑点不自动改写。
- `content/study-examples.json` 将 21 条容易混淆的首例换成同词条下另一条带原始编号的 Tatoeba 例句。保留译文和句源，原库若更换首例则停用该条替换。例如 `messenger` 的探测器名称改为送信人，`acme` 的公司名称改为顶点。
- 八册默认首轮各 15 个词均有与例句对应的标注。包括 `student movement` 的社会运动、`adult tickets` 的形容词、`as calm as` 的镇静义和 `ram raid` 的抢劫义。选择题排除和已有选项相同的义项，限制干扰项长度，五个重点例句另有同类备选。学习和独立练习保持原计分位置。
- `I speak a little Polish` 对应名词「波兰语」和音标 `/ˈpəʊlɪʃ/`。原书中七册收录，默认精简乱序后高考第 1,087 个、四级第 7 个。总词库搜索、句内查词和简繁中文反查区分 `Polish` 与小写 `polish` 的擦亮义和读音 `/ˈpɒlɪʃ/`。详情页并列展示不同读音和词义，切换已标注例句时同步切换释义。保留同一 `dict-polish` 学习 ID，直接进入练习仍使用官方首例。

## 复核结果

在仓库根目录执行以下命令。

```sh
node --experimental-default-type=module --experimental-strip-types scripts/audit-context-senses.mts
node --experimental-default-type=module --experimental-strip-types --test tests/{m201-sense,dictionary-search,official-catalog,learner-gloss,m201-companion}.test.ts
```

- 自动检查通过。8 册合计 38,846 个词位，去重 14,936 个词。对照词书和独立练习的词头、词性、音标、译义、句源、选项唯一性与答案位置。205 个词的首例在各册累计命中 809 个词位，另有 `bass` 仅在总词典。241 条批注和 21 条替换均可追溯到本地词典原句。
- 上述 24 项定向测试全部通过，含新增 6 项。相关文件 ESLint、项目 `tsc --noEmit --incremental false` 和差异格式检查通过。未启动服务、调用模型或操作用户数据，浏览器验收以[集成记录](integration.md#m201)为准。

## 仍待复核

自动检查不能替代全库人工审校。加 `--pending` 可列出 304 个未标注、句中出现不同大小写的候选词，含专名及引号内的句首，需逐条判断。去重后仍有 1,451 个词没有语料例句，沿用原有词典释义提示。优先复核同形异义、专名混入普通词及不完整例句。音标和传给朗读组件的文本已检查，各设备语音引擎实际读音尚待试听。
