# 阶段七：交付、指标与最终提交

日期：2026-12-06。

## 交付清单

- 阶段五已经由 6cfdec9 与 d73364d 提交并推送。
- 剩余源码及扩展安装包由 eb9a1ae 提交；附真实 VSCode 宿主测试、dsh 工具测试、构建及打包脚本。
- docs/metrics 由 scripts/generate-metrics.ts 从 final 与最终生产源码的 Git 对象生成，包含文件职责、分组行数、圈复杂度口径与增量。取得原文并修正 box 初始颜色后重新生成；只添加证据/文档的后续提交不改变生产源码指纹。
- doc/evidence/final-validation.json 记录实际运行时间、Node 版本、每条验证命令退出码、源码指纹与安装包哈希。
- 架构对比为 doc/architecture/phase1.puml 与 phase2.puml，6 条 ADR、最终报告及 VSCode 机制分析均已交付。
- VSIX 与 DSH tgz 位于 artifacts，随仓库提交。没有要求发布到第三方市场，因此只交付可安装包及源码。

## 运行结果

npm run verify 已实际运行：15 组测试通过；CLI/扩展的类型检查通过；dsh 构建通过；VSCode 1.143.1 Extension Host 测试通过；36 条 Phase 1 final 输出一致；代码/配置装配的三个固定会话字节一致；演示分支与标签接入历史的差异检查通过。

源码指标只计算 src 下 CLI 生产 TypeScript；VSCode 与 DSH 单列；不含 node_modules、构建产物、测试或临时文件。脚本按固定 AST 规则重复计算。TypeScript 7 不再提供原 Compiler API，故独立固定 typescript-ast@npm:typescript@5.9.3 用于指标解析。

## 剩余验收证据

两张真实 VSCode 截图已保存到 `doc/images/`，包含实际点击 Outline 定位第 3 行；界面回执保存原始 JPEG 哈希。演示工作区显式指定 SVG 文本编辑器，解决界面验收发现的图像预览关联问题。

DSH 交付 tgz 已在真实 Cordis Context、ToolsService、SystemPrompt 下通过加载、依赖等待、schema 注册、执行与渲染、只读检查、卸载自动撤销注册及重载。`npm run test:dsh:runtime` 与 `doc/evidence/dsh-runtime-tests.json` 可复现并核对安装包哈希。完整 Web/模型会话与市场发布未执行；后者在作业中属于建议项。

原文已由用户提供并存档，新增 §6 基础、§6.1 版本 A 和版本 B 的全部 45 条命令回放；状态检查和 A/B 的 stdout/SVG 字节比较通过。基础及版本 A 的 execute 结果和保存 SVG 也与 final 一致。初次发现的 17 处差异中，box 插件反馈的 5 处已修正；其余 12 处涉及已冻结的 Phase 1 `undo`/`redo`、move 回显以及树渲染格式，变更会破坏基线兼容，故保留并逐项披露。

最后验收证据、安装包与官方会话颜色修正通过普通提交交付，`p2` 指向包含这些材料的最终快照；只有 box 插件的生产源码发生一处颜色字面量变更，内核/加载器/渲染器与冻结的 final 基线均未修改。

## 复现

```sh
npm ci
npm run verify
npm run metrics -- --target p2 --verify
npm run package:vscode
npm run package:dsh
```

各命令不会推送 Git，也不会更改用户账号设置。VSCode 集成测试使用临时文件夹和独立用户配置；自动清理临时目录。
