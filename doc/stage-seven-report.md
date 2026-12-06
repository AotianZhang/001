# 阶段七：交付、指标与最终提交

日期：2026-12-06。

## 交付清单

- 阶段五已经由 6cfdec9 与 d73364d 提交并推送。
- 剩余源码及扩展安装包由 eb9a1ae 提交；附真实 VSCode 宿主测试、dsh 工具测试、构建及打包脚本。
- docs/metrics 由 scripts/generate-metrics.ts 从 final 与 eb9a1ae 的 Git 对象生成，包含文件职责、分组行数、圈复杂度口径与增量。最终标签若只添加证据/文档，源码指纹不变。
- doc/evidence/final-validation.json 记录实际运行时间、Node 版本、每条验证命令退出码、源码指纹与安装包哈希。
- 架构对比为 doc/architecture/phase1.puml 与 phase2.puml，6 条 ADR、最终报告及 VSCode 机制分析均已交付。
- VSIX 与 DSH tgz 位于 artifacts，随仓库提交。没有要求发布到第三方市场，因此只交付可安装包及源码。

## 运行结果

npm run verify 已实际运行：15 组测试通过；CLI/扩展的类型检查通过；dsh 构建通过；VSCode 1.143.1 Extension Host 测试通过；36 条 Phase 1 final 输出一致；代码/配置装配的三个固定会话字节一致；演示分支与标签接入历史的差异检查通过。

源码指标只计算 src 下 CLI 生产 TypeScript；VSCode 与 DSH 单列；不含 node_modules、构建产物、测试或临时文件。脚本按固定 AST 规则重复计算。TypeScript 7 不再提供原 Compiler API，故独立固定 typescript-ast@npm:typescript@5.9.3 用于指标解析。

## 剩余验收证据

代码和可执行交付已完成，但不把“可运行”冒称为完整作业验收：

1. 两张真实 VSCode 截图尚缺。原生 UI 通道在 Esc 中断后持续拒绝，即使用户重新允许、重置运行时也仍返回停止状态；没有用伪造图替代。
2. 原始 phase_cli_1.md 的官方会话未获得，已有补充会话和 36 条回归明确标注其范围。
3. DSH 使用真实 SDK 与注册器替身验证；没有完整 DSH Web 会话或插件市场发布记录。

最终 p2 标签是本轮源码与已有证据的交付快照。上述缺项在 final-report.md、VSCode 分析、测试回执中一致披露。

## 复现

```sh
npm ci
npm run verify
npm run metrics -- --target p2 --verify
npm run package:vscode
npm run package:dsh
```

各命令不会推送 Git，也不会更改用户账号设置。VSCode 集成测试使用临时文件夹和独立用户配置；自动清理临时目录。
