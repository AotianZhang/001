# ADR 006：配置的模块解析与失败边界

日期：2026-12-06。状态：已实现。

## 决定

加载器位于 src/assembly，不放入图形/文档内核。它只认识配置结构与扩展契约，不导入任何具体插件，也不保存插件名称映射表。

1. 先读取并验证整份配置，再执行任何模块加载。plugins 必须是数组，每项必须有非空 module 字符串；enabled 若出现必须为布尔值；options 可为任意 JSON 值。拒绝未知字段以免拼写错误被静默忽略。语法错误、结构错误、配置文件不可读都打印 error: invalid plugin config，并以纯内置能力启动。
2. 按数组顺序加载。enabled=false 完全跳过解析和求值，甚至该模块不存在或求值会抛错也不影响启动。
3. 相对文件/目录基于配置文件所在目录，绝对本机路径直接使用。目录取自己的 package.json.main，缺省 index.js。文件向父目录查找最近的 package.json。包名与包子路径用 import-meta-resolve 按 Node ESM 的 import/export 条件解析，支持 scoped package 和仅提供 import 条件的 exports。
4. 顶层目标未安装时报告 plugin not found；目标已定位后，入口缺失、依赖缺失、语法/求值失败属于 plugin failed to activate，不能把缺失依赖误报为顶层目标缺失。
5. 默认导出须为有 activate 方法的插件实例；不隐式 new 一个默认导出的类。没有 default 的模块使用规定的 no default export 错误；无效默认值报告激活失败。
6. options 不改写，直接传入 activate 的第二个参数。环境第三个参数提供 CLI 创建时的工作目录；dir 的代码与配置方式都实例化同一个 NodeDirectoryAdapter，使用同一个 DirectoryAccess 接口和 DirCommand。
7. 不同于无 --config 的默认代码装配，--config 的插件数组是完整可选插件集合。空数组或无效配置只保留 Phase 1 内置能力。为免语义混淆，--config 不与 --no-* 开关组合。

## 代价

Node 导入模块的正常缓存仍生效，未实现热更新、卸载或依赖版本沙箱。每次激活应创建会话隔离的有状态对象；星号标签已按该规则实现。只承诺支持当前 Node 24 的本地文件和 npm 包，不支持 HTTP URL、非标准归档包或浏览器插件格式。

## 证据

src/assembly/PluginLoader.ts、src/cli.ts；tests/plugin-loader.test.ts、tests/assembly-parity.test.ts。相对目录测试的工作目录与配置目录不同，避免误把 process.cwd 当成配置路径基准。
