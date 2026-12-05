# @erickwendel/ciphersuite-mcp

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that provides AES-256-CBC encryption and decryption tools, a resource describing the algorithm, and ready-to-use prompts — all runnable directly inside VS Code Copilot Chat.

---

## What it does

| Capability | Name | Description |
|---|---|---|
| 🔧 Tool | `encrypt_message` | Encrypts any plain-text message with a passphrase |
| 🔧 Tool | `decrypt_message` | Decrypts a previously encrypted message with the same passphrase |
| 📄 Resource | `encryption://info` | Returns details about the algorithm, key derivation, and output format |
| 💬 Prompt | `encrypt_message_prompt` | Pre-built prompt that asks the agent to encrypt a message |
| 💬 Prompt | `decrypt_message_prompt` | Pre-built prompt that asks the agent to decrypt a message |

### How encryption works

- **Algorithm**: AES-256-CBC
- **Key derivation**: `scrypt(passphrase, fixedSalt, 32)` — you pass any passphrase string; the server derives a strong 32-byte key automatically
- **Output format**: `<IV in hex>:<ciphertext in hex>` — keep the full string to decrypt later
- **IV**: a fresh random 16-byte IV is generated on every encryption call, so the same message encrypted twice produces different output

---

## Prerequisites

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.

---

## Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose.
>
> The MCP Inspector (`@modelcontextprotocol/inspector@0.21.1`) is a local devDependency instead of being fetched with `npx` at the latest version: newer releases (2.x) require Node >= 24.22.1 and use a different SDK.
>
> `@modelcontextprotocol/sdk` is kept at `1.27.1` (the course version). `npm audit` flags it; upgrading to `1.32.x` fixes that, but then run `npm run typecheck` and test the server again.
>
> Node runs `.ts` files natively (type stripping). Imports that are only types **must** use `import type`; `verbatimModuleSyntax` in `tsconfig.json` makes `npm run typecheck` catch this.

---

## Using in VS Code

### 1. Add the MCP server configuration

Create (or open) `.vscode/mcp.json` in your workspace and add:

```json
{
  "servers": {
    "ciphersuite-mcp": {
      "command": "node",
      "args": ["--experimental-strip-types", "ABSOLUTE_PATH_TO_PROJECT/src/index.ts"]
    }
  }
}
```

or via npm
```json
{
  "servers": {
    "ciphersuite-mcp": {
      "command": "npx",
      "args": ["-y", "@erickwendel/ciphersuite-mcp"]
    }
  }
}
```

> **Tip:** You can also add this server to your user-level MCP config at `~/.vscode/mcp.json` to make it available in every workspace.

### 2. Reload VS Code

Open the Command Palette (`Cmd+Shift+P`) and run **Developer: Reload Window** (or just restart VS Code).

### 3. Use it in Copilot Chat

Open Copilot Chat (Agent mode) and try:

```
Encrypt the message "Hello, World!" using the passphrase "my-secret-key"
```

```
Decrypt this message: a3f1...:<ciphertext> using the passphrase "my-secret-key"
```

```
Show me the encryption://info resource
```

The agent will automatically call the appropriate tool and return the result.

---

## Running the MCP Inspector

The MCP Inspector lets you explore and test all tools, resources, and prompts interactively in a browser UI:

```bash
npm run mcp:inspect
```

This opens the inspector at `http://localhost:6274` and connects it to the running server.

---

## Running tests

```bash
# Run all tests once
npm test

# Run tests in watch mode (with debugger)
npm run test:dev
```

The test suite covers:

- Encrypting a message
- Decrypting a message with the correct passphrase
- Listing and reading the `encryption://info` resource
- Fetching both prompts
- Error: decrypting with the wrong passphrase
- Error: decrypting a malformed ciphertext

---

## Project structure

> This lesson starts from a template: `src/mcp.ts` and `tests/` are created during the lesson. Today `src/index.ts` only calls `src/service.ts` (encrypt/decrypt), and `npm test` fails until `tests/` exists.

```
src/
  index.ts   # Entry point — connects the server to stdio transport
  service.ts # AES-256-CBC encrypt/decrypt
  mcp.ts     # All tools, resources, and prompts are registered here (to be created)
tests/
  mcp.test.ts # (to be created)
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
