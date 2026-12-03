# Multiple MCP Tools — Sales Data Agent

LangGraph agent that answers questions about sales data (CSV in `data/`) using an LLM via **OpenRouter** and tools exposed through **MCP** (`@langchain/mcp-adapters`).

## LangGraph Workflow

```
START → intentParser ─┬→ agent → END
                      └→ END (on error)
```

- **intentParser**: identifies the user's intent and the output file (`reports/`)
- **agent**: LLM agent that calls MCP tools to answer

## Project Structure

```
data/                   # sales.csv / sales-complete.csv (sample data)
reports/                # Generated reports
src/
  ├── config.ts         # Model and OpenRouter settings
  ├── index.ts          # Starts the HTTP server and sends a sample question
  ├── server.ts         # Fastify server (POST /chat)
  ├── graph/            # StateGraph, factory (used by langgraph.json), nodes and state
  ├── prompts/v1/       # Prompts
  └── services/
      ├── mcpService.ts         # Loads the MCP tools
      └── openRouterService.ts  # LLM client (OpenRouter)
```

## Requirements

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.
- **Docker** (optional: MongoDB + mongo-express from `docker-compose.yaml`)
- An **OpenRouter** API key

## Setup

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci

# Create .env file and fill in OPENROUTER_API_KEY (and LANGSMITH_API_KEY if you want tracing)
cp .env.example .env

# (Optional) Start MongoDB (mongo-express: http://localhost:8081, user erickwendel / password abc123)
npm run docker:infra:up
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose; LangChain/LangGraph packages must stay compatible with each other.
>
> `@langchain/langgraph-sdk@2.0.0` is a devDependency only because `@langchain/langgraph-cli` requires it as a peer. `@langchain/langgraph` keeps its own nested `langgraph-sdk@1.6.x`; this is expected.
>
> When upgrading any `@langchain/*` package, check `npm ls` for `invalid`/`UNMET` entries and run `npm run typecheck`.

## Scripts

| Script | Description |
| --- | --- |
| `npm start` | Starts the server on port 3000 and sends the sample question from `src/index.ts` |
| `npm run dev` | Same, with `--watch` and `--inspect` |
| `npm run typecheck` | Type-checks with `tsc` (no emit) |
| `npm run langgraph:serve` | LangGraph Studio / dev server (`langgraph.json`) |
| `npm run docker:infra:up` / `down` / `logs` / `cleanup` | Manages the Docker infrastructure |

## Notes

- Node runs `.ts` files natively (type stripping). Imports that are only types **must** use `import type`, otherwise Node fails at runtime with `does not provide an export named ...`. `verbatimModuleSyntax` in `tsconfig.json` makes `npm run typecheck` catch this.
