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

已真实启动扩展演示窗口，UI 可访问性信息确认 example.svg 存在 SVG file 装饰元数据、普通文件和目录没有。随后 computer-use 的原生通道持续返回用户 Esc 停止状态，即使用户重新允许、重置运行时仍然相同。没有伪造截图。

两张文件标记/Outline 点击定位截图尚未保存；当前已交付的宿主测试报告不替代截图。这是剩余的人工界面验收项。可按 vscode-extension/README.md 启动，展开 Outline，点击 rect#start，保存 Explorer 和第 3 行定位截图至 doc/images/。
