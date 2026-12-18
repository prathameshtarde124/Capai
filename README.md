# Capai

[简体中文](README_ZH.md)

Capai is a local-first desktop video editor. Use llama.cpp to plan timeline edits, search local footage and insert B-roll while keeping the original dialogue.

[Set up the editor](docs/local-director.md) · [Implementation status](PROGRESS.md) · [Architecture](docs/architecture.md)

## Run from source

Install Node.js 24.22.1 or a newer 24.x release. Initial dependency and model downloads require internet access.

- **Windows** — Run `SETUP.bat` once, then `START.bat`. These scripts still need verification on Windows.
- **Linux CPU** — Run `ONNXRUNTIME_NODE_INSTALL=skip npm ci`, then `npm run dev`.

Capai is a modified version of OpenChatCut under [AGPL-3.0-or-later](LICENSE).

## Data and Privacy

- Projects, chat history, and version data are stored in the shared local store under `~/.openchatcut`; IndexedDB provides a browser-side cache and legacy-data migration.
- User media is stored in a local media directory that you can back up or migrate.
- Whether AI requests leave your machine depends on the model, generation, or media services you configure.
- Unconfigured cloud features do not affect the local timeline or editing of existing media.
- When exposing MCP externally, configure a Bearer Token and restrict network access to the editor endpoint.

---

## Security Model

- API keys are only available to server-side configuration; vendor credentials must never be exposed to the browser through `VITE_`.
- LLM output, plugin packages, template code, and user input are validated at trust boundaries.
- Motion Graphics and shader code run in a restricted sandbox, with dedicated checks blocking malicious templates.
- Agents modify projects only through `EditorCore` commands, making edits traceable and undoable.
- MCP binds locally by default; public endpoints support Bearer Token authentication.
- Local media directories and R2 credentials are managed by the server and never written into project JSON.

---

### Fal.ai image and video generation

Fal.ai is an optional generation provider with an explicit image/video model catalog.
Configure it under **Settings → AI Generation → Image or Video → Fal.ai**.
See [Fal setup, supported models, and extension guide](FAL.md) for supported modes,
server-only credentials, and checks that do not spend generation credits.

## Development and Verification

```bash
# Type checking and production build
npm run build

# Core regression checks
npm test

# Static analysis
npm run lint

```

After changing the agent, timeline, preview, or export paths, run at least:

```bash
npx tsc -b --force
npm test
npm run build
```

---

## Technical Foundations

OpenChatCut is built with the following core projects and specifications:

| Project / specification | Role in OpenChatCut |
|---|---|
| [ChatCut-Inc/agent-plugin](https://github.com/ChatCut-Inc/agent-plugin) | Agent Skills foundation. OpenChatCut adapts the plugin's skill structure and workflows for its local editor, storage, MCP, and tool architecture. See the [Agent Skills attribution notice](src/agent/skills/NOTICE.md). |
| [Remotion](https://www.remotion.dev/) | Core foundation for React-based video preview, composition, and server-side rendering. |
| [Model Context Protocol](https://modelcontextprotocol.io/) | Protocol foundation that enables Codex, Claude Code, and other external agents to access projects and timeline tools. |
| [Vercel AI SDK](https://ai-sdk.dev/) | Provider-neutral model streaming and tool calling for the built-in Agent. |
| [tt-a1i/archify](https://github.com/tt-a1i/archify) | Tool used to define, validate, and generate the README's runtime architecture diagram. |

JianYing / CapCut draft export is powered by [capcut-cli](https://github.com/renezander030/capcut-cli).

This list covers the project's major technical foundations. It does not replace the licenses bundled with individual dependencies, fonts, or binaries. See `package-lock.json` for JavaScript dependency versions and [`assets/fonts/LICENSES.md`](assets/fonts/LICENSES.md) for font licenses.

---

## License

OpenChatCut is licensed under the [GNU Affero General Public License v3.0 or later](LICENSE).
Third-party components and assets remain subject to their respective licenses.

---


## Web research in the built-in agent

`web_search` and basic `web_browser` page reading use Firecrawl, which needs a
`FIRECRAWL_API_KEY`. To use a provider that needs no account or API key, set
`WEB_SEARCH_PROVIDER` in `.env.local` and restart: `parallel` for
[Parallel Search MCP](https://docs.parallel.ai/integrations/mcp/search-mcp), or
`keenable` for [Keenable](https://docs.keenable.ai). Keenable search returns
source URLs, titles and markdown snippets, and its page reading returns the page
as markdown. Parallel search returns URLs, titles and relevant excerpts, and its
page reading returns markdown excerpts. Queries and requested URLs are sent to the
selected provider. Anonymous access has per-IP quotas; provider errors are returned
without switching providers. An optional `KEENABLE_API_KEY` only lifts Keenable's
anonymous rate limits; Keenable works without it.

Leaving `WEB_SEARCH_PROVIDER` empty or setting `firecrawl` keeps Firecrawl, and
`disabled` turns basic search and page reading off. A tool call can pick
`provider: "firecrawl"`, and `"parallel"`/`"keenable"` only once that provider is
enabled. Search locale and time filters, screenshots, browser actions, structured
extraction, full-page formats, mapping, crawling and batch scraping always need
Firecrawl and its key.

Related search and page-reading calls reuse an opaque conversation ID. Clearing
the chat starts a new ID; the project ID and chat text are never used as that ID.

