# Capai

[English](README.md)

Capai 是一款本地优先的桌面视频编辑器，支持通过 llama.cpp 制定剪辑计划、分析本地素材，并在保留原声的同时插入补充镜头。

[安装指南](docs/local-director.md) · [开发进度](PROGRESS.md) · [架构](docs/architecture.md)

Capai 基于 OpenChatCut 修改，采用 [AGPL-3.0-or-later](LICENSE)。

## 数据与隐私

- 工程、聊天记录和版本数据保存在 `~/.openchatcut` 下的本机共享工程库中；IndexedDB 用于浏览器端缓存和旧数据迁移。
- 用户媒体保存在本地素材目录，可自行备份和迁移。
- AI 请求是否离开本机，取决于你配置的模型、生成或素材服务。
- 未配置的云端能力不会影响本地时间线和已有素材编辑。
- 对外开放 MCP 时，应配置 Bearer Token，并限制编辑器入口的网络范围。

---

## 安全模型

- 密钥只进入服务端配置；浏览器端禁止使用 `VITE_` 暴露供应商密钥。
- LLM 输出、插件包、模板代码和用户输入都在信任边界处校验。
- MG 与 shader 代码进入受限沙箱，恶意模板由专门检查脚本拦截。
- Agent 只经 `EditorCore` 命令改工程，编辑可追踪、可撤销。
- MCP 默认绑定本机；公网入口支持 Bearer Token。
- 本地素材目录和 R2 凭据由服务端管理，不写入工程 JSON。

---

### Fal.ai 图像与视频生成

Fal.ai 是可选的生成服务，提供明确的图像与视频模型目录。
在 **设置 → AI 生成 → 生图或生视频 → Fal.ai** 中配置。
支持的模型、服务端密钥配置、免费验证和扩展方式见 [Fal.ai 使用指南](FAL.md)。

## 开发与验证

```bash
# 类型检查与生产构建
npm run build

# 核心回归检查
npm test

# 静态检查
npm run lint

```

修改 Agent、时间线、预览或导出后，至少运行：

```bash
npx tsc -b --force
npm test
npm run build
```

---

## 技术基础

OpenChatCut 基于以下核心项目与规范构建：

| 项目 / 规范 | 在 OpenChatCut 中的作用 |
|---|---|
| [ChatCut-Inc/agent-plugin](https://github.com/ChatCut-Inc/agent-plugin) | Agent Skills 的改造基础。OpenChatCut 基于该插件的技能结构与工作流，针对本地编辑器、存储、MCP 和工具架构进行了适配。详见 [Agent Skills 来源说明](src/agent/skills/NOTICE.md)。 |
| [Remotion](https://www.remotion.dev/) | React 视频预览、合成与服务端渲染的核心基础。 |
| [Model Context Protocol](https://modelcontextprotocol.io/) | Codex、Claude Code 等外部 Agent 访问工程与时间线工具的协议基础。 |
| [Vercel AI SDK](https://ai-sdk.dev/) | 内置 Agent 的多厂商模型流式响应与工具调用基础。 |
| [tt-a1i/archify](https://github.com/tt-a1i/archify) | README 运行时架构图的定义、校验与 SVG 生成工具。 |

剪映 / CapCut 草稿导出由 [capcut-cli](https://github.com/renezander030/capcut-cli) 提供支持。

这里列出的是项目的主要技术基础，不替代各依赖、字体和内置二进制随附的许可证。完整 JavaScript 依赖版本见 `package-lock.json`，字体授权见 [`assets/fonts/LICENSES.md`](assets/fonts/LICENSES.md)。

---

## 许可证

OpenChatCut 采用 [GNU Affero General Public License v3.0 或更高版本](LICENSE)。
第三方组件与资产仍分别受其自身许可证约束。

---

## 内置 Agent 的网页检索

`web_search` 和基础 `web_browser` 阅读默认使用 Firecrawl，需要 `FIRECRAWL_API_KEY`。
如需改用无需账号和 API Key 的服务商，在 `.env.local` 中设置 `WEB_SEARCH_PROVIDER` 并重启：
`parallel` 使用 [Parallel Search MCP](https://docs.parallel.ai/integrations/mcp/search-mcp)，
`keenable` 使用 [Keenable](https://docs.keenable.ai)。Keenable 搜索返回来源 URL、标题和
Markdown 摘要，网页阅读返回 Markdown 正文；Parallel 搜索返回来源 URL、标题和相关摘录，
网页阅读返回 Markdown 摘录。查询和目标 URL 会发送给选定的服务商。匿名服务有按 IP 的配额限制，
服务商报错时不会自动切换到其他服务商。可选填 `KEENABLE_API_KEY` 仅用于提升 Keenable 的匿名限流，
不填也能使用。

`WEB_SEARCH_PROVIDER` 留空或设为 `firecrawl` 时使用 Firecrawl，设为 `disabled` 会关闭基础搜索与网页阅读。
工具调用可以显式选择 `provider: "firecrawl"`；只有启用对应服务商后才能选择 `"parallel"` / `"keenable"`。
搜索地区/语言/时间过滤、截图、浏览器动作、结构化提取、完整页面格式、站点映射、爬取和批量抓取
始终需要 Firecrawl Key。相关搜索与网页阅读共用不透明的会话 ID；清空聊天后生成新 ID，
不会使用工程 ID 或聊天文本作为会话 ID。

