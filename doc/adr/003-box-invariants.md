# ADR 003：复合图形的子部件保护与 ID 原子注册

日期：2026-11-27。状态：已实现。

阶段四更新：下文的树类型标注已按 ADR 004 移入独立 box-type-label 插件，GroupShape.summary 不再内置 (box)。

## 决定

- BoxShape 继承公开的 GroupShape，SVG 类型保持 g，kind 为 box；默认树沿用 g#id (box) 摘要。阶段四再将类型标签移入独立装饰器。
- 创建语法是 create box <id> <x> <y> <width> <height> "<label>" [in <container>]。参数校验归 BoxProvider。取得官方 Phase 1 原文后，矩形默认填充由 white 修正为示例指定的 #4a90d9，保留黑色描边；文字位于 (x+20, y+height/2+5)，文本内容为 label。
- BoxProvider.creationFeedback 与 BoxAttributeHandler.feedback 提供创建模板、fill 传播和 label 更新的领域回显；BoxShape.commandType 令移动消息使用 box 名称。树摘要和底层 SVG 类型仍保持 g。宿主只调用可选反馈契约，不判断 box 插件名称。
- 必需 ID 固定为 <id>-rect 和 <id>-label。DocumentModel.register 先遍历完整新增子树检查所有 ID，再一次性写入索引；内部重复与现有 ID 冲突均不留下部分索引。
- 必需部件不能从 box 中移除。BoxShape.removeChild 拒绝该操作，使 delete、addto、group 通过同一公开容器方法自动受到保护。front/back 对必需部件也因移除重插而被拒绝。内核无需识别 box。
- 允许整体移动、缩放、删除 box，允许加入其他图形或嵌套 box；普通附加子节点可以移除。子部件直接修改坐标、颜色或文本不会破坏本阶段的结构不变量，因此允许。
- ungroup 沿用既有的复合容器限制。快照 clone 保留 BoxShape 类型和嵌套结构，避免撤销后丢失保护和属性处理能力。

## 代价

不能独立调整必需部件的层叠顺序，也不能将它们重新组合到其他容器。若将来需要改变布局，应新增复合图形公开操作，而不是绕过 removeChild。

## 证据

src/domain/Document.ts 的 register/add、src/plugins/box/BoxShape.ts、tests/box.test.ts 与 tests/box-integration.test.ts。覆盖容器/矩形/文字三处 ID 冲突、子树内部重复、移除/移动必要子部件、嵌套整体移动、整体删除及撤销后继续修改。
