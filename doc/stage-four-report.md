# 阶段四：独立树标签插件

日期：2026-12-03。

## 交付结果

- src/plugins/tree-star：ModifiedStarPlugin/ModifiedStarDecorator，注册 modified-star。
- src/plugins/tree-box-type：BoxTypeLabelPlugin/BoxTypeLabelDecorator，注册 box-type-label。
- 两个包各有 package.json、默认导出与 contributes.decorators。两包不导入对方，也不依赖 CLI 或组合根；类型标签只用公开的 GroupShape.kind，不导入 box 插件。
- 默认显示 (box) *，可分别用 --no-box-label 和 --no-tree-star 禁用，图形本身仍正常工作。
- 三套新增测试、ADR 004、可重放的 CLI 演示输入、演示结果与框架文件哈希核验。

## dirty 状态规则

星号表示序列化内容与最近成功保存检查点不同，不表示“曾执行过命令”。init 和成功 read 建立干净检查点。新节点立即标记；子树变动传播到祖先及 SVG 根；画布尺寸变化标记根；文件路径不参与比较。同级重排标记父容器，内容未改的兄弟节点不标记；节点更换父容器时自身标记。

save 成功清除星号，失败不清除。保存后再次编辑，undo 回到保存内容会清除星号，redo 会恢复星号；把值手动改回也清除。失败的编辑事务、读取、保存、撤销均不会发送成功事件，保持标签状态。标签不改变文档、SVG 序列化、undo/redo 栈和原有 I/O 撤销限制。

状态都位于装饰器实例字段，每次插件激活创建新实例。单个插件对象复用于多个应用也不共享检查点。比较的是序列化文本，不是完整 SVG 语义等价；当前全子树快照算法适合课程规模文档，深层文档最坏为二次复杂度。

## 改动边界

### 框架准备

- TreeDecorator 新增可选 onDocumentEvent，ExtensionHost 增加通用通知。
- application.ts 在成功 init/read/save/edit/canvas/undo/redo 后发送事件，失败不通知。
- 抽取 rendering/TreeRenderer.ts，对根与普通节点都调用标签并按注册顺序拼接。
- 从 GroupShape.summary 移除类型后缀，将显示职责留给插件。

### 新增标签插件

完成上述准备并确认旧测试通过后，冻结 28 个已有源码文件的 SHA-256；随后只增加两个标签包并修改 cli.ts 组合根。核验结果为已有源码变化 0、非预期运行文件 0。该哈希证据按整个准备后源码范围校验，含内核、渲染器和已有插件。

本轮整体包含上述框架准备，不能声称整轮内核零改动。证据是工作区文件级比较；Git C^/C 提交边界仍留待收尾验证，文件时间戳不能替代源码差异证明。本轮未创建提交、未修改 Git 作者/提交时间、未推送。

## 真实执行与验收

| 命令 | 结果 |
|---|---|
| npm test | 十组测试通过：原有七组，以及 star 状态机、类型标签、标签集成三组 |
| npm run test:tree | 两个插件独立测试和集成测试通过 |
| npm run typecheck | 项目 strict 检查通过；沿用第三阶段 skipLibCheck，覆盖 src/tests/scripts |
| npm run test:compatibility | 36 条输出与 Phase 1 final 逐字节一致 |
| npm run demo:tree | 临时目录内重放示例并通过断言，输出已保存 |
| npm run check:tree-boundary | 准备后的 28 个已有运行源码文件哈希保持一致 |
| git diff --check | 无空白错误；Git 仍提示部分文件未来会转换换行符 |

## 测试覆盖

- tests/tree-star.test.ts：独立于其他插件的“编辑 → 保存 → 再编辑 → 恢复保存内容”状态机；新建、删除、重新挂接、重排、祖先、根、画布、路径、无效修改为零的操作、实例隔离。
- tests/tree-box-type.test.ts：公开分组模型和注册器替身即可测试，无需 box、star 或实际宿主。
- tests/tree-labels-integration.test.ts：两种标签同时存在、顺序倒置、单独禁用、第三个自定义标签、无标签精确输出、根及子树；save/read 成功与失败、事务部分修改后抛错、undo/redo、查询不修改标签、多会话和 CLI 子进程。
- tests/compatibility.test.ts：不装插件时仍对照 Git final；不把此会话集合称为缺失的 Phase 1 原始全文会话。

## 可用路径

- doc/adr/004-tree-label-state.md：dirty、祖先传播、拼接顺序与代价。
- doc/transcript/tree-stage-four.txt：仅命令与注释的输入。
- doc/evidence/tree-stage-four-output.txt：实际 CLI 输出。
- doc/evidence/tree-framework-prepared.json：准备后已有源码哈希。
- doc/evidence/tree-plugin-boundary-result.json：比较结果。
- scripts/replay-tree-demo.ts 和 scripts/verify-tree-plugin-boundary.ts：证据生成/核验脚本。

PowerShell 从仓库根运行 . ..\.tools\activate.ps1 后使用 npm 脚本。用户原文件副本保留于工作区 .tools/backups/stage-four，无需安装新包。

## AI 检查与修正记录

- 发现类型后缀原在领域 summary 中，移出后才能真正单独启停类型标签。
- 发现渲染器跳过 SVG 根装饰，通用渲染器现对所有节点走同一规则。
- 采用成功操作后的事件更新，避免渲染时偷偷重置保存点；用失败事务与 I/O 测试验证没有错误清除星号。
- 通过重用同一插件对象创建两个会话，验证 baseline/dirtyIds 没有模块级共享状态。
- 用准备前后的真实文件哈希区分通用框架改动与新增插件，不把整个阶段冒称为内核零差异。

本轮读取了扩展契约/注册表、应用入口、图形/文档/历史模型、box、既有测试、README 与作业树标签段落；未加载额外技能文件。复用既有 Node/npm 环境。

## 下一阶段

阶段五：通用配置插件加载器、contributes 校验、失败隔离与回滚、同插件代码装配/配置装配一致性。VSCode 扩展仍按原顺序在阶段六。
