# ADR 002：先解析完整 SVG 子树，再由插件读回

日期：2026-11-27。状态：已实现。

## 决定

- SvgCodec 使用 saxes 严格解析 XML，先建立独立的元素树，不接触活动文档。ShapeData 包含 attributes、text 和已构造的 children。
- ShapeFactory 从同一 svgTag 的提供者中先选唯一 matches(data) 命中的专用读回器；多个专用读回器命中时报错；没有专用命中时用普通 tag 提供者。内核不枚举 box 名称。
- BoxProvider 匹配 g 上的 data-kind=box，并在完整子树上检查 <id>-rect 是 RectShape、<id>-label 是 TextShape，且两者均为直接子节点。
- 安装 box 插件时，缺少必需子节点、节点类型错误、子节点嵌在其他分组下，均拒绝整个 read，并显示 invalid box 原因。
- 未安装 box 插件时，普通 g 提供者读出 GroupShape，忽略 data-kind；内部图形和嵌套层级仍保留。此时 label 属性没有处理器支持。
- 显式 ID 在分配缺省 ID 之前做全局唯一性检查。任何重复（包括未知元素上的 ID）均拒绝；缺省 ID 避开所有已声明的 ID，不能通过降级规避冲突。
- 只有全部解析、验证和文档构造成功后 application 才替换活动文档并阻断历史；失败保留活动文档与 undo/redo。

## 后果

不完整 XML 会被严格拒绝，比 Phase 1 的正则读取器更严格。未知元素保持有限支持：不创建未知类型，已识别后代按所在层级提升。此读取器仍不是完整 SVG 规范实现。

## 证据

src/io/SvgCodec.ts、src/domain/ShapeFactory.ts、src/plugins/box/BoxPlugin.ts。

tests/box-integration.test.ts 覆盖嵌套保存读回、降级、缺件/错类型/错误层级、重复 ID、非法 XML 和失败后 redo 保留；test:compatibility 比较 Phase 1 final 的固定会话输出。
