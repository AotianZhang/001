# ADR 005：共享的插件注册事务与清单校验

日期：2026-12-06。状态：已实现。

## 决定

代码装配与配置装配都将 PluginDefinition 交给 Application.installPlugin，最终由 ExtensionHost.activate 完成同一套验证。定义包括插件实例、package.json 提取的 manifest 和 options；工作目录通过 PluginEnvironment 单独传入，不作为 config 目录解释。

四个 contributes 类别固定为 shapes、commands、decorators、attributes。类别缺省为空，名称集合按类别排序比较；声明顺序不约束实际注册顺序，运行时仍保留实际注册顺序。类别拼写不合法、非字符串名称或重复声明均拒绝。

activate 获得封闭的临时 registrar，只能登记扩展，不能取到活动注册表或 document。每次登记检查已有成功插件和本插件中的重名，检查接口要求的方法；一个插件的所有注册先留在暂存表。activate 正常返回后再对比声明和实际注册，全部一致才提交。异常、重名或不匹配时丢弃整个暂存表，保留先前成功插件，继续后续插件。插件即使捕获登记异常也不能消除本次失败。

只支持同步 activate；异步返回被拒绝，不等待后台注册。registrar 在激活结束后关闭，不能用于延迟注册。rollback 只覆盖框架扩展注册，不能撤销插件自己发起的外部文件、网络或进程副作用；插件激活应只创建对象和注册，不做不可回滚的外部操作。

## 诊断

- duplicate registration: <category>/<name>，category 使用四个清单类别名。
- plugin manifest mismatch: <name> (declared: <JSON>, registered: <JSON>)。
- plugin failed to activate: <name> (<reason>)。

最外层装配为这些信息添加 error: 前缀。校验失败不退出 CLI。内置六种图形、默认属性、空装饰器与 Phase 1 命令同样声明清单并走原子激活。

## 证据

src/extensions/Contracts.ts、PluginManifest.ts、ExtensionHost.ts；src/application.ts 的 installPlugin；tests/plugin-activation.test.ts 与 tests/plugin-loader.test.ts。
