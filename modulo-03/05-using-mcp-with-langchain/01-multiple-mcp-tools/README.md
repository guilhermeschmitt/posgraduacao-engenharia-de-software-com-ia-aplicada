# multiple-mcp-tools — using MCP servers from LangChain

A LangGraph agent (LangChain + OpenRouter) that uses **MCP servers as tools** through [`@langchain/mcp-adapters`](https://www.npmjs.com/package/@langchain/mcp-adapters) (`MultiServerMCPClient`). It connects to two MCP servers over stdio:

| MCP server | Package (pinned) | Used for |
|---|---|---|
| `customers-mcp` | `@erickwendel/ew-customers-mcp` `0.0.13` | CRUD of customers in the API at [`../nodejs-fastify-mongodb-crud`](../nodejs-fastify-mongodb-crud) (needs a `SERVICE_TOKEN`) |
| `filesystem` | `@modelcontextprotocol/server-filesystem` `2026.1.14` | Reading/writing files, limited to `./data` |

`npm start` starts a Fastify server (`POST /chat`, port 3000) and sends it one question: create 3 test customers, save them to `./data/users.json` and list the customers.

---

## Prerequisites

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.
- **Docker** — to run the API + MongoDB.
- An [OpenRouter](https://openrouter.ai) API key. A [LangSmith](https://smith.langchain.com) key is optional (tracing).

---

## Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci

# Start the API (port 9999) and MongoDB (port 27017)
cd ../nodejs-fastify-mongodb-crud
npm ci
npm run docker:infra:up
cd ../01-multiple-mcp-tools

# Create .env and fill in OPENROUTER_API_KEY (and LANGSMITH_API_KEY, or set LANGCHAIN_TRACING_V2=false)
cp .env.example .env

# Ask the API for a service token and save it as SERVICE_TOKEN in .env (needs bash, curl and node)
bash getServiceToken.sh
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose:
>
> - `@langchain/core` `1.1.19`, `@langchain/langgraph` `1.2.0`, `@langchain/mcp-adapters` `1.1.3`, `@langchain/openai` `1.2.5`, `langchain` `1.2.18`, `zod` `3.25.76`, `fastify` `5.7.4`
> - The two MCP servers above (dependencies, not fetched by `npx` at runtime)
> - dev: `@langchain/langgraph-cli` `1.1.12`, `typescript` `5.9.3`, `@types/node` `24.10.13`
>
> **MCP servers run from `node_modules`.** The tools in `src/tools/` start them with `npx --no <bin>`, which uses the version installed by `npm ci` and never downloads another one (the original template used `npx -y ...@latest`, which would pick up any newer release). If `npm ci` was not run, they fail to start instead of downloading.
>
> **Do not run `npm audit fix`.** It upgrades `langsmith` (a dependency of `@langchain/core`) to a version that breaks `@langchain/core` 1.1.19 (`ERR_PACKAGE_PATH_NOT_EXPORTED: ./utils/uuid`). `npm audit` reports advisories in transitive dependencies (MCP SDK, `fastify`, `langsmith`, `zod`…); they were kept at the course versions; fine for local study. Upgrading means moving the LangChain packages together, then running `npm run typecheck` and the app again.
>
> npm 11 may warn that `esbuild` install scripts were not run (`install-scripts`). It is not needed: the tools still work.

---

## Running

```bash
npm start          # starts the server and sends the sample question to POST /chat
npm run dev        # same, with --watch and --inspect
npm run typecheck  # tsc --noEmit
```

The configured model is in `src/config.ts` (`models`). **OpenRouter free models are removed over time**: `arcee-ai/trinity-large-preview:free`, used in the course, is no longer listed (checked in December 2026). If the call fails with a model error, set an available model ID from <https://openrouter.ai/models>.

### LangGraph Studio

```bash
npm run langgraph:serve
```

Runs the local LangGraph CLI (`langgraphjs dev`) with the graph `multiple_mcp_tools` (`langgraph.json`), reading `.env`. API at `http://localhost:2024`; open Studio at `https://smith.langchain.com/studio?baseUrl=http://localhost:2024`.

---

## Service token

The customers MCP server sends `SERVICE_TOKEN` as `Authorization: Bearer <token>` to the API. Tokens are issued at `POST /v1/auth/service-token` (rate limited) and live only while the API runs: after restarting the API, run `bash getServiceToken.sh` again. `.env` is in `.gitignore`; **do not commit it**.
