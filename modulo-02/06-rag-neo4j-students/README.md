# RAG Neo4j Students — Sales Analytics Reporter

Answers natural-language questions about course sales (EW Academy) by turning them into **Cypher** queries against a **Neo4j** graph, using a LangGraph workflow with automatic query correction and an analytical response.

## Architecture

### LangGraph Workflow

```
START → extractQuestion → queryPlanner → cypherGenerator → cypherExecutor ─┬→ analyticalResponse → END
                                                               ↑           │
                                                               └─ cypherCorrection (on query error,
                                                                  up to maxCorrectionAttempts)
```

- **extractQuestion**: pulls the user question out of the messages
- **queryPlanner**: splits complex questions into sub-questions (`maxSubQuestions`)
- **cypherGenerator**: generates Cypher from the question + Neo4j schema
- **cypherExecutor**: runs the query on Neo4j
- **cypherCorrection**: fixes a failing query and retries
- **analyticalResponse**: turns the results into an answer with insights and follow-up questions

### Graph model (Neo4j)

```
(:Student {id, name, email, phone})
  -[:PURCHASED {status, paymentMethod, paymentDate, amount}]-> (:Course {name, url})
  -[:PROGRESS {progress}]->                                    (:Course)
```

### Project Structure

```
data/
  ├── courses.json          # Course catalog
  ├── seed.ts               # Seeds Neo4j (npm run seed)
  └── seedHelpers.ts        # Fake students/purchases/progress (faker)
src/
  ├── config.ts             # Model, OpenRouter and Neo4j settings
  ├── index.ts              # Starts the HTTP server and sends a sample question
  ├── server.ts             # Fastify server (POST /sales)
  ├── graph/
  │   ├── graph.ts          # StateGraph definition
  │   ├── factory.ts        # Graph builder (used by langgraph.json)
  │   └── nodes/            # Workflow nodes
  ├── prompts/v1/           # Prompts + Zod schemas
  └── services/
      ├── neo4jService.ts       # Neo4j access (schema + queries)
      └── openrouterService.ts  # LLM client (OpenRouter)
tests/
  └── sales.e2e.test.ts     # E2E tests (real Neo4j + real LLM)
```

## Requirements

- **Node.js >= 24.10** (version used: see `.nvmrc`). TypeScript runs natively, with no build step.
- **Docker** (to run Neo4j 5.14 + APOC)
- An **OpenRouter** API key

## Setup

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci

# Create .env file and fill in OPENROUTER_API_KEY (and LANGSMITH_API_KEY if you want tracing)
cp .env.example .env

# Start Neo4j (Browser: http://localhost:7474, user neo4j / password "password")
npm run docker:infra:up

# Seed the database
npm run seed
```

> Use `npm ci`, not `npm install`: it installs exactly what is in `package-lock.json`. All dependencies are pinned to exact versions on purpose; LangChain/LangGraph packages must stay compatible with each other (`@langchain/core`, `@langchain/langgraph`, `@langchain/langgraph-sdk` and `@langchain/langgraph-cli`).

## Usage

```bash
# Start the server on port 4000 (also sends a sample question on startup)
npm start

# Ask a question
curl -X POST localhost:4000/sales \
  -H 'Content-Type: application/json' \
  --data '{"question": "Which courses are commonly bought together?"}'

# Open the graph in LangGraph Studio (local CLI, no npx download)
npm run langgraph:serve

# Run the E2E tests (needs Neo4j running and a valid OPENROUTER_API_KEY)
npm run test:e2e
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run dev` | Server in watch mode with inspector |
| `npm test` | All tests |
| `npm run test:dev` / `test:e2e:dev` | Tests in watch mode |
| `npm run docker:infra:down` | Stops Neo4j |
| `npm run docker:infra:cleanup` | Stops Neo4j and deletes its data (`storage/`) |
| `npm run docker:infra:logs` | Follows Neo4j logs |

## Configuration

The model, temperature and Neo4j connection live in `src/config.ts` (default model: `arcee-ai/trinity-large-preview:free`). Only secrets go in `.env`:

```env
OPENROUTER_API_KEY=...
LANGSMITH_API_KEY=...
LANGCHAIN_TRACING_V2=true
LANGCHAIN_PROJECT=06-rag-neo4j-students-template
```

## License

MIT
