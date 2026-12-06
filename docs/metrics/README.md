# 自动生成的源码指标

生成命令：npm run metrics -- --target HEAD。只读取 Git 对象，不读取未提交源码。

基线 final：aa325dd1d0d886a978c2de7317c2ef41adf6d04a；目标源码：fb8d7734c4c0102bfafed3a11d16b373f27e8241。最终 p2 的源码指纹可用 npm run metrics -- --target p2 --verify 校验。

| Category | final files | p2 files | final lines | p2 lines | final CC | p2 CC |
|---|---:|---:|---:|---:|---:|---:|
| kernel | 12 | 17 | 179 | 506 | 262 | 344 |
| assembly | 1 | 3 | 44 | 282 | 137 | 208 |
| plugins | 0 | 10 | 0 | 360 | 0 | 120 |
| vscode | 0 | 2 | 0 | 105 | 0 | 31 |
| dsh | 0 | 2 | 0 | 83 | 0 | 18 |

CLI 合计增量：文件 17，行数 925，圈复杂度总量 273。新增框架及错误处理会增加总量，不把复杂度增加解读为回归。

CC 口径：每个有函数体的函数基值为 1，加 if、循环、case、catch、三元表达式、&&、||、?? 分支；不计默认分支与可选链。采用同一 TypeScript AST 算法比较前后，非第三方工具的完整 McCabe 实现。行数为去掉文件末尾换行后的物理行，另列非空行。

VSCode 和 DSH 单列，不进入 CLI 增量。依赖、测试、生成物排除。

## 文件清单与职责

| 文件 | 分类 | 职责 | 行数 | CC |
|---|---|---|---:|---:|
| dsh-plugin/src/evidence.ts | dsh | Read-only repository evidence query | 61 | 14 |
| dsh-plugin/src/index.ts | dsh | Cordis tool registration | 22 | 4 |
| src/application.ts | assembly | Session state and built-in command handling | 75 | 123 |
| src/assembly/PluginLoader.ts | assembly | Configuration, module resolution, and diagnostics | 120 | 52 |
| src/cli.ts | assembly | CLI entry and composition root | 87 | 33 |
| src/commands/BasicCommands.ts | kernel | Undo/redo command history and snapshots | 7 | 22 |
| src/commands/Command.ts | kernel | Undo/redo command history and snapshots | 16 | 15 |
| src/domain/CircleShape.ts | kernel | Public shape abstraction | 11 | 20 |
| src/domain/Document.ts | kernel | Document root, ID index, and cloning | 30 | 23 |
| src/domain/EllipseShape.ts | kernel | Public shape abstraction | 11 | 23 |
| src/domain/GroupShape.ts | kernel | Public shape abstraction | 14 | 21 |
| src/domain/LineShape.ts | kernel | Public shape abstraction | 11 | 18 |
| src/domain/RectShape.ts | kernel | Public shape abstraction | 11 | 23 |
| src/domain/Shape.ts | kernel | Public shape abstraction | 33 | 25 |
| src/domain/ShapeFactory.ts | kernel | Shape provider dispatch | 24 | 11 |
| src/domain/TextShape.ts | kernel | Public shape abstraction | 14 | 21 |
| src/extensions/AttributeDispatcher.ts | kernel | Attribute handler selection and fallback | 16 | 9 |
| src/extensions/BuiltinShapePlugin.ts | plugins | Default capability assembly plugin | 59 | 29 |
| src/extensions/BuiltinSupportPlugin.ts | plugins | Default capability assembly plugin | 31 | 8 |
| src/extensions/Contracts.ts | kernel | Public extension contracts | 80 | 0 |
| src/extensions/ExtensionHost.ts | kernel | Extension registries and activation transaction | 85 | 50 |
| src/extensions/PluginManifest.ts | kernel | Manifest validation and normalization | 26 | 21 |
| src/io/SvgCodec.ts | kernel | SVG serialization and parsing | 92 | 32 |
| src/plugins/box/BoxPlugin.ts | plugins | Independent box extension implementation | 52 | 16 |
| src/plugins/box/BoxShape.ts | plugins | Independent box extension implementation | 43 | 17 |
| src/plugins/dir/DirPlugin.ts | plugins | Independent dir extension implementation | 44 | 18 |
| src/plugins/dir/DirectoryAccess.ts | plugins | Independent dir extension implementation | 8 | 0 |
| src/plugins/dir/NodeDirectoryAdapter.ts | plugins | Independent dir extension implementation | 11 | 4 |
| src/plugins/stats/StatsPlugin.ts | plugins | Independent stats extension implementation | 40 | 12 |
| src/plugins/tree-box-type/BoxTypeLabelPlugin.ts | plugins | Independent tree-box-type extension implementation | 21 | 4 |
| src/plugins/tree-star/ModifiedStarPlugin.ts | plugins | Independent tree-star extension implementation | 51 | 12 |
| src/rendering/TreeRenderer.ts | kernel | Generic tree output and decorator composition | 25 | 10 |
| vscode-extension/src/extension.ts | vscode | VSCode provider registration and adapters | 56 | 19 |
| vscode-extension/src/outline.ts | vscode | XML source offsets and symbol hierarchy | 49 | 12 |
