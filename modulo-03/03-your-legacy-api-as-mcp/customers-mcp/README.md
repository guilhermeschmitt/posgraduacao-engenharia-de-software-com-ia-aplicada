# @erickwendel/ew-customers-mcp

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that exposes a **legacy customers CRUD REST API** ([`../nodejs-fastify-mongodb-crud`](../nodejs-fastify-mongodb-crud)) as MCP tools, a resource and a prompt — usable from VS Code Copilot Chat, Claude Code or any MCP client.

> **Note:** this project was adapted to also run in [Claude Code](https://claude.com/claude-code). A `.mcp.json` file was added at the project root so Claude Code loads the server automatically. See [Using in Claude Code](#using-in-claude-code).

---

## What it does

| Capability | Name | Description |
|---|---|---|
| 🔧 Tool | `list_customers` | Lists all customers |
| 🔧 Tool | `get_customer` | Gets a customer by id |
| 🔧 Tool | `create_customer` | Creates a customer (`name`, `phone`) |
| 🔧 Tool | `update_customer` | Updates a customer |
| 🔧 Tool | `delete_customer` | Deletes a customer |
| 📄 Resource | `customers://api-info` | Describes the underlying REST API |
| 💬 Prompt | `find_customer_prompt` | Asks the agent to find a customer by `_id`, name or phone |
| 💬 Prompt | `list_customers_prompt` | Asks the agent to list all customers |
| 💬 Prompt | `create_customer_prompt` | Asks the agent to create a customer (`name`, `phone`) |
| 💬 Prompt | `update_customer_prompt` | Asks the agent to update a customer by `_id` |
| 💬 Prompt | `delete_customer_prompt` | Asks the agent to delete a customer by `_id` (showing it first) |

The server calls the REST API at `http://localhost:9999/v1` (`BASE_URL` in `src/mcp/server.ts`), so **the legacy API must be running** for the tools and the tests to work.

---

## Prerequisites

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.
- **Docker** — to run the legacy API + MongoDB.

---

## Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci

# Start the legacy API (port 9999) and MongoDB (port 27017)
cd ../nodejs-fastify-mongodb-crud
npm ci
npm run docker:infra:up
cd ../customers-mcp
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose.
>
> The MCP Inspector (`@modelcontextprotocol/inspector@0.21.1`) is a local devDependency instead of being fetched with `npx` at the latest version: newer releases (2.x) require Node >= 24.22.1 and use a different SDK.
>
> `@modelcontextprotocol/sdk` (`1.27.1`) and `zod` (`3.25.76`) are kept at the course versions. `npm audit` flags them; upgrading fixes that, but `zod` 4 changes the API, so run `npm run typecheck` and `npm test` after any upgrade.
>
> Node runs `.ts` files natively (type stripping). Imports that are only types **must** use `import type` (or `import { type X }`); `verbatimModuleSyntax` in `tsconfig.json` makes `npm run typecheck` catch this.

---

## Using in VS Code

This project already includes `.vscode/mcp.json`:

```json
{
  "servers": {
    "customers-mcp": {
      "command": "node",
      "args": ["--experimental-strip-types", "./src/index.ts"]
    }
  }
}
```

Open **this folder** (`customers-mcp`) as the VS Code workspace, run **Developer: Reload Window** from the Command Palette, and in Copilot Chat (Agent mode) try:

```
List all customers
```

```
Create a customer named "John Doe" with phone "123456789"
```

```
Show me the customers://api-info resource
```

---

## Using in Claude Code

Claude Code does not read `.vscode/mcp.json`. It reads `.mcp.json` at the project root (key `mcpServers` instead of `servers`). This project already includes one.

```bash
cd modulo-03/03-your-legacy-api-as-mcp/customers-mcp
claude
```

The path `src/index.ts` is relative, so Claude Code must be started from this folder. Approve `customers-mcp` when asked, then run `/mcp` to check it is connected.

Alternative, from the command line:

```bash
claude mcp add customers-mcp -- node --experimental-strip-types src/index.ts
```

---

## Running the MCP Inspector

```bash
npm run mcp:inspect
```

Opens the inspector at `http://localhost:6274`, connected to the server.

---

## Running tests

The tests start the MCP server over stdio and call the real API, so start the legacy API first (see [Installation](#installation)).

```bash
npm test          # run all tests once
npm run test:dev  # watch mode, with debugger
```

---

## Project structure

```
src/
  index.ts                         # Entry point — connects the server to stdio transport
  domain/customer.ts               # Zod schemas and types
  application/customerService.ts   # Use cases
  infrastructure/customerHttpClient.ts  # HTTP client for the legacy REST API
  mcp/
    server.ts                      # Creates the McpServer and registers everything
    tools/                         # list/get/create/update/delete customer
    resources/apiInfo.ts           # customers://api-info
    prompts/                       # find/list/create/update/delete customer prompts
tests/
  helpers.ts                       # MCP test client (stdio)
  tools/ resources/ prompt/
```

---

## Available scripts

| Script | Description |
|---|---|
| `npm start` | Start the server (used by MCP clients) |
| `npm run dev` | Start with file-watch and Node.js inspector |
| `npm run typecheck` | Type-checks with `tsc` (no emit) |
| `npm test` | Run all tests |
| `npm run test:dev` | Run tests in watch mode |
| `npm run mcp:inspect` | Open the MCP Inspector UI |
