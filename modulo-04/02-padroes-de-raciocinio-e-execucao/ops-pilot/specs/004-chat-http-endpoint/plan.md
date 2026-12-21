# Implementation Plan: Endpoint HTTP de chat

**Branch**: `modulo-04/aula-02` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Expor `POST /chat` (Express) que valida o corpo com zod, resolve a estratégia num registro
(`src/agents/index.ts`, nome → estratégia, `reflect` aplica `withReflection`), executa com limite
de 180 s e devolve `{ answer, trace, metrics }`. Erros de domínio (corpo inválido, estratégia
desconhecida, timeout) são classes traduzidas para 400/422/504 num único ponto da borda. O servidor
é uma fábrica `createApp({ registry, timeoutMs })` sem `listen`, o que permite testes de integração
com estratégia fake, sem rede.

## Technical Context

**Language/Version**: TypeScript ESM, `strict: true`, Node.js 22 LTS

**Primary Dependencies**: express 5, zod 4 (já instalados); nenhuma nova

**Storage**: SQLite em memória semeado na subida (reuso de `createDatabase`/`seedDatabase`); a API não grava nada própria

**Testing**: `node:test` via `tsx`; chamadas HTTP reais contra `app.listen(0)` com `fetch` nativo, sem supertest

**Target Platform**: servidor Node local

**Project Type**: web-service (API única)

**Performance Goals**: 504 em até 1 s após o limite (SC-004)

**Constraints**: sem rede nos testes; limite padrão 180 000 ms, injetável

**Scale/Scope**: 1 rota, 1 registro, ~4 arquivos novos

## Constitution Check

| Princípio | Avaliação |
| --- | --- |
| I. MVC | Controller (`src/http`) → registro/estratégias (service) → modelos. Sem dependência inversa. OK |
| II. Núcleo puro | Registro e schema são puros; I/O (listen, modelo, banco) só em `src/http/main.ts`. OK |
| III. Fronteira com zod | Corpo validado antes de virar domínio; resposta validada por schema de saída. OK |
| IV. Erros de domínio | `UnknownStrategyError`, `ChatTimeoutError`; validação vira 400 via `ZodError`; 1 middleware traduz. OK |
| V. Teste na tarefa | Integração + unitário do registro. OK |
| VI. Segurança | `.env` não lido; porta via `process.env.PORT` com padrão; 500 sem detalhes. OK |
| VII. Spec antes | Spec 004. OK |
| VIII. Pequeno | Tarefas por arquivo, 1 commit cada. OK |

Re-checado após o design: sem violações; Complexity Tracking vazio.

## Project Structure

### Documentation

```text
specs/004-chat-http-endpoint/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/chat.openapi.yaml
└── tasks.md   # /speckit-tasks
```

### Source Code

```text
src/
├── agents/
│   └── index.ts          # NOVO: createStrategyRegistry (puro) + UnknownStrategyError
└── http/
    ├── schema.ts         # NOVO: chatRequestSchema / chatResponseSchema (zod)
    ├── errors.ts         # NOVO: ChatTimeoutError e tradução erro → {status, body}
    ├── server.ts         # NOVO: createApp({ registry, timeoutMs }) — sem listen
    └── main.ts           # NOVO: borda; modelo, banco, registro padrão, listen (PORT)

tests/
├── agents/registry.test.ts
└── http/chat.test.ts     # integração com estratégia fake
```

**Structure Decision**: `src/http` é a camada Controller; o registro fica em `src/agents/index.ts`
como pedido. `main.ts` concentra os efeitos; `package.json` ganha o script `serve`
(`tsx --env-file-if-exists=.env src/http/main.ts`).

## Complexity Tracking

Sem violações.
