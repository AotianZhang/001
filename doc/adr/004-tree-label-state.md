# ADR 004：树标签的 dirty 语义、祖先传播与拼接顺序

日期：2026-12-03。状态：已实现。

## 决定

1. **dirty 按内容判断。** modified-star 保存最近成功 save 的节点快照；当前内容不同则追加星号。undo 回到保存点时清除星号，redo 后重新出现；把值手动改回保存值也清除。执行过命令本身不代表 dirty。
2. **新建节点立即标记。** init 建立干净的空文档检查点；此时没有磁盘文件，星号只表示相对检查点的变化，不表示文件是否存在。成功 read 建立干净检查点。成功 save 重置检查点；失败 read/save 保留旧检查点。
3. **祖先传播。** 快照含节点的完整 SVG 子树，因此子节点的属性或内容变化、创建、删除、子节点顺序变化都传播到其祖先，包括 SVG 根。根快照还包含画布宽高。节点更换父容器时，自身也标记；仅同级排序时标记父容器，未改内容的兄弟节点不标记。
4. **内容比较口径。** 比较公开 toSvg() 输出与父节点 ID；根再比较画布尺寸。比较序列化内容，不做 SVG 语义等价推断，属性输出顺序变化也视为内容变化。文件路径、命令日志和历史栈不参与比较。
5. **标签顺序为注册顺序。** 默认组合根先注册 box-type-label，再注册 modified-star，故同一行显示 (box) *。倒置注册顺序可显示 * (box)，两个标签不读取彼此的存在、状态或输出。渲染器只拼接非空字符串，用一个空格连接。
6. **类型标签归插件。** GroupShape.summary 不再附加 kind，box-type-label 单独根据公开 GroupShape.kind 返回 (box)。未加载该标签时，box 仍是合法的复合图形，tree 不再显示类型标签；这不会改变 data-kind 的序列化或属性行为。

## 通用框架与事件

TreeDecorator 增加可选 onDocumentEvent，ExtensionHost 按注册顺序通知；事件只在操作成功后发送：

| 操作 | 事件 | 标签动作 |
|---|---|---|
| init | initialized | 重新建立空文档检查点 |
| read 成功 | loaded | 以读入内容重建检查点 |
| save 成功 | saved | 保存当前快照，清除 dirty |
| 编辑、undo、redo、修改画布尺寸成功 | changed | 与检查点重新比较 |
| tree/show/help/stats/dir 等查询 | 无 | 保持状态 |
| 编辑或 I/O 失败 | 无 | 保持状态与原检查点 |

事件携带当前公开 DocumentModel。回调必须纯观察、不修改文档、不抛错；不得保存跨命令的节点实例。modified-star 只保存字符串快照和 ID 集合，全部属于装饰器实例字段；每次 activate 创建新实例，即使一个插件对象复用于两个会话也不共享状态。

## 代价与范围

每次变更都生成子树快照，深层文档最坏为二次复杂度；面向本课程小规模文档，不另加未测量的缓存或增量算法。Phase 1 的 save 阻断并清空撤销历史保持不变，但“保存 → 再编辑 → undo 回保存内容”可正常验证。

后续新增标签只实现 TreeDecorator、注册插件并修改组合根；无需改内核或渲染器。此次先补齐通用事件和根标签调用，再保存文件哈希，之后添加两个独立标签包；工作区哈希证据不替代最终 Git 提交差异证据。

## 证据

- src/rendering/TreeRenderer.ts；src/extensions/Contracts.ts 与 ExtensionHost.ts。
- src/plugins/tree-star 与 src/plugins/tree-box-type。
- tests/tree-star.test.ts：独立状态机、祖先传播、删除、重新挂接、排序、画布、路径、实例隔离。
- tests/tree-box-type.test.ts：类型标签独立测试，无需加载 box 或其他插件。
- tests/tree-labels-integration.test.ts：注册顺序、独立启停、I/O 与事务失败、历史状态、CLI 开关及额外第三个标签。
