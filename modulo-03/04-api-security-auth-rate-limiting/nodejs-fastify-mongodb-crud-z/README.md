# CRUD Ops with Node.js, Fastify, and MongoDB using the Node.js Test Runner

![Build Status](https://github.com/ErickWendel/nodejs-fastify-mongodb-crud/workflows/Run%20tests/badge.svg)

## Description

This project demonstrates how to perform CRUD operations using Node.js with the Fastify framework and MongoDB. It includes unit tests that verify the functionality of the API endpoints and track code coverage.

## Getting Started

> In this course this project is the **API** that `../customers-mcp-z` exposes as an MCP server; in this lesson it gets authentication, RBAC and rate limiting. Dependencies were pinned so it can be reproduced later; see the notes below.

### Prerequisites
- Docker and Docker Compose (v2, `docker compose`)
- Node.js >= 20.19 (version used: see `.nvmrc`; the Docker image uses `node:24.20.0-alpine`)

### Installation

```bash
# Use the project's Node version (optional, with nvm)
nvm use

# Install dependencies (exact versions from package-lock.json)
npm ci
```

> Use `npm ci`, not `npm install`. Dependencies are pinned to exact versions: `fastify` `5.7.4`, `mongodb` `7.1.0`, `@fastify/jwt` `10.0.0`, `@fastify/rate-limit` `10.3.0` (dev: `cross-env` `10.1.0`). The MongoDB image is pinned to `mongo:9.0.8`.
>
> `npm audit` flags `fastify` 5.7.4 (fixed in a later 5.x). It was kept at the course version; fine for local study, do not expose this API publicly.
>
> Scripts use `cross-env` to set `DB_NAME`/`NODE_ENV`, so they also work on Windows (cmd/PowerShell).

### Running the Project

`docker:infra:up` builds and starts **MongoDB and the API** (in a container, port 9999):

```bash
npm run docker:infra:up
curl http://localhost:9999/v1/health
```

To run the API locally instead (e.g. while debugging), start only MongoDB and then the app:

```bash
npm run docker:infra:up:db
npm start
```

The API listens on `http://localhost:9999`. Stop everything with `npm run docker:infra:down` (or `npm run docker:infra:cleanup` to also remove the data volume). The API container mounts this folder, so after changing dependencies run `npm run docker:infra:cleanup` and start again to rebuild its `node_modules` volume.

### Running Tests

The tests need MongoDB running (they use a random database name):

```bash
npm run docker:infra:up:db
npm test
```

This will execute the tests and print a coverage report.

### Authentication & Authorization (RBAC)

This API uses **JWT-based authentication**. All routes except `GET /v1/health` require a valid Bearer token.

Two roles are available:

| Role   | Username    | Password | Permissions                  |
|--------|-------------|----------|------------------------------|
| admin  | erickwendel | 123123   | read, create, update, delete |
| member | ananeri     | 1234     | read only                    |

#### Generate a Service Token (rate limited — 3 requests per minute)

The `/v1/auth/service-token` endpoint requires valid user credentials **plus** the `adminSuperSecret`. It returns the user's role and a unique UUID service token.

The `adminSuperSecret` is: `SUPER SUPER SECRET`

```bash
# As admin
curl -X POST http://localhost:9999/v1/auth/service-token \
  -H "Content-Type: application/json" \
  -d '{"username": "erickwendel", "password": "123123", "adminSuperSecret": "SUPER SUPER SECRET"}'

# As member
curl -X POST http://localhost:9999/v1/auth/service-token \
  -H "Content-Type: application/json" \
  -d '{"username": "ananeri", "password": "1234", "adminSuperSecret": "SUPER SUPER SECRET"}'
```

Response:
```json
{ "role": "admin", "serviceToken": "550e8400-e29b-41d4-a716-446655440000" }
```

Store the service token and use it as a Bearer token for API calls:
```bash
export SERVICE_TOKEN="<uuid-from-response>"
curl http://localhost:9999/v1/customers \
  -H "Authorization: Bearer $SERVICE_TOKEN"
```

> ⚠️ Service token requests are rate limited to **3 requests per minute** per token. Exceeding the limit returns `429 Too Many Requests`.

#### Login as admin

```bash
curl -X POST http://localhost:9999/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "erickwendel", "password": "123123"}'
```

#### Login as member

```bash
curl -X POST http://localhost:9999/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "ananeri", "password": "1234"}'
```

Both return:
```json
{ "token": "<jwt-token>" }
```

Store the token and pass it as a Bearer header on subsequent requests:
```bash
export TOKEN="<jwt-token>"
```

### API Endpoints

All protected routes require the `Authorization: Bearer <token>` header.

1. **Health check** — public, no token needed (GET)
   ```bash
   curl http://localhost:9999/v1/health
   ```

2. **Create a Customer** — admin only (POST)
   ```bash
   curl -X POST http://localhost:9999/v1/customers \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"name": "John Doe", "phone": "123456789"}'
   ```

3. **Retrieve All Customers** — admin & member (GET)
   ```bash
   curl http://localhost:9999/v1/customers \
     -H "Authorization: Bearer $TOKEN"
   ```

4. **Retrieve a Customer by ID** — admin & member (GET)
   ```bash
   curl http://localhost:9999/v1/customers/<customer_id> \
     -H "Authorization: Bearer $TOKEN"
   ```

5. **Update a Customer** — admin only (PUT)
   ```bash
   curl -X PUT http://localhost:9999/v1/customers/<customer_id> \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"name": "Jane Doe", "phone": "987654321"}'
   ```

6. **Delete a Customer** — admin only (DELETE)
   ```bash
   curl -X DELETE http://localhost:9999/v1/customers/<customer_id> \
     -H "Authorization: Bearer $TOKEN"
   ```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Fastify](https://www.fastify.io/) - Fast and low-overhead web framework for Node.js
- [MongoDB](https://www.mongodb.com/) - NoSQL database for storing data
- [Node.js Test Runner](https://nodejs.org/en/docs/guides/test-runner/) - Built-in test runner for Node.js
