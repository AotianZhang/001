# 最后两阶段验收清单

日期：2026-12-06。

| 阶段 | 交付与验收入口 | 状态 |
|---|---|---|
| 六：VSCode 插件实践 | 扩展源码、VSIX、机制分析、示例 SVG、两张原生 UI 截图；`npm run test:vscode` | 已完成 |
| 七：交付与收尾 | 架构图、6 条 ADR、Git 历史指标、安装包、验证回执、master 与 p2 | 已交付；官方 45 条命令回放完成，修正 5 处 box 反馈，保留并披露 12 处基线兼容差异 |
| DSH 插件 | 源码、tgz、真实 Cordis/ToolsService 运行时及独立测试 | 已完成当前插件运行时验收；Web/模型对话未执行 |

## 现场演示顺序

1. 按 `vscode-extension/README.md` 启动示例工作区，显示 example.svg 的 []，对照 notes.txt 与 folder.svg 目录。
2. 展开原生 Outline，展示 svg、g#flow、g#content、rect#start、circle#point 及无 id 的 text，点击 rect#start 对照第 3 行。
3. 运行 `npm run test:vscode`，查看编辑更新、不完整 XML、修复恢复等真实宿主测试回执。
4. 运行 `npm run test:dsh:runtime`，查看交付 tgz 在真实注册器中的生命周期验证。
5. 运行 `npm run test:official` 核对官方 45 条命令，再运行 `npm run verify` 和 `npm run metrics -- --target p2 --verify`，结合 final-report.md 查看验收范围与呈现差异。

## 未核销条目

Phase 1 原文现已存档，材料缺失项解除；三组会话 45 条命令已验证。仍有 17 个结果与题目反馈/排版不逐字相同，原因、预期与实际值在 [官方会话说明](official-sessions.md) 和 JSON 回执中逐项列出。领域状态、强制错误信息、A/B 一致性和基线兼容均通过。完整 DSH Web/模型会话未执行；市场发布属于作业建议项。

## 执行记录

- 使用技能：computer-use/SKILL.md，以及 guidance.md、api.md、confirmations.md；原生输入通过 cua_repl，未重复使用中断前的窗口坐标。
- 实际 UI：展开 Outline、调整可见区域、点击 rect#start，观察 Ln 3, Col 6 后保存原始 JPEG。初次图像预览结果不作为通过证据。
- 新增运行时命令：`npm run test:dsh:runtime`，真实 Cordis/ToolsService 加载交付包并通过 8 项检查。最终运行结果和安装包哈希以同目录 JSON 回执为准。
- 原始 Git 快照备份在工作区外的 `.tools/backups/final-ui-acceptance/baseline.zip`；示例配置单独留有副本。
- 收到官方 Phase 1 原文后，先复制原文并备份当前 Git 快照到 `.tools/backups/official-phase1-acceptance/`，再提取三组原始会话。修正 box 默认颜色前的状态断言实际失败，修正后回放与 box 独立/集成测试通过。
