# 阶段三：box 图形与属性事务

日期：2026-11-27。

## 已实现

1. 补齐通用框架能力：完整子树读回、专用 ShapeProvider 匹配、全子树 ID 原子注册、统一属性分发。为正确识别带引号的标题和 in 子句，命令上下文增加分词器的引号信息。
2. 新增 src/plugins/box 独立插件包：BoxProvider、BoxShape、BoxAttributeHandler；注册 box 类型与 box-attributes，无独立命令。插件有默认导出及 contributes 清单。
3. 支持创建、in、嵌套、整体移动/缩放/删除、SVG data-kind 序列化、读回验证和未安装时降级。必需部件不能被删除、移走或重新分组。
4. 属性修改复用现有快照事务，一次 set 是一个 undo 单元；抛错整体回滚且保留历史；冲突处理器拒绝执行；没有专用处理器时保留普通属性规则。
5. 新增三条 ADR、独立插件测试和集成测试。组合根默认启用 box，可用 --no-box 禁用。

## 使用

在仓库根目录 PowerShell 执行：

```powershell
. ..\.tools\activate.ps1
npm run cli
```

输入：

```text
init
create g flow
create box n1 120 100 160 60 "开始" in flow
set n1 fill #f5a623
set n1 label "处理数据 v2"
tree
undo
redo
move n1 20 10
stats
```

也可执行 npm run cli -- --no-box。兼容性模式禁用所有新增插件：--no-box --no-stats --no-dir。

## 验证命令与范围

- npm test：既有五组测试及新增 box 独立测试、集成/事务测试通过。
- npm run typecheck：项目源码严格检查通过。引入 saxes 后其第三方声明在 TypeScript 7 下出现 TS2344，故新增 skipLibCheck=true 仅跳过依赖声明的内部检查，未关闭项目 strict。
- npm run test:compatibility：禁用插件时 36 条命令结果与 final 逐字节相同。未声称覆盖尚未提供的 phase_cli_1.md §6.1 版本 B 原始完整会话。
- npm run test:box：可单独验证 box；其中 box.test.ts 使用注册器替身和公开领域类，不依赖其他插件。

## 范围与提交证据

本轮包含框架准备改动，不能把整轮改动称为“新增 box 的提交不改内核”。阶段二还不具备完整子树读回与 ID 原子注册，所以先补齐通用机制，再添加插件。目录 doc/evidence 下保留了实现过程中框架文件的快照，用于检查准备改动范围；快照不替代作业要求的 Git C^/C 差异证据。

仓库仍缺少 Git 作者配置，阶段一、二、三改动都尚未提交。提交验收尚未完成：需要把通用框架准备改动与新增 box 接入拆成普通提交，再核验新增插件提交只增加插件、改组合根及必要测试/文档；配置装配和 A/B 一致性仍按原顺序留到阶段五。不伪造已存在的提交、tag 或差异结果。

## AI 建议检查与修正

- 最初的流式解析提前构造 g，不能验证复合图形完整子树；改为 XML 元素树与领域子树分两步构造。
- 原注册函数边遍历边写索引；改成先完整检查再写入，直接领域测试也证明冲突不会留下半个 box。
- 原 CLI 只特判 text 的 in 字面量；改用分词器保留引号信息，增加 box 标题 "in" 的测试。
- 测试以处理器先修改两个部件再抛错，验证内容、undo 与 redo 均恢复；没有将回滚仅等同于“命令报错”。

未加载额外技能文件；复用前两阶段的 Node/npm 环境。原文件副本保存在工作区 .tools/backups/stage-three。
