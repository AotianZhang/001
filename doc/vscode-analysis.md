# VSCode 扩展机制与复用分析

## 原生 Outline 观察

开发前在独立 VSCode 窗口打开 TypeScript 示例，展开原生 Outline：界面作为 Explorer 的子视图，能显示无符号状态、折叠与更多操作。本机两个普通观察窗口处于 Restricted Mode，内置 TypeScript 提供者未产生符号；没有把该现象当作已观察到完整层级的证据。

实现后，在真实 VSCode 1.143.1 Extension Host 通过 vscode.executeDocumentSymbolProvider 获取 SVG 的层级，验证 root → g#flow → rect#start 和 g#content → circle/text；符号范围定位第 3 行。编辑 ID 后重取为 rect#updated，不完整 XML 下原生命令可能归一为空/undefined，而提供者本身返回 []；修复后恢复。

## 宿主与插件职责

VSCode 拥有文件树、Outline、TextDocument、行列坐标、UI 点击与取消调度。插件 activate 创建两个提供者，向 window.registerFileDecorationProvider 和 languages.registerDocumentSymbolProvider 注册，并把 Disposable 保存到 context.subscriptions；停用时宿主释放注册及监听器。

Explorer 遇到 URI 时请求装饰：后缀筛选 → workspace.fs.stat → 排除目录 → FileDecoration。SVG 文档需要大纲时：getText → Saxes 元素事件 → SvgSymbol 树 → DocumentSymbol 树 → 宿主渲染及使用 selectionRange 定位。没有自己绘制伪 Outline，也不修改文件名。

## Decorator 与 Adapter

| 机制 | 对应关系 | 差异 |
|---|---|---|
| FileDecorationProvider | 无需改文件即可附加标记，多个装饰由宿主组合 | 不是 Shape 或文件对象包装器，不要求继承同一 Component 或转发原对象所有方法；最终显示由 VSCode 决定 |
| DocumentSymbolProvider | 适配器把 XML 节点和源码偏移转换为 VSCode DocumentSymbol/Range | 输入端为语法树，目标接口是宿主扩展点；没有改变 XML 模型 |
| CLI TreeDecorator | 插件根据领域对象产生行尾标签，渲染器按注册顺序组合 | 与经典 GoF Decorator 相似但不是包装器对象链；需要明确其契约而不能只凭名字认定设计模式 |

文件装饰 API 可以理解为界面元数据提供者；目录列表的 NodeDirectoryAdapter 才是作业中明确的 Target/Adapter/Adaptee 结构。

## Phase 1 复用

- 不直接复用 Phase 1 SvgCodec：它会将六种 SVG 图形转换为可编辑领域对象、分配 ID、丢弃不支持类型，没有源码位置，不能用于 Outline 的任意 XML 元素与无 id 展示。
- 不直接复用 Shape/DocumentModel：它们封装几何/历史/ID 唯一性，不应为编辑器 UI 添加入源文本行列字段；缺失几何参数的合法 SVG 也不应导致大纲缺失。
- 可复用层级遍历思想及错误隔离策略，但不重复引入 CLI 的命令、文件读写、undo 依赖。
- Phase 2 已使用 saxes，扩展复用同一成熟解析库；扩展自己的 outline.ts 只保存偏移和孩子列表，extension.ts 负责 VSCode 适配。build 时 bundle saxes，不依赖用户全局安装包。

## 验证范围

纯解析测试：嵌套分组、无 ID、标签定位、编辑后的 ID、注释、CDATA、中文/emoji、不完整 XML。

真实宿主测试：激活和注册、badge、普通文件与目录排除、取消、DocumentSymbolProvider 命令、选择范围、WorkspaceEdit 后重取、异常输入与恢复、文件名和原内容不变。报告见 evidence/vscode-extension-tests.json。

原生界面通道恢复后，真实截图已保存为 [Explorer 标记](images/vscode-svg-badge.jpg) 与 [Outline 点击定位](images/vscode-svg-outline.jpg)。后者来自实际点击 rect#start，显示第 3 行源码与 Ln 3, Col 6；完整层级与无 id 的 text 同屏可见。回执 `evidence/vscode-ui-acceptance.json` 保存原始 JPEG 哈希。

UI 验收还发现宿主的编辑器关联会影响导航：初次点击转入内置图像预览，不能算源码定位通过。示例工作区将 `*.svg` 关联到 `default` 文本编辑器后，重新点击成功。这是宿主编辑器选择策略与插件符号范围职责的边界，配置随示例交付，不修改用户全局设置。
