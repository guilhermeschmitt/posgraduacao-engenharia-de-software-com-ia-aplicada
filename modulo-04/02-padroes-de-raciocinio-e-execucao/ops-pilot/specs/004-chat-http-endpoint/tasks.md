# Tasks: Endpoint HTTP de chat

**Input**: documentos de design em `specs/004-chat-http-endpoint/`

**Tests**: obrigatórios (princípio V da constitution e FR-011). Em cada tarefa, escreva o teste, veja-o
falhar e então implemente.

**Regras para todas as tarefas**: TypeScript ESM `strict` com imports terminados em `.js`; funções
puras, com I/O só nas bordas (`src/http/main.ts`); mensagens de erro em português; `npm run typecheck`
e `npm test` verdes ao fim de cada tarefa; nenhum teste usa rede externa ou credenciais (só loopback);
não ler `.env`; uma tarefa cabe em um commit. Os testes usam uma `ReasoningStrategy` fake
determinística (resposta fixa), sem `FakeModel` nem LLM.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Em `package.json`, adicionar o script `"serve": "tsx --env-file-if-exists=.env src/http/main.ts"`; nenhuma dependência nova (`express` e `zod` já instalados)

## Phase 2: Foundational (bloqueia todas as histórias)

- [x] T002 Escrever `tests/agents/registry.test.ts` e criar `src/agents/index.ts` com `UnknownStrategyError` (campos `name`, `available`) e `createStrategyRegistry({ factories, reflect })` puro, conforme `research.md` (Registro) e `data-model.md` `StrategyRegistry`: `names()` e `resolve(name, reflect)`; nome ausente em `factories` lança `UnknownStrategyError` (sem normalizar caixa: `React` falha); `reflect=true` devolve `reflect(base)`, `reflect=false` devolve a base; a fábrica é chamada a cada `resolve`. Testar com fábricas fake e um `reflect` fake que marca o resultado
- [x] T003 [P] Escrever `tests/http/schema.test.ts` e criar `src/http/schema.ts` com `chatRequestSchema` (`data-model.md` `ChatRequest.message`: `trim()` e mínimo 1; `ChatRequest.strategy`: opcional, padrão `react`; `ChatRequest.reflect`: opcional, padrão `false`; campos extras ignorados) e `chatResponseSchema` (`data-model.md` `ChatResponse`: `answer`, `trace`, `metrics`; `reflection` fora do contrato). Testar padrões, `message` vazia/só espaços/não texto, `reflect` não booleano e campo extra
- [x] T004 [P] Criar `src/http/errors.ts` com `ChatTimeoutError` e a função pura `toHttpError(error)` → `{ status, body }` conforme tabela de `data-model.md` (Erros): `ZodError` → 400 `{ issues }`; `UnknownStrategyError` → 422 `{ error, available }`; `ChatTimeoutError` → 504 `{ error }`; demais → 500 `{ error: 'internal error' }` sem detalhes. Cobrir a função em `tests/http/errors.test.ts`

**Checkpoint**: registro, schemas e tradução de erros prontos e testados.

## Phase 3: User Story 1 - Conversar com o copiloto por HTTP (P1) 🎯 MVP

**Goal**: `POST /chat` devolve `{ answer, trace, metrics }`, com `react` como padrão e `reflect` aplicando a Reflection.

**Independent Test**: com estratégia fake registrada, `{ "message": "oi" }` → 200 com o resultado da fake.

- [x] T005 [US1] Escrever `tests/http/chat.test.ts` (parte feliz) e criar `src/http/server.ts` com `createApp({ registry, timeoutMs = 180_000 })` (Express, `express.json()`, sem `listen`) e a rota `POST /chat`: `chatRequestSchema.parse` → `registry.resolve(strategy, reflect)` → `run(message)` → resposta validada por `chatResponseSchema`; middleware de erro final usando `toHttpError` (`contracts/chat.openapi.yaml`). O teste sobe `app.listen(0)` e usa `fetch`; cenários: sem `strategy` usa `react`; `strategy` explícita executa a escolhida; `reflect: true` passa pelo `reflect` fake (marca no `trace`); `reflect` ausente não passa; corpo 200 contém só `answer`, `trace`, `metrics`

**Checkpoint**: US1 funcional e testável sem rede.

## Phase 4: User Story 2 - Erros claros e distintos (P2)

**Goal**: 400, 422, 504 e 500 distintos, cada um com seu corpo.

**Independent Test**: corpo sem `message`, estratégia inexistente e fake que nunca termina (`timeoutMs` pequeno) → 400, 422, 504.

- [x] T006 [US2] Em `tests/http/chat.test.ts` (parte de erros) e `src/http/server.ts`: 400 com `issues` apontando o campo para `message` ausente, vazia, só espaços ou de tipo errado, `strategy` não texto e `reflect` não booleano; JSON malformado e corpo vazio/sem `Content-Type` JSON → 400 com `issue` sintético (capturar o erro do parser no middleware de erro); `strategy` desconhecida (inclusive `React`) → 422 com `available`, sem executar nenhuma fábrica
- [x] T007 [US2] Em `src/http/server.ts` e `tests/http/chat.test.ts`: limite de tempo por requisição com `Promise.race` entre `run` e timer que rejeita `ChatTimeoutError`, com `clearTimeout` no `finally` (`research.md` Timeout) → 504; testar com fake que nunca resolve e `timeoutMs` pequeno (resposta em até 1 s após o limite), e que requisições concorrentes têm limites independentes. Testar ainda que estratégia que lança erro inesperado → 500 `{ error: 'internal error' }` sem vazar a mensagem

**Checkpoint**: US1 e US2 funcionam; a suíte cobre 200, 400, 422, 504 e 500.

## Phase 5: User Story 3 - Registro único de estratégias (P3)

**Goal**: acrescentar uma estratégia exige mexer só no registro; a API real usa `react` e `plan-and-execute`.

**Independent Test**: registrar uma fake com nome novo e chamá-la pela API sem alterar `server.ts`.

- [x] T008 [US3] Em `tests/http/chat.test.ts`, teste de integração que registra uma fábrica fake com nome novo e a chama via `POST /chat`; em `src/agents/index.ts`, exportar `createDefaultRegistry({ model, tools, maxIterations })` que monta `react` e `plan-and-execute` (`createReactStrategy`, `createPlanAndExecuteStrategy`, mesmos nomes da arena) e `reflect: (s) => withReflection(s, { model })`; sem I/O, só recebe as dependências. Testar que `names()` devolve `['react', 'plan-and-execute']` usando `FakeModel` e `tools: []`
- [x] T009 [US3] Criar `src/http/main.ts` (borda): `createModel()`, `createDatabase()` + `seedDatabase` uma vez, `createTools(db)`, `createDefaultRegistry`, `createApp` e `listen` na `PORT` (padrão 3000); tratar `ModelConfigError` com mensagem e `process.exitCode = 1`, como em `src/arena/index.ts`. Sem teste automatizado (só efeitos); validar com `npm run typecheck` e o passo manual de `quickstart.md`

## Phase 6: Polish

- [x] T010 Rodar `npm run typecheck` e `npm test`; conferir o checklist de `quickstart.md` e que nenhum teste faz chamada externa; documentar `npm run serve` e `POST /chat` na tabela de comandos do `CLAUDE.md`

## Dependencies

- T001 independe de tudo. T002 → T005. T003 e T004 [P] com T002 → T005.
- T005 → T006 → T007 (mesmos arquivos, em sequência). T008 depende de T002 e T005. T009 depende de T008. T010 por último.
- US1 é o MVP; US2 e US3 incrementam sem quebrar a anterior.

## Parallel Example

Após T002: T003 e T004 em paralelo (arquivos distintos). As demais tarefas tocam `server.ts` / `chat.test.ts` e ficam em sequência.

## Implementation Strategy

1. MVP: T001–T005 → `POST /chat` feliz testado com fake.
2. Incremento: T006–T007 → contrato de erros completo.
3. Incremento: T008–T009 → registro padrão e servidor real; T010 fecha.
