# 架构方案

最终验收入口：[完成与验收清单](evidence/acceptance-checklist.md)、[VSCode 真实截图](images/README.md)、[官方会话回放](evidence/official-sessions.md)、[最终报告](final-report.md)。运行 `npm run verify` 检查 CLI、真实 VSCode Extension Host、DSH 注册生命周期、截图哈希及 45 条原文命令。box 插件的 5 处反馈差异已修正；剩余 12 处文案/排版差异因 Phase 1 输出兼容要求而保留，并逐项披露。

## Phase 2 扩展框架（阶段一）

扩展点契约位于 `src/extensions/Contracts.ts`，`ExtensionHost` 提供唯一注册表。阶段二起，`src/cli.ts` 为入口与组合根，`src/application.ts` 的 `createApplication` 为每个会话装配内置能力；命令分发、图形构造与 SVG 读回均经过注册表。插件只接触契约和公开领域对象，不访问 CLI 私有状态。

| 扩展点 | 接口 | 内核调用位置 | 当前默认实现 | 无实现时行为 |
|---|---|---|---|---|
| 图形 | `ShapeProvider` | `application.ts` 的 `executeBuiltin/create`；`ShapeFactory.create/read` | `BuiltinShapePlugin` 注册六种图形 | 创建报 `unknown shape type`；SVG 中不支持的标签跳过 |
| 命令 | `Command` | `application.ts` 的 `execute` 通过注册表分发 | Phase 1 内置命令与可选的 `stats`、`dir` | 未注册时报 `unknown command` |
| 树行标签 | `TreeDecorator` | `rendering/TreeRenderer.ts` 的 `renderTree`；`ExtensionHost.notifyDocument` 通知成功操作 | 空装饰器、可选 modified-star 与 box-type-label | 原树输出保持不变，box 不追加类型标签 |
| 属性语义 | `AttributeHandler` | `application.ts` 的 `executeBuiltin/set` | 默认属性 fallback 调用 `Shape.setAttribute` | 无专用处理器时沿用 Phase 1 属性规则 |

各注册表以稳定名称索引；空名称和重复名称会在注册时抛出错误。`AttributeHandler` 专用处理器必须唯一命中；多个处理器同时命中时命令失败并由 `MutationCommand` 恢复文档快照。默认属性处理器标记为 fallback，不与专用处理器竞争。

`ShapeProvider.creationFeedback` 与 `AttributeHandler.feedback` 是可选显示钩子；不实现时宿主保留既有通用回显。Box 插件用它们显示组合模板和 fill/label 的领域语义，并通过 `Shape.commandType` 让 box 移动回显 `box#id`；SVG 序列化和树摘要仍保持 `g#id`。这样专用插件反馈不必让宿主按插件名分支。

当前完整契约的报错与回滚补充如下（前述阶段说明保留开发顺序）：

| 扩展点 | 实现违反契约时的行为 |
|---|---|
| ShapeProvider | 缺 create/read、空名、重名在激活时拒绝；读取时多个 matches 命中报 ambiguous shape readers；创建/读回失败不替换活动文档 |
| Command | 缺 execute/help、空名、重名拒绝整批注册；未加载报 unknown command；编辑异常由 MutationCommand 回滚，查询命令不进历史 |
| TreeDecorator | 缺 decorate、空名、重名拒绝；无标签输出保持原树；文档事件观察器必须不改文档且不抛错，该行为由插件契约和独立测试保证，未做任意恶意插件沙箱 |
| AttributeHandler | 缺 handles/apply、空名、重名拒绝；多个专用命中报 ambiguous attribute handlers；apply 抛错恢复整个命令且不再 fallback |

所有可选插件生产装配均由 ExtensionHost.activate 暂存注册、比较 contributes 后提交；清单不符或激活失败丢弃当前插件。插件可依赖公开 Domain 与 Contracts，加载器不导入具体插件。完整交付索引见 [最终报告](final-report.md)、[VSCode 分析](vscode-analysis.md)、[自动指标](../docs/metrics/README.md) 与 [阶段七报告](stage-seven-report.md)。

该阶段只建立代码装配与注册契约。配置加载、插件清单校验和失败隔离在后续阶段实现。

## 命令插件（阶段二）

`src/plugins/stats` 与 `src/plugins/dir` 是分开的插件包，各自有 `package.json` 和 `contributes.commands`。两个插件均由类实现，命令名、help 与参数校验都由命令类提供。`Command.execute(args, context)` 接收 `CommandContext`；目前上下文只提供 `getDocument()`，插件不依赖宿主装配模块。`createApplication(plugins)` 为每个会话隔离文档、历史与注册表；导入 CLI 不会启动 readline。`help` 按注册顺序读取各命令的 help 文案。

### 使用与启停

在仓库根目录运行（PowerShell）：

```powershell
. ..\.tools\activate.ps1
npm run cli
# 禁用单个插件
npm run cli -- --no-stats
npm run cli -- --no-dir
# Phase 1 兼容性模式
npm run cli -- --no-stats --no-dir --no-box --no-tree-star --no-box-label
```

已启用的插件出现在 help 中；未启用时输出 `error: unknown command: stats` 或 `error: unknown command: dir`。`stats`、`dir` 都不接收参数。后续阶段五实现配置加载；本阶段未宣称完成配置装配与 A/B 一致性验收。

`stats` 从根的子节点按顺序深度优先遍历；以 Map 保留叶子类型第一次出现的顺序。普通分组与复合容器（包括空容器）只计入 containers，SVG 根不计数。例如：

```text
init
create g flow
create rect r1 1 2 30 40 red in flow
create text t1 5 6 "Hello" in flow
stats
```

最后输出 `rect: 1  text: 1  (total 2, containers 1)`。统计不经过 MutationCommand，不进入 undo 栈。

### dir 的适配器模式

| 角色 | 代码 | 职责 |
|---|---|---|
| Client | `DirCommand.execute` | 校验参数、读取目录、排序和格式化 |
| Target | `DirectoryAccess.list` | 抽象目录读取操作，只返回名称与类别 |
| Adapter | `NodeDirectoryAdapter.list` | 将 Node Dirent 转为 DirectoryEntry |
| Adaptee | Node `fs.readdirSync` | 访问真实文件系统 |

组合根创建适配器并传入 `DirPlugin`，命令本身不导入 `node:fs`。工作目录在应用创建时取 CLI 进程的 `process.cwd()`；`read/save` 不改变它。文件和目录均只列直接子项，隐藏项保留，`.` 与 `..` 排除。目录在前，其余项在后，各组按 JavaScript 字符串 UTF-16 顺序比较，避免依赖操作系统区域设置。符号链接、junction 与其他特殊项显示为 `[FILE]`，不跟随其目标。

空目录输出 `(empty directory)`。读取失败输出 `error: cannot read directory: <path>` 并返回，不改变文档或历史。两条命令都不经过编辑事务；`dir` 完全不查询文档。当前模型尚无独立 dirty 字段，已验证内容、文件路径、工作目录、undo/redo 与 I/O 撤销限制不受影响；保存点 dirty 状态机属于标签阶段。

### 验证与独立测试

```powershell
npm test
npm run test:stats
npm run test:dir
npm run typecheck
npm run test:compatibility
```

`stats.test.ts` 覆盖空文档、空容器、嵌套与 box 型容器、首次出现顺序、非法参数及非修改行为；`dir.test.ts` 用测试替身验证排序、隐藏项、空目录、读取失败、特殊项及重复输出稳定性，再用临时目录与真实适配器验证。两套插件测试分别运行，不需要其他插件。`command-plugins.test.ts` 验证注册、help、单独启停、CLI 子进程、未初始化 dir、read/save 后工作目录与撤销限制、成功/失败查询后的 undo/redo。

`compatibility.test.ts` 以 Phase 1 的 `final` tag 为基线，从 Git 历史提取原始代码，用 36 条固定命令比较全部输出（含 help、六种图形、分组、读写、撤销、异常）。另由 `npm run test:official` 验证现已取得的原文 §6/§6.1 共 45 条命令，覆盖语义状态、双装配 stdout/SVG 逐字节一致，并记录与题目文字的差异。

## box 与属性事务（阶段三）

默认启用独立的 src/plugins/box 插件包，用 --no-box 禁用。示例：

```text
init
create g flow
create box n1 120 100 160 60 "开始" in flow
set n1 fill #f5a623
set n1 label "处理数据 v2"
undo
redo
tree
```

box 是 g 型复合容器，必需子部件是 n1-rect 和 n1-label，创建前检查整个子树 ID。fill 修改内部矩形，label 修改内部文字；每条 set 是一个 undo 单元。支持嵌套、整体移动与缩放；禁止 ungroup 和移走/删除必需部件。读回时安装插件则验证完整结构，未安装则降级普通 g。

核心扩展点调用位置仍为表中位置；专用属性分发抽取为 src/extensions/AttributeDispatcher.ts 的 applyAttribute。ShapeProvider 增加可选 matches(data) 与完整 children 数据，使内核按契约选择读回器而不枚举复合类型。

详细决策与证据见 [属性事务 ADR](adr/001-attribute-transactions.md)、[读回 ADR](adr/002-complete-subtree-reading.md)、[box 不变量 ADR](adr/003-box-invariants.md) 及 [阶段三报告](stage-three-report.md)。运行 npm run test:box 可单独验证本阶段；transcript/box-stage-three.txt 是可重放的演示输入。

## 树标签插件（阶段四）

默认启用两个互不依赖的标签包：

| 包 | 注册名 | 效果 |
|---|---|---|
| src/plugins/tree-star | modified-star | 内容与保存检查点不同时，树行末尾显示 * |
| src/plugins/tree-box-type | box-type-label | box 容器行末尾显示 (box) |

两个标签按注册顺序拼接，默认显示 (box) *。根节点也支持标签。修改子节点时，其祖先容器与 SVG 根同步标记；新建节点立即标记。成功 save/read 清除星号，init 以空文档建立干净检查点；undo 回到保存内容后清除星号，redo 后重新标记。失败的编辑、保存或读取不改变检查点。星号状态全部封装在装饰器实例中，不写入 SVG，也不影响 show 或历史栈。

```powershell
# 在仓库根目录
. ..\.tools\activate.ps1
npm run cli
# 单独禁用任一标签
npm run cli -- --no-tree-star
npm run cli -- --no-box-label
# 保留图形插件，只关闭两种标签
npm run cli -- --no-tree-star --no-box-label
npm run test:tree
npm run demo:tree
npm run check:tree-boundary
```

框架准备先完成通用文档事件、根标签调用与树渲染抽取，再新增插件；不能把整轮框架准备改动称为零改动。check:tree-boundary 比较准备后的源码哈希，本轮新增标签期间 28 个已有源码文件保持不变；它是阶段四工作区证据，不代替 Git 提交验收，后续合法改动这些文件时该检查会失效。详细语义与限制见 [ADR 004](adr/004-tree-label-state.md)、[阶段四报告](stage-four-report.md)。

## 配置装配与原子激活（阶段五）

默认启动仍使用代码装配；--config 切换到配置数组指定的可选插件集合。两者读同一份 package.json 清单并最终调用 Application.installPlugin → ExtensionHost.activate，使用同一暂存注册、接口检查、集合比对和提交路径。

```powershell
. ..\.tools\activate.ps1
npm run cli
npm run cli -- --config plugins.config.json
npm run test:loader
npm run test:assembly
npm run demo:assembly
```

根目录 plugins.config.json 已列出 stats、dir、box、box-type-label、modified-star，与默认代码装配的集合及顺序一致。

```json
{
  "plugins": [
    { "module": "./src/plugins/stats" },
    { "module": "./src/plugins/dir" },
    { "module": "./src/plugins/box" },
    { "module": "./src/plugins/tree-box-type" },
    { "module": "./src/plugins/tree-star" },
    { "module": "@example/optional-plugin", "enabled": false, "options": { "fill": "#f5a623" } }
  ]
}
```

- 相对 module 以配置文件目录为基准；目录使用 package.json.main；绝对路径与包名/包子路径也支持。包解析遵守 Node ESM import 条件，支持仅 import 的 exports。
- options 作为第二个参数原样传给插件实例的 activate；第三个参数环境提供 CLI 工作目录。dir 使用同一 DirCommand 与 DirectoryAccess，工作目录不随配置位置或 read/save 改变。
- enabled=false 完全跳过；整份配置先校验，格式错误时只保留 Phase 1 内置能力并输出 error: invalid plugin config；--config 不与 --no-* 混用。
- 插件须默认导出带同步 activate 方法的实例；package.json.contributes 使用 shapes/commands/decorators/attributes 四类名称列表，缺省为空。
- 插件先注册到暂存表，成功返回且声明一致后才整体生效。重名、清单不符和抛错会丢弃整批注册，保留此前成功插件并继续后续加载；注册器激活结束后关闭。
- 错误格式：error: plugin not found: <module>；error: plugin has no default export: <module>；error: plugin manifest mismatch: <name> (declared: …, registered: …)；error: plugin failed to activate: <name> (<reason>)；error: duplicate registration: <category>/<name>。

加载器位于 src/assembly，不导入具体插件，不含插件名映射。纯内置能力由 createApplication() 提供；图形、命令及默认支持的代码装配也声明 manifest。直接调用插件 activate 只用于独立插件单元测试，生产装配一律经过宿主事务。

新增 import-meta-resolve 运行依赖用于按配置目录执行标准 ESM 包解析；npm install 已生成锁文件。没有新增系统环境要求。

三组补充会话（基础、box、新增命令）都在相同临时目录、初始文件、插件集合/顺序/options 下通过 CLI 子进程运行，结果逐字节一致。dir 的日志写入工作目录之外；记录位于 doc/evidence/assembly-parity.json，成对输出为 assembly-*-code.txt 与 assembly-*-config.txt。官方原文的三组会话另存为 official-* 输入、预期与回执，不以补充会话替代。

详细契约见 [激活事务 ADR](adr/005-plugin-activation.md)、[模块解析 ADR](adr/006-plugin-module-resolution.md) 和 [阶段五报告](stage-five-report.md)。

新插件的两种接入改动边界另有真实分支演示：demo/plugin-code-assembly（只改组合根）和 demo/plugin-config-assembly（只改配置）。两者共用完全相同的 demo-note 源码，均不改内核、加载器或既有插件。运行 npm run check:assembly-branches 从 Git 对象提取并重放验证；doc/evidence/assembly-branches.json 保存结果。

## 当前模块划分

```plantuml
@startuml
[CLI] --> [Application]
[CLI] --> [StatsPlugin]
[CLI] --> [DirPlugin]
[CLI] --> [NodeDirectoryAdapter]
[CLI] --> [ModifiedStarPlugin]
[CLI] --> [BoxTypeLabelPlugin]
[CLI] --> [PluginLoader]
[PluginLoader] --> [Extension Contracts]
[Application] --> [ExtensionHost]
[Application] --> [SvgCodec]
[Application] --> [TreeRenderer]
[TreeRenderer] --> [Extension Contracts]
[ModifiedStarPlugin] --> [Extension Contracts]
[BoxTypeLabelPlugin] --> [Extension Contracts]
[StatsPlugin] --> [Extension Contracts]
[DirPlugin] --> [Extension Contracts]
[DirPlugin] --> [DirectoryAccess]
[NodeDirectoryAdapter] ..|> [DirectoryAccess]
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
- `src/application.ts`：隔离的会话状态、参数 tokenization、内置命令与注册表分派。
- `src/cli.ts`：REPL、可选命令插件的组合根、启动开关与统一错误输出。
- `src/plugins`：独立命令插件与目录访问适配器。
- `src/rendering`：只按 TreeDecorator 契约追加标签的通用树渲染器。
- `src/assembly`：通用配置读取、ESM 模块解析、诊断与代码装配辅助，不导入具体插件。

## 设计模式的选择

实现了 Command 模式：编辑操作以 `MutationCommand` 封装，`History` 只依赖 `Command` 接口维护 undo/redo 栈。Composite 由 `GroupShape` 与所有叶子共享 `Shape` 抽象实现，容器和叶子都能 move、scale、delete、set。Phase 2 中 ShapeFactory 和命令入口已查询扩展注册表；原有命令的执行分支保留在 application.ts。树标签是插件扩展机制，采用文档事件观察与有序组合，不是通过继承包装 Shape 来实现经典 GoF Decorator。

## 依赖方向规则

`cli -> commands/io/domain`；`commands -> domain`；`io -> domain`；`domain` 不依赖 CLI、命令或文件系统。具体图形类只依赖 `Shape`。这样领域模型可独立测试，IO 和交互层可替换。

## 变化点假设

1. 新图形类型最可能增加：保留 `Shape` 多态接口和 `ShapeFactory` 插槽，后续可改为注册表/插件。
2. CLI 语法可能扩展：tokenizer 与命令分派集中在 CLI，便于替换为命令注册表。
3. SVG 属性与 XML 方言可能扩展：序列化集中在图形类，文件解析集中在 `SvgCodec`。
4. 复杂编辑的性能可能变化：当前快照方案清晰可靠，Phase 1 不为大型文档提前引入增量补偿。

# Phase 1 设计与过程记录（历史说明）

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
