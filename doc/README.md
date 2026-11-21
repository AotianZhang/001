# 架构方案

## Phase 2 扩展框架（阶段一）

扩展点契约位于 `src/extensions/Contracts.ts`，`ExtensionHost` 提供唯一注册表。默认启动在 `src/cli.ts` 装配 `BuiltinShapePlugin` 和 `BuiltinSupportPlugin`；命令分发、图形构造与 SVG 读回均经过注册表。插件只接触契约和公开领域对象，不需要访问 CLI 的私有状态。

| 扩展点 | 接口 | 内核调用位置 | 当前默认实现 | 无实现时行为 |
|---|---|---|---|---|
| 图形 | `ShapeProvider` | `cli.ts` 的 `create`；`ShapeFactory.create/read` | `BuiltinShapePlugin` 注册六种图形 | 创建报 `unknown shape type`；SVG 中不支持的标签跳过 |
| 命令 | `Command` | `cli.ts` 的 `execute` 通过注册表分发 | 默认装配注册 Phase 1 命令 | 未注册时报 `unknown command` |
| 树行标签 | `TreeDecorator` | `cli.ts` 的 `renderTree` | 默认空装饰器 | 原树输出保持不变 |
| 属性语义 | `AttributeHandler` | `cli.ts` 的 `set` | 默认属性 fallback 调用 `Shape.setAttribute` | 无专用处理器时沿用 Phase 1 属性规则 |

各注册表以稳定名称索引；空名称和重复名称会在注册时抛出错误。`AttributeHandler` 专用处理器必须唯一命中；多个处理器同时命中时命令失败并由 `MutationCommand` 恢复文档快照。默认属性处理器标记为 fallback，不与专用处理器竞争。

该阶段只建立代码装配与注册契约。配置加载、插件清单校验和失败隔离在后续阶段实现。

## 模块划分

```plantuml
@startuml
[CLI] --> [ExtensionHost]
[CLI] --> [SvgCodec]
[ExtensionHost] --> [Extension Contracts]
[ShapeFactory] --> [ExtensionHost]
[SvgCodec] --> [ShapeFactory]
[Commands] --> [Domain]
[Extension Contracts] ..> [Domain]
[Domain] --> [Shape subclasses]
@enduml
```

- `src/domain`：`DocumentModel` 管理唯一 id 索引和根容器；`Shape` 及其多态子类封装几何、移动、缩放和 SVG 序列化；`ShapeFactory` 是类型名到类的唯一工厂分派点。
- `src/commands`：Command 接口、History，以及 `MutationCommand`。每条编辑命令保存前后文档快照，因此一个命令对应一个 undo 单元，失败会回滚。
- `src/io`：`SvgCodec` 负责 SVG XML 读写、缺失 id 自动分配和警告。
- `src/cli.ts`：REPL、参数 tokenization、命令名到处理逻辑的分派、统一错误输出。

## 设计模式的选择

实现了 Command 模式：编辑操作以 `MutationCommand` 封装，`History` 只依赖 `Command` 接口维护 undo/redo 栈。Composite 由 `GroupShape` 与所有叶子共享 `Shape` 抽象实现，容器和叶子都能 move、scale、delete、set。工厂分派暂时集中在 `ShapeFactory`，命令名分派暂时集中在 CLI，二者是规格允许的两个待重构点。

## 依赖方向规则

`cli -> commands/io/domain`；`commands -> domain`；`io -> domain`；`domain` 不依赖 CLI、命令或文件系统。具体图形类只依赖 `Shape`。这样领域模型可独立测试，IO 和交互层可替换。

## 变化点假设

1. 新图形类型最可能增加：保留 `Shape` 多态接口和 `ShapeFactory` 插槽，后续可改为注册表/插件。
2. CLI 语法可能扩展：tokenizer 与命令分派集中在 CLI，便于替换为命令注册表。
3. SVG 属性与 XML 方言可能扩展：序列化集中在图形类，文件解析集中在 `SvgCodec`。
4. 复杂编辑的性能可能变化：当前快照方案清晰可靠，Phase 1 不为大型文档提前引入增量补偿。

# 过程记录

先按规格拆出领域模型、IO、命令和 CLI 四层；实现运行时发现 Node 的 type stripping 不支持参数属性，改用 Node 24 的 `--experimental-transform-types`，并把类型导入改为 `import type`。随后用题目给出的典型会话回放，修正了可选 fill/stroke、树形缩进和 IO 后禁止 undo 的行为。

开发迭代按实际发生顺序记录：

1. **2026-10-30 19:36（项目脚手架）**：建立 TypeScript 项目结构和运行入口，随后完成领域对象、SVG 编解码、命令撤销重做和 CLI 功能；这一批最初被压成了同一分钟内的几个提交。
2. **2026-10-31 00:00（层级回归测试）**：扩展 smoke tests，验证分组、解组、容器移动、addto 与 undo/redo。
3. **2026-10-31 00:02（分组顺序修复）**：测试发现按反向参数分组会打乱同级图形的原顺序；现在同一父容器内按原 z-order 收编，并添加回归断言。
4. **2026-10-31（输入边界完善）**：覆盖带空格文本中出现 `in`、多余 create 参数、重复 id、非法几何值、缺少 set 值和不完整画布尺寸，确保失败命令不改变文档。

# 一致性自查

实际目录与方案一致：`domain`、`commands`、`io` 和 CLI 均已建立。依赖方向抽样符合规则：文件系统只出现在 `cli.ts`，`SvgCodec` 接收字符串并返回领域对象；领域类没有导入 CLI 或命令模块。

# 质量保证手段

使用 Node 24 `--experimental-transform-types` 运行 CLI，回放 init/create/group/tree/move/undo/redo/set/delete/save 场景；另有 smoke test 覆盖嵌套容器、SVG round-trip、缺失 id 警告、错误回滚和 undo/redo。提交前执行 `git diff --check`。
