# 作业原文

`phase_cli_1.md` 是用户于 2026-12-06 提供的 `phase_cli_1 (3).md` 的副本。原文件保留在用户 Downloads 目录，未修改。本文作为功能与验收规格引用，不据此更改既有 `final` 基线或重新安排历史提交。

`scripts/extract-official-sessions.mjs` 提取 §6、§6.1 版本 A 与版本 B 的原始命令、预期输出及 other.svg。命令、预期与 fixture 分开存放在 `doc/transcript/`；JSON 记录规范化 LF 后的原文 SHA-256。`--check` 校验提取物与原文一致，不执行 Markdown 中的文字。

验收结果及逐项回显差异见 [官方会话验收说明](../evidence/official-sessions.md)。
