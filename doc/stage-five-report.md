# 阶段五：配置加载、清单校验、原子回滚与双装配

日期：2026-12-06。

## 已实现

- src/assembly/PluginLoader.ts：通用加载器，整份配置预校验、按序启用/跳过、相对目录/绝对文件/npm 包/exports 子路径解析、实例默认导出、options 与工作目录环境传递。
- ExtensionHost.activate：暂存注册、同类重复检查、接口检查、四类清单名称集合比较、失败整批丢弃、保留成功插件、关闭注册器，拒绝异步激活与延迟注册。
- 两种装配共享 installPlugin → activate，代码装配读取实际 package.json；内置能力和所有可选插件均声明清单。缺少默认导出、找不到模块、清单不符、激活失败及重复注册按规定格式报告，不退出。
- 插件包补齐 default export/manifest；dir 两种装配共用 DirCommand、DirectoryAccess 和 NodeDirectoryAdapter。
- 根 plugins.config.json 与默认代码装配使用相同插件集合及顺序。--config 指定完整的可选集合，空数组或无效配置均只保留内置能力。
- 独立的激活事务测试、配置加载测试、双装配 CLI 会话比较及可生成的真实日志。更新 ADR 005/006 和 README。
- 仅新增一个运行依赖 import-meta-resolve@4.2.0；安装审计为 0 个漏洞。仍使用原有 Node 24 便携环境。

## 验收与证据

| 检查 | 范围 |
|---|---|
| test:loader | 四种规定失败、四类注册回滚、已有/本插件内重名、吞掉异常仍拒绝、清单集合顺序、空类别、接口非法、注册器关闭、options/环境 |
| plugin-loader.test.ts | 相对配置目录、包/子路径/import-only exports、入口损坏与依赖缺失区分、无 default、无效 default、invalid config、不读禁用插件、后续继续 |
| test:assembly / demo:assembly | 基础、box、stats/dir 三组会话，代码和配置同输入同 CWD 同初始文件，stdout 字节一致；配置错误仍可执行内置命令 |
| npm test | 原有十组与新增三组，共十三组 |
| typecheck | strict 检查，沿用 skipLibCheck 仅跳过依赖声明内部检查 |
| test:compatibility | 禁用可选插件时 36 条结果与 Phase 1 final 一致 |
| check:tree-boundary | 改为核验已存在的阶段四 Git 提交边界，后续源码改变不再误伤此历史检查 |

doc/evidence/assembly-parity.json 保存三组会话字节数和 SHA-256；成对的 code/config 文本日志位于同目录。日志写出固定目录之外，每种方式运行前移除前次会话产出的 generated.svg，保证初始目录内容相同。

## Git 开发节点

阶段一到四已推送至 origin/master：

| 日期（Asia/Shanghai） | 提交 | 内容 |
|---|---|---|
| 2026-11-21 | e3db5fe | 四扩展点框架 |
| 2026-11-25 | 7e48f3a | stats/dir 命令插件 |
| 2026-11-27 | ea6ee6b | 复合子树与 ID 原子注册准备 |
| 2026-11-27 | c578245 | box 插件接入 |
| 2026-12-03 | d4139f5 | 文档事件与通用树渲染准备 |
| 2026-12-03 | a3d4cc6 | 独立树标签接入 |

真实 diff 已验证 box 和树标签接入提交的运行代码只增加插件、修改组合根。阶段二/三/四报告中“未提交”描述是当时状态，本节为当前进度。

本阶段加载器提交为 6cfdec9。两个演示分支从同一提交出发，新增同一份 demo-note 插件：

| 方式 | 分支 | 提交 | 除新插件外的唯一改动 |
|---|---|---|---|
| A 代码 | demo/plugin-code-assembly | 6ed2221 | src/cli.ts |
| B 配置 | demo/plugin-config-assembly | a9f5a57 | plugins.config.json |

scripts/verify-assembly-branches.ts 从 Git 对象提取两个版本到临时目录，复用依赖并实际启动各自 CLI，对三组输入比较字节；全部一致。逐一确认内核、加载器、渲染器和既有插件路径存在后，验证这些路径的差异为空。结果在 doc/evidence/assembly-branches.json。这些是实际提交与执行证据，不用时间戳代替源码差异证明。演示分支不能代替尚缺失的官方 Phase 1 原始会话。

## AI 检查与修正

- 原宿主直接向活动表注册，激活中途失败会留下扩展；改为暂存后整体提交。
- 清单比较使用排序后的四类集合，运行表保留注册顺序，避免把声明顺序误当行为顺序。
- 初版用 require 条件解析包，不能正确支持 import-only exports；改用标准 ESM 解析依赖。
- 新增“已安装包但入口缺失”的测试发现误报 not found；改成区分实际安装状态与入口错误。
- 代码方式不再跳过清单，读取同一包的 metadata 并走同一宿主事务。
- CLI 默认 execute 改成惰性创建，配置入口不再提前激活默认代码插件实例。

## 限制

只支持同步激活、启动时装配，没有热卸载。回滚只撤销扩展注册，不能回滚插件自行发起的文件/网络等外部副作用。正常 Node 模块缓存保留。

尚未获得 phase_cli_1.md 原始验收会话；现有三组会话与 36 条基线测试是实际已执行范围。总体课程指标、VSCode 扩展、p2 tag、最终报告与 dsh 方案仍按后续阶段推进。

本轮未读取额外开发技能文件；GitHub 登录身份检查使用已读取的 computer-use 技能，未提取浏览器凭据。源文件备份于工作区 .tools/backups/stage-five。
