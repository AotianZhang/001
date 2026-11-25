# 阶段二：独立命令插件与目录适配器

日期：2026-11-25。

## 已完成

- 将会话状态从 REPL 分离到 `application.ts`，用 `CommandContext` 给命令提供当前文档。不同应用实例有独立的文档和历史。
- 分包实现 `StatsPlugin/StatsCommand`、`DirPlugin/DirCommand`，通过原有注册机制加载。每包声明自己的 `contributes.commands`。
- `help` 从注册表取文案；组合根支持单独启停 stats/dir，普通文档命令的输出保持兼容。
- `DirectoryAccess` 是目录访问抽象，`NodeDirectoryAdapter` 负责转换 Node 文件系统 API；命令用测试替身独立验证。
- 修复非交互模式仍使用 terminal=true 导致输入被回显的问题；导入 CLI 不再创建 readline。
- 增加独立插件测试、真实适配器测试、CLI 集成测试及基于 Git 历史的输出比较；新增 TypeScript 配置和可复现检查脚本。

## 已执行的成功命令

| 命令 | 实际结果 |
|---|---|
| `npm test` | smoke、extensions、stats、dir 与真实适配器、command integration 五组测试通过 |
| `npm run typecheck` | TypeScript 严格检查通过，无 skipLibCheck |
| `npm run test:compatibility` | 禁用可选插件时，36 条命令的输出与 final 逐字节一致 |
| `git diff --check` | 无空白错误；Git 提示部分文件未来会进行 LF/CRLF 转换 |

使用工作区 `.tools/activate.ps1` 激活的 Node 24.22.3/npm 环境。`final` 实际指向 `aa325dd1d0d886a978c2de7317c2ef41adf6d04a`。

## AI 建议的检查与修正

- 初版统计误将空分组当作叶子。改为先判断容器，添加空分组与 box 型容器测试。
- 初版命令没有文档上下文。增加显式 CommandContext，并把 dir 与 SVG 初始化流程分离。
- Windows 下 `tsc ... tests/*.test.ts` 不展开通配符。改用 tsconfig 的 include，并选择 ES2022 lib 避免 Node/DOM 类型冲突。
- 初步文档误认为没有 final tag。查询 Git 标签后改用真实 final tag 比较，兼容性测试通过。

## 未纳入本阶段

- 配置装配、清单校验与激活回滚：按推荐实施顺序留在阶段五，当前只完成代码装配。
- 真正的 box 图形与属性事务：阶段三；本阶段用 GroupShape 的 box kind 验证通用容器计数。
- dirty 标签状态机：阶段四；当前文档模型没有独立 dirty 字段。
- `phase_cli_1.md` 原始指定会话尚未提供；目前有自带 smoke tests 和补充的 36 条基线回归。

## Git 状态

当前机器未配置 Git 作者身份。执行 `git var GIT_AUTHOR_IDENT` 返回 `Author identity unknown`，所以未创建阶段提交，源码保存在工作区，尚未推送。创建课程要求的普通提交前，需要提供本仓库使用的 user.name 和 user.email；没有自行采用仓库历史作者身份。

本阶段未读取额外技能文件，使用常规 TypeScript/Node 工具链实现与验证。
