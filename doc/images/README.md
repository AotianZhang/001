# VSCode 真实界面验收

2026-12-06，VSCode 1.143.1 Extension Development Host，通过原生 computer-use 通道操作并保存原始 JPEG，未绘制、拼接或修改截图。

## SVG 文件标记

`example.svg` 的 Explorer 行右侧显示 `[]`；`notes.txt` 与名为 `folder.svg` 的目录没有标记。实际文件名和 SVG 内容不变。

![SVG 文件标记](vscode-svg-badge.jpg)

## 原生大纲与源码定位

展开原生 Outline 后，层级为 `svg → g#flow → rect#start / g#content → circle#point / text`。真实点击 `rect#start`，右侧定位到第 3 行；底部状态栏显示 `Ln 3, Col 6`，无 id 元素显示为 `text`。

![Outline 点击定位第 3 行](vscode-svg-outline.jpg)

示例工作区明确配置 `workbench.editorAssociations` 的 `*.svg: default`，保持文本编辑器导航；不设置时，本机 VSCode 点击符号曾转入内置图像预览，因此先修正该演示配置再验收。

截图哈希、操作方式和检查项记录在 [界面回执](../evidence/vscode-ui-acceptance.json)。`npm run verify` 验证 JPEG 文件头与回执 SHA-256；这只能确认保存证据未变动，实际点击结果来自本次原生界面操作。
