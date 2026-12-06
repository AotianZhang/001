# Phase 2 迭代与交付报告

日期：2026-12-06。

## 开发结果

CLI 已完成四扩展点、独立 stats/dir/box 插件、两个树标签、属性快照事务、配置加载与清单校验。默认装配保留 Phase 1 六种图形与命令；新增图形类型名称为开放字符串，ShapeFactory 依赖公开注册查询接口而非具体 ExtensionHost。

VSCode 扩展实现文件 [] 装饰与原生 DocumentSymbol 大纲，构建为可安装 VSIX。dsh 提供真实 Cordis 工具插件及安装包，查询 Git 与既有证据哈希，避免智能体把历史结果冒充当前结果。

## 架构对比

- Phase 1：命令入口和图形工厂枚举具体名字，SVG 读取器枚举标签，新增能力需要修改分派点。
- Phase 2：组合根装配插件，内核查询接口注册表；图形读回优先唯一专用匹配，属性分发优先唯一专用处理器，树标签按注册顺序拼接；加载器只依据字符串模块与 package 清单。
- 命令执行仍复用既有快照历史，复杂属性设置一次完成或整体回滚；全量快照适合课程规模，未为大文档优化。
- 代码与配置经同一激活事务。配置失败不退出，临时注册在激活完成、清单匹配后才提交。

PlantUML 源文件为 architecture/phase1.puml 和 phase2.puml。CLI 指标位于 docs/metrics，通过 scripts/generate-metrics.ts 读取 final 与目标 Git 源码生成；VSCode/dsh 不进入 CLI 增量。

## 验收清单

| 项目 | 结果与证据 |
|---|---|
| 四扩展点与类/实例实现 | src/extensions/Contracts.ts；README 扩展点清单 |
| 内置默认兼容 | 36 条结果与 final 逐字节相同 |
| stats 深度遍历与容器统计 | 独立测试及固定会话 |
| dir 适配器、替身与真实文件系统 | dir.test.ts、command-plugins.test.ts |
| box 创建、读回、降级、不变量 | box.test.ts、box-integration.test.ts |
| 属性 undo/redo、错误回滚、冲突规则 | AttributeDispatcher、ADR 001、事务测试 |
| modified-star 与类型标签 | 独立状态机、ADR 004、tree-labels-integration |
| 配置错误、四类加载错误、重复与回滚 | plugin-activation/plugin-loader 测试 |
| 代码/配置字节一致 | assembly-parity.json 三组真实 CLI 会话 |
| 新插件接入 Git 边界 | 两个演示分支及 assembly-branches.json；box/标签真实提交差异 |
| VSCode file badge 和 Outline | 实现、纯解析测试、真实 Extension Host JSON 报告 |
| VSCode 两张真实运行截图 | images/vscode-svg-badge.jpg 与 vscode-svg-outline.jpg；真实点击后定位第 3 行，回执 vscode-ui-acceptance.json |
| Phase 1 原始 §6/§6.1 全文会话 | 原文已存档；19+14+12 条命令全部回放，状态通过，双装配 stdout/SVG 逐字节相同。box 反馈 5 处已修正；另 12 处差异见 official-sessions.json/md |
| dsh 插件 | SDK 独立测试，以及交付 tgz 在真实 Cordis/ToolsService/SystemPrompt 的加载、执行、卸载与重载；dsh-runtime-tests.json。完整 Web/模型对话及市场发布未执行 |
| 远程仓库与 p2 | 本轮推送最终提交并打 p2；最终回执记录实际 SHA |

## 设计决策

ADR 001—006 覆盖属性契约、完整子树读回、box 不变量、dirty/祖先/顺序、原子插件激活、模块解析。VSCode 模式分析单独见 vscode-analysis.md。

## AI 协作检查

每阶段报告记录真实遇到的问题与修正：空容器误计叶子、插件上下文不足、Windows 通配符、读回子树提前构造、ID 半注册、引号内 in、类型后缀混入模型、错误激活遗留注册、Node 包 import 条件、缺失依赖误报顶层缺包、VSCode 空结果归一化。所有测试结果来自实际执行；未以文字推测替代运行。

## 使用

标准机器安装 Node.js 24 与 VSCode，仓库根执行 npm ci、npm test。CLI：npm run cli 或 npm run cli -- --config plugins.config.json。扩展：npm run build:vscode 后按 vscode-extension/README.md 启动；亦可直接安装 artifacts 中 VSIX。dsh：见 dsh-plugin/README.md。

npm run metrics -- --target p2 --verify 可检查交付指标对应 p2 的源文件指纹。指标记录目标源码提交，随后添加文档/证据的提交不会改变源码指纹。

## 最后两阶段的完成与验收

阶段六（VSCode 实践）的源码、VSIX、机制与复用分析、异常输入测试及两张真实界面截图已经齐备。图像预览关联曾影响点击定位，现由示例工作区显式配置 SVG 使用文本编辑器解决；该配置随示例打包。截图不是模型生成图，原始 JPEG 的哈希保存在界面回执中。

阶段七（交付收尾）的架构图、6 条 ADR、Git 指标、安装包、验收脚本与回执已齐备；`npm run verify` 包含真实扩展宿主、真实 DSH 插件注册生命周期及截图完整性检查。DSH 不需要 API Key 即可完成当前插件的运行时验收，未冒称完成 Web 或模型端到端会话。

用户现已提供 `phase_cli_1 (3).md`，副本与来源说明存于 `doc/reference/`。§6 基础会话、§6.1 版本 A 和版本 B 共 45 条命令已通过领域状态检查；两种装配的真实 stdout 和保存 SVG 均逐字节一致。原文暴露的 box 默认填充颜色问题已仅在插件中修正为 #4a90d9。指标已按修正后的 Git 源码重新生成。

官方回放发现的 box 插件创建、移动、属性反馈不够具体，现通过扩展反馈契约在 box 插件中修正，不影响非 box 类型的默认 CLI 输出。与题目示例逐字输出仍有 12 处差异：7 处基础会话、2 处版本 A、3 处版本 B，主要是兼容的 `undo`/`redo`、叶子 move 回显以及树形空格和显式 stroke 字段。改变这些会破坏 Phase 1 输出兼容性；逐项差异和验证范围记录在官方会话验收回执中。

## 限制

这不是完整 SVG 规范编辑器。CLI 读取有限图形类型；Outline 只做 XML 结构而非 SVG 语义验证。加载器只支持同步激活和启动装配，注册回滚不撤销插件自行发起的外部副作用。性能指标是源码结构统计，不是运行速度或质量评分。
