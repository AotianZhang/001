# DSH SVG Project Evidence

让智能体在宣布“完成”前查证 Git HEAD、工作区状态和已有验收证据哈希，减少长会话中把历史测试结果误当成当前结果的问题。

这是独立的 DSH 工具插件，不是 CLI 的 ExtensionPlugin。导出 Cordis name/inject/apply，向 ctx.tools 注册真实 defineTool，提供 svg_project_evidence 工具。无需 LLM API Key，工具只盘点配置好的本地仓库，不执行任意命令、不修改文件、不提交或推送。

## 构建与安装

仓库根目录：

```sh
npm ci
npm run build:dsh
npm run test:dsh
npm run test:dsh:runtime
cd dsh-plugin
npm pack
# 在已安装 DSH 的机器上：
dsh plugin --profile web add ./dsh-svg-project-evidence-0.1.0.tgz
```

Cordis 配置可传 projectRoot 指向仓库根目录；缺省使用 DSH 进程当前目录。版本绑定 @deepseek-ai/cordis ~4.1.0 和 @deepseek-ai/dsh-tools 0.2.2-rc.5，其他版本需重新检查接口。可在 DSH 中说：“检查 SVG 项目的交付证据，指出哪些结果没有绑定当前 HEAD。”

## 设计与验证

参考 dsh-find-plugin 的工具注册方式（仓库 awesome-dsh-plugin/dsh-find-plugin，读取版本 afce1cd43f98b8a8b02e4a35cd6a65d6444de412），并按 npm 安装的 0.2.2-rc.5 实际 SDK 类型编译。未复制其检索实现。

ProjectEvidence 是独立业务对象；Cordis apply 是宿主适配层。只运行固定 git 查询命令，读取固定四个 JSON 证据文件；检查真实路径、防止符号链接逸出并限制 1 MiB。结果始终说明“文件存在不代表当前 HEAD 已测试”；若证据提供 sourceCommit，返回是否匹配当前 HEAD。

独立测试使用临时 Git 仓库、真实 SDK defineTool 和 tools 注册器替身，验证注册、结果、错误 JSON、文件未被修改与工作区状态。

另有真实运行时验收 `npm run test:dsh:runtime`：解压交付 tgz，通过 Cordis Context 加载包入口，验证依赖等待、真实 ToolsService 注册与工具 schema、工具执行与输出渲染、证据哈希、工作区只读、插件卸载自动取消注册及重新加载。SystemPrompt 同样使用实际 DSH 服务，不用注册器替身。回执为 `doc/evidence/dsh-runtime-tests.json`，绑定安装包 SHA-256。

这一检查覆盖插件运行时，不包含完整 DSH Web 界面或模型对话；未发布 npm/插件市场。课程建议的市场发布属于可选项，开源源码与可安装包已交付。
