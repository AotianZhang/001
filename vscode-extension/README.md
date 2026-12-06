# SVGFrame SVG Tools

在原生 Explorer 中为 SVG 文件添加 []，在原生 Outline 中显示 XML 嵌套结构并跳转源码。不改文件名或内容，不绘制 SVG 预览。

## 启动

在仓库根目录安装 Node.js 24、VSCode 后：

```powershell
npm ci
npm run build:vscode
code --new-window --extensionDevelopmentPath "$PWD\vscode-extension" "$PWD\vscode-extension\examples"
```

打开 example.svg，展开 Explorer 下方 Outline。点击 rect#start 应定位到第 3 行。folder.svg 是目录，notes.txt 是普通文件，二者不带 []。也可用命令面板执行 SVGFrame: Open SVG Example。

示例工作区的 `.vscode/settings.json` 将 `*.svg` 的编辑器关联设为 `default`（文本编辑器），避免较新 VSCode 在点击大纲时转入内置图像预览。该设置随安装包的示例一起提供；在自己的工作区也可使用“Reopen Editor With → Text Editor → Set as Default”。插件的大纲工作于 SVG 文本编辑器。

真实界面验收截图见 [文件标记](../doc/images/vscode-svg-badge.jpg) 和 [大纲点击定位](../doc/images/vscode-svg-outline.jpg)。后者来自实际点击 `rect#start`，源码高亮第 3 行，状态栏显示 `Ln 3, Col 6`；完整层级包含无 id 的 `text`。

若使用发布的 VSIX：

```powershell
code --install-extension artifacts/svgframe-svg-tools-0.1.0.vsix
```

Node 安装时不需要使用作者机器的 .tools 路径。已在 VSCode 1.143.1 验证；manifest 最低稳定 API 为 1.90。扩展只用稳定 API，不依赖工作区信任、网络、账号登录或 AI 服务。

## 行为

- file decoration：只装饰 stat 确认为普通文件的 .svg，目录和缺失文件不装饰；含大写后缀也可使用。
- document symbols：根、分组和所有 XML 元素都保留层级；有 id 显示 tag#id，无 id 显示 tag；selectionRange 为标签名，range 覆盖整个元素。
- 编辑后 VSCode 调用提供者重取符号；不完整 XML 返回空符号，修复后恢复；异常不会穿出提供者。
- 符号偏移是 JavaScript UTF-16 偏移，由 TextDocument.positionAt 转行列。单元测试覆盖注释、CDATA、中文、emoji 和嵌套。

## 测试与架构

仓库根运行 npm run test:vscode，会启动隔离配置的真实 Extension Host，在临时工作区执行注册、符号命令、编辑与恢复测试；不污染用户扩展配置。结果写入 doc/evidence/vscode-extension-tests.json。npm run test:outline 只测试纯解析器。

VSCode 负责 Explorer、Outline、取消令牌、文档变更调度和点击定位；插件只实现 FileDecorationProvider 与 DocumentSymbolProvider，并通过 register API 交给宿主。XML 解析对象组合成 DocumentSymbol，位置适配由 positionAt 完成。

VSCode 的文件装饰不是经典 GoF Decorator 的对象包装继承链：它按 URI 请求额外元数据，宿主组合显示；与经典装饰器相似之处是“不改原对象而附加呈现”。SvgDocumentSymbolProvider 更接近 Adapter：把 XML 结构/UTF-16 范围转换为 VSCode 符号接口。具体分析见仓库 doc/vscode-analysis.md。
