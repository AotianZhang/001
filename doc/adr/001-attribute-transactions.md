# ADR 001：属性处理器与命令级快照事务

日期：2026-11-27。状态：已实现。

## 决定

- AttributeHandler 接收公开 Shape 对象，通过 instanceof 或公开类型判断职责；handles 必须纯查询，不修改模型。apply 只能在外层 set 的事务中执行。
- box-attributes 通过 BoxShape.setFill/setLabel 操作内部矩形与文字，处理器不访问私有字段，不依赖 CLI、组合根或其他插件。
- 按注册顺序查询所有专用处理器。唯一命中者执行；超过一个命中则抛出 ambiguous attribute handlers，不按优先级覆盖，也不组合执行。fallback 不参与专用处理器竞争。
- 没有专用处理器时才选择唯一 fallback；没有 fallback 时调用 Shape.setAttribute，保留 Phase 1 属性白名单。多个 fallback 命中也拒绝。
- 所有 set 由 application.edit 包裹成一个 MutationCommand。执行前 clone 整个 DocumentModel，成功后 clone 结果；History 只在成功后入栈并清空 redo。因此修改两个或更多子部件仍是一个 undo 单元。
- apply 抛错时恢复 before 快照并继续向外抛错，不再调用 fallback。原 undo/redo 栈、I/O 阻断状态不变。clone 必须保留运行时图形子类；BoxShape 自己实现 clone。

## 代价

全量快照占用与文档规模相关的时间和内存，适合本课程的文档规模。更换增量撤销实现时仍须维持此事务契约。回滚会替换节点实例；插件不得跨命令缓存图形对象引用，应每次从当前文档重新取得对象。

## 证据

src/extensions/AttributeDispatcher.ts 的 applyAttribute、src/application.ts 的 edit 与 set、src/commands/Command.ts 的 MutationCommand/History。

tests/box-integration.test.ts 验证 fill/label 的一次撤销重做、多部件成功修改的一次撤销、两部件修改后抛错、redo 栈保留、多处理器冲突和普通矩形 fallback。
