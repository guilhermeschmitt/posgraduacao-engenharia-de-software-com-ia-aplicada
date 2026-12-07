# CRUD Ops with Node.js, Fastify, and MongoDB using the Node.js Test Runner

![Build Status](https://github.com/ErickWendel/nodejs-fastify-mongodb-crud/workflows/Run%20tests/badge.svg)

## Description

This project demonstrates how to perform CRUD operations using Node.js with the Fastify framework and MongoDB. It includes unit tests that verify the functionality of the API endpoints and track code coverage.

## Getting Started

> In this course this project is the **legacy API** that `../customers-mcp` exposes as an MCP server. Dependencies were pinned so it can be reproduced later; see the notes below.

### Prerequisites
- Docker and Docker Compose
- Node.js >= 20.11 (version used: see `.nvmrc`; the Docker image uses Node 20.11)

### Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci
```

> Use `npm ci`, not `npm install`. `fastify` (`4.26.1`) and `mongodb` (`6.3.0`) are pinned to the original versions; the MongoDB image is pinned to `mongo:9.0.8`.
>
> `npm audit` still flags `fastify` 4.x (fix only in 5.x, a breaking change). Fine for local study; do not expose this API publicly.
>
> Scripts use `cross-env` to set `DB_NAME`/`NODE_ENV`, so they also work on Windows (cmd/PowerShell).

### Running the Project

`docker:infra:up` starts **MongoDB and the API** (in a container, port 9999). The API may take a few seconds to answer after the command returns:

```bash
npm run docker:infra:up
curl http://localhost:9999/v1/health
```

To run the API locally instead (e.g. while debugging), start only MongoDB and then the app:

```bash
docker compose up -d --wait mongodb
npm start
```

The API listens on `http://localhost:9999`. Stop everything with `npm run docker:infra:down` (or `npm run docker:infra:cleanup` to also remove the data volume).

### Running Tests

The tests need MongoDB running (they use a random database name):

```bash
docker compose up -d --wait mongodb
npm test
```

This will execute the tests and print a coverage report.

### API Endpoints

Here are the available routes for performing CRUD operations on customers:

1. **Create a Customer** (POST)
   ```bash
   curl -X POST http://localhost:9999/v1/customers \
   -H "Content-Type: application/json" \
   -d '{"name": "John Doe", "phone": "123456789"}'
   ```

2. **Retrieve All Customers** (GET)
   ```bash
   curl http://localhost:9999/v1/customers
   ```

3. **Retrieve a Customer by ID** (GET)
   ```bash
   curl http://localhost:9999/v1/customers/<customer_id>
   ```

4. **Update a Customer** (PUT)
   ```bash
   curl -X PUT http://localhost:9999/v1/customers/<customer_id> \
   -H "Content-Type: application/json" \
   -d '{"name": "Jane Doe", "phone": "987654321"}'
   ```

5. **Delete a Customer** (DELETE)
   ```bash
   curl -X DELETE http://localhost:9999/v1/customers/<customer_id>
   ```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Fastify](https://www.fastify.io/) - Fast and low-overhead web framework for Node.js
- [MongoDB](https://www.mongodb.com/) - NoSQL database for storing data
- [Node.js Test Runner](https://nodejs.org/en/docs/guides/test-runner/) - Built-in test runner for Node.js
