# 阶段六：VSCode SVG 扩展

日期：2026-12-06。

## 已完成

- vscode-extension/src/extension.ts：FileDecorationProvider 只对真实 SVG 文件返回 []；DocumentSymbolProvider 提供原生 Outline 层级和 source range。
- vscode-extension/src/outline.ts：基于 saxes 的任意 XML 元素树与 UTF-16 偏移；支持无 ID 元素；XML 编辑不完整时返回空数组并恢复。
- 示例包含嵌套分组、矩形、圆和无 ID 文本；另有普通 notes.txt 和名为 folder.svg 的目录，用于排除验证。
- 纯解析测试与真实 VSCode 1.143.1 Extension Host 测试均通过。宿主测试覆盖文档编辑后的符号更新、非法 XML、取消、范围定位和文件内容保持。
- VSIX 已通过官方 vsce 打包，包含 bundle 与示例；源码与构建脚本随仓库提交。
- doc/vscode-analysis.md 说明宿主/插件分工、Decorator/Adapter 对应与差异、Phase 1 复用限制。

## 测试命令

- npm run test:outline
- npm run build:vscode
- npm run test:vscode
- npm run typecheck:vscode
- npm run package:vscode

真实宿主测试采用隔离的临时配置和工作区，不在用户实际文件中执行编辑；测试报告在 doc/evidence/vscode-extension-tests.json。

## 实际问题与修正

初次测试把原生命令返回的 undefined 断言为 []；VSCode 在提供者返回空数组时可归一为空结果。修正宿主断言，并另外直接验证提供者返回 []，没有把异常当作成功。

TypeScript 7 安装包不再导出旧 Compiler API，因此指标使用单独的 typescript-ast 别名固定 TypeScript 5.9.3；扩展本身仍由 esbuild 构建，tsc 做严格检查。

## 界面证据状态

原生界面通道恢复后，已保存两张真实 JPEG：`doc/images/vscode-svg-badge.jpg` 和 `doc/images/vscode-svg-outline.jpg`。Explorer 中 example.svg 有 []，notes.txt 和目录 folder.svg 无标记；原生 Outline 展示完整嵌套层级及无 id 的 text；实际点击 rect#start 后源码高亮第 3 行，状态栏为 Ln 3, Col 6。

界面验收发现本机 VSCode 符号导航会转入 SVG 图像预览，因此示例工作区新增 `workbench.editorAssociations: { "*.svg": "default" }` 固定文本编辑器。重新点击后定位通过，截图来自修正后的实际结果；VSIX 包含该示例配置。安装到自己的工作区时可通过 Reopen Editor With 设置文本编辑器。

操作与截图 SHA-256 记录在 `doc/evidence/vscode-ui-acceptance.json`。`npm run verify` 检查原始 JPEG 文件头和哈希；测试报告与真实截图各自保留，不相互替代。阶段六验收项已齐备。
