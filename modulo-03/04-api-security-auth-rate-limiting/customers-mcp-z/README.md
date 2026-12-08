# @erickwendel/ew-customers-mcp

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that exposes a **legacy customers CRUD REST API** ([`../nodejs-fastify-mongodb-crud-z`](../nodejs-fastify-mongodb-crud-z)) as MCP tools, a resource and a prompt — usable from VS Code Copilot Chat, Claude Code or any MCP client.

In this lesson the API is protected (JWT / service token, RBAC and rate limiting), so the server **requires a `SERVICE_TOKEN`** and sends it as `Authorization: Bearer <token>` on every call.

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
| 💬 Prompt | `find_customer_prompt` | Pre-built prompt that asks the agent to find a customer |

The server calls the REST API at `http://localhost:9999/v1` (`BASE_URL` in `src/mcp/server.ts`), so **the API must be running** for the tools and the tests to work.

---

## Prerequisites

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.
- **Docker** — to run the API + MongoDB.
- `curl` and `jq` — only for `getServiceToken.sh`.

---

## Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci

# Start the API (port 9999) and MongoDB (port 27017)
cd ../nodejs-fastify-mongodb-crud-z
npm ci
npm run docker:infra:up
cd ../customers-mcp-z
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose (`@modelcontextprotocol/sdk` `1.27.1`, `zod` `3.25.76`; dev: `@modelcontextprotocol/inspector` `0.21.1`, `typescript` `5.9.3`, `@types/node` `24.11.1`).
>
> The MCP Inspector is a local devDependency instead of being fetched with `npx` at the latest version: newer releases (2.x) require a newer Node and use a different SDK. npm warns that 0.x is deprecated; that is expected.
>
> `npm audit` flags `@modelcontextprotocol/sdk` and `zod` (and some Inspector dependencies). Upgrading fixes that, but `zod` 4 changes the API, so run `npm run typecheck` and `npm test` after any upgrade.
>
> Node runs `.ts` files natively (type stripping). Imports that are only types **must** use `import type` (or `import { type X }`); `verbatimModuleSyntax` in `tsconfig.json` makes `npm run typecheck` catch this.

---

## Getting a service token

Service tokens are issued by the API at `POST /v1/auth/service-token` (rate limited). `getServiceToken.sh` shows the calls for the admin and member users:

```bash
curl -s -X POST http://localhost:9999/v1/auth/service-token \
  -H "Content-Type: application/json" \
  -d '{"username": "erickwendel", "password": "123123", "adminSuperSecret": "SUPER SUPER SECRET"}' \
  | jq -r '.serviceToken'
```

These are the course's local demo credentials. Tokens are generated at runtime, so **do not commit a token** in any config file: the configs below ask for it or read it from the environment.

---

## Using in VS Code

To use it in VS Code, create `.vscode/mcp.json` in this folder with the content below. It asks for the token when the server starts (stored by VS Code as a secret input):

```json
{
  "inputs": [
    { "type": "promptString", "id": "service-token", "description": "Service token ...", "password": true }
  ],
  "servers": {
    "customers-mcp": {
      "command": "node",
      "args": ["--experimental-strip-types", "./src/index.ts"],
      "env": { "SERVICE_TOKEN": "${input:service-token}" }
    }
  }
}
```

Open **this folder** (`customers-mcp-z`) as the VS Code workspace, run **Developer: Reload Window**, start the server, paste the token, and in Copilot Chat (Agent mode) try:

```
List all customers
```

```
Create a customer named "John Doe" with phone "123456789"
```

With a **member** token, create/update/delete must fail (read only).

---

## Using in Claude Code

Claude Code reads `.mcp.json` at the project root. The one in this project takes the token from the `SERVICE_TOKEN` environment variable, so export it before starting Claude Code from this folder:

```bash
cd modulo-03/04-api-security-auth-rate-limiting/customers-mcp-z
export SERVICE_TOKEN="<token>"   # PowerShell: $env:SERVICE_TOKEN = "<token>"
claude
```

Approve `customers-mcp` when asked, then run `/mcp` to check it is connected.

---

## Running the MCP Inspector

```bash
npm run mcp:inspect
```

Opens the inspector at `http://localhost:6274`. Add `SERVICE_TOKEN` under **Environment Variables** before clicking **Connect** (the server exits without it). Or pass it on the command line:

```bash
npx mcp-inspector -e SERVICE_TOKEN=<token> node src/index.ts
```

(`npx` uses the local, pinned Inspector here.)

---

## Running tests

The tests start the MCP server over stdio, get a service token from the API (`tests/helpers.ts`) and call the real API, so start the API first (see [Installation](#installation)). `CUSTOMERS_API_URL` overrides the API URL used by the tests (default `http://localhost:9999/v1`).

```bash
npm test          # run all tests once
npm run test:dev  # watch mode, with debugger
```

> At the start of the lesson the API does not have `/v1/auth/service-token` yet, so these tests fail with `Failed to get service token: 404` until the auth is implemented.
>
> Only files ending in `.test.ts` are run; `tests/prompts/findCustomer.ts` is not picked up.

---

## Project structure

```
src/
  index.ts                               # Entry point — checks SERVICE_TOKEN, connects stdio transport
  domain/customer.ts, errors.ts          # Zod schemas, types and errors
  application/customer-service.ts        # Use cases
  infrastructure/customer-http-client.ts # HTTP client for the REST API (Bearer token)
  mcp/
    server.ts                            # Creates the McpServer and registers everything
    tools/                               # list/get/create/update/delete customer
    resources/api-info.ts                # customers://api-info
    prompts/findCustomer.ts              # find_customer_prompt
tests/
  helpers.ts                             # Gets a service token + MCP test client (stdio)
  tools/ resources/ prompts/
getServiceToken.sh                       # curl examples to get admin/member tokens
```

---

## Available scripts

| Script | Description |
|---|---|
| `npm start` | Start the server (needs `SERVICE_TOKEN`) |
| `npm run dev` | Start with file-watch and Node.js inspector |
| `npm run typecheck` | Type-checks with `tsc` (no emit) |
| `npm test` | Run all tests |
| `npm run test:dev` | Run tests in watch mode |
| `npm run mcp:inspect` | Open the MCP Inspector UI |
