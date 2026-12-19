# Tasks: Núcleo de Raciocínio do OpsPilot

**Input**: documentos de design em `specs/001-reasoning-core/`

**Tests**: obrigatórios (princípio V da constitution e FR-014). Em cada par, escreva o teste, veja-o
falhar e então implemente.

**Regras para todas as tarefas**: TypeScript ESM `strict` com imports terminados em `.js`; funções
puras, com I/O só nas bordas; textos de usuário em português; `npm run typecheck` e `npm test`
verdes ao fim de cada tarefa; nenhum teste usa rede ou credenciais; não ler `.env`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Instalar a dependência `langchain` em `package.json`
- [x] T002 [P] Adicionar o script `seed` em `package.json` e `data` em `.gitignore`

## Phase 2: Foundational (bloqueia todas as histórias)

- [x] T003 Modelos Sequelize em `src/models/database.ts` para `data-model.md` `Service.name`, `Alert.severity`, `Alert.status`, `Incident.severity`, `Incident.status`
- [x] T004 Seed e teste em `src/models/seed.ts` e `tests/models/seed.test.ts`, mais o script `src/seed.ts`
- [x] T005 Criar `src/services/errors.ts` (`ServiceNotFoundError`, `IncidentNotFoundError`, `IncidentAlreadyResolvedError`) e o teste `tests/services/ops-service.test.ts` cobrindo `contracts/tools.md`: filtro por status, ordem por `id`, abrir, resolver, cada erro, e nada alterado em caso de erro (base `:memory:` com seed)
- [x] T006 Implementar `src/services/ops-service.ts`: `listAlerts(db, status?)`, `openIncident(db, { title, service, severity })`, `resolveIncident(db, id)`, devolvendo objetos no formato de `contracts/tools.md`; transição conforme `data-model.md` `Incident.status`, com update condicionado a `status: 'open'`
- [x] T007 [P] Criar `src/agents/types.ts` com `TraceEvent` (união discriminada por `type`), `Metrics`, `RunResult` (`data-model.md`), `ReasoningStrategy` (`contracts/reasoning-strategy.md`) e `StrategyOptions = { model: BaseChatModel; tools: StructuredToolInterface[]; maxIterations: number }`
- [x] T008 Escrever `tests/agents/trace.test.ts` (depende de T007): `messagesToEvents` com texto e tool calls, chamadas paralelas (todas as `action` antes das `observation`), resposta final; `formatEvent` e `formatTrace` para os seis tipos
- [x] T009 Implementar `src/agents/trace.ts`: `messagesToEvents(messages)` pura (`thought` = texto de `AIMessage` com tool calls, se não vazio; `action` = cada tool call; `observation` = cada `ToolMessage`, com o nome da ferramenta; `answer` = `AIMessage` sem tool calls; ignora `HumanMessage`) e `formatTrace(events)` com uma linha `[tipo] conteúdo` por evento (`action`: `tool {json dos args}`; `plan`: passos numerados)
- [x] T010 [P] Criar `src/agents/llm-counter.ts` (callback handler com `handleChatModelStart` e `count`; um por execução) e `tests/helpers/fake-model.ts`: `BaseChatModel` falso que devolve respostas roteirizadas, com `bindTools` retornando `this` e `withStructuredOutput` devolvendo um `Runnable` que consome o roteiro estruturado e dispara o callback de chamada
- [x] T011 [P] Escrever `tests/agents/model.test.ts` e implementar `src/agents/model.ts`: `parseModelEnv(env)` com zod (`OPENROUTER_API_KEY` e `OPENROUTER_MODEL` não vazios; o erro `ModelConfigError` nomeia a variável sem mostrar valores) e `createModel(env = process.env)` com `ChatOpenAI`, `temperature: 0`, `configuration.baseURL = 'https://openrouter.ai/api/v1'`
- [x] T012 Escrever `tests/agents/tools.test.ts` e implementar `src/agents/tools.ts` (depende de T006): `createTools(db)` devolve `list_alerts`, `open_incident`, `resolve_incident` com `tool()` e schemas zod conforme `contracts/tools.md` e `data-model.md` `Alert.status`, `Incident.severity`; `title` não vazio, `id` inteiro positivo; saída validada com zod e serializada em JSON; erros de domínio devolvidos como `Error: <mensagem>`

**Checkpoint**: ferramentas, trace e modelo prontos.

## Phase 3: User Story 1 - ReAct com trace e métricas (P1) 🎯 MVP

**Goal**: atender um pedido com a estratégia ReAct e mostrar resposta, trace e métricas.

**Independent Test**: `npm run arena -- --strategies react "Quais alertas estão disparando?"`.

- [x] T013 [US1] Escrever `tests/agents/react.test.ts` com o modelo falso: trace com `action` e `observation` e `answer` por último; `llmCalls` correto; com `maxIterations: 2` e modelo em loop, exatamente 2 chamadas, `run` resolve e a resposta declara a interrupção; com `maxIterations: 50` não há `GraphRecursionError`; argumento inválido vira `observation`
- [x] T014 [US1] Implementar `src/agents/react.ts`: `createReactStrategy(options)` com `createAgent` e `modelCallLimitMiddleware` como em `research.md` (seções "Agente ReAct" e "Limite de iterações", incluindo `recursionLimit` e a troca da mensagem de interrupção por "Execução interrompida: limite de N iterações atingido."); contador de `llm-counter.ts`; `latencyMs` com `performance.now()`
- [x] T015 [P] [US1] Escrever `tests/arena/args.test.ts` e implementar `src/arena/args.ts`: `parseArenaArgs(argv)` pura com `parseArgs` e zod, conforme `contracts/arena-cli.md` (tabela de argumentos e padrões), lançando `ArenaArgsError` com os valores aceitos
- [x] T016 [US1] Implementar `src/arena/index.ts`: valida argumentos e ambiente antes de qualquer chamada; para cada estratégia pedida, cria `createDatabase()`, roda `seedDatabase`, monta ferramentas e estratégia, imprime nome, `formatTrace`, resposta, `llmCalls`, `latencyMs` e fecha a base; `ArenaArgsError` e `ModelConfigError` vão para stderr com saída 1; registro de estratégias num mapa nome → fábrica (só `react` por ora; pedir uma não registrada é erro)

**Checkpoint**: MVP utilizável.

## Phase 4: User Story 2 - Plan-and-execute (P2)

**Goal**: pedidos compostos com plano, execução passo a passo e revisão.

**Independent Test**: `npm run arena -- --strategies plan-and-execute "Abra um incidente para cada alerta crítico disparando e depois resolva-o"`.

- [x] T017 [US2] Escrever `tests/agents/plan-execute.test.ts` com o modelo falso: primeiro evento `plan`; `critique` e `plan` após cada passo; replanner altera e remove passos; encerra sem passos com `answer`; plano de 10 passos executa no máximo 8 e a resposta lista os pendentes; `maxIterations: 1` executa um passo; `llmCalls` soma planner, executor e replanner
- [x] T018 [US2] Implementar `src/agents/plan-execute.ts`: `createPlanAndExecuteStrategy(options)` com `StateGraph` `planner → executor → replanner → (executor | END)` e o estado de `data-model.md` ("Estado do grafo"). Planner: schema zod `{ steps: string[] }` com ao menos um passo. Executor: `createAgent` por passo com `runLimit: 3`, recebendo o pedido, os resultados anteriores e o passo; emite os eventos sem o `answer` interno. Replanner: `{ critique: string, remainingSteps: string[], answer?: string }`; emite `critique` e, se sobrar passo, `plan`. Ambos com `withStructuredOutput(..., { method: 'functionCalling' })`. Teto `min(maxIterations, 8)` passos; a resposta de interrupção é composta por função pura com o que foi feito e o que ficou pendente; sem `answer` do replanner, usar o último resultado. Definir `recursionLimit` suficiente para 8 passos
- [x] T019 [US2] Registrar `plan-and-execute` no mapa de estratégias em `src/arena/index.ts`

**Checkpoint**: as duas estratégias funcionam isoladas.

## Phase 5: User Story 3 - Comparação na arena (P3)

**Goal**: comparar estratégias com um comando, sem que uma falha derrube as outras.

**Independent Test**: `npm run arena -- "Qual o alerta mais grave disparando?"` imprime dois blocos.

- [x] T020 [US3] Escrever `tests/arena/runner.test.ts` e extrair o laço de `src/arena/index.ts` para `src/arena/runner.ts`: `runArena({ strategies, factories, createDb, write })` com dependências injetadas; testar mesmo estado inicial por estratégia (incidente aberto por uma não aparece na outra), falha de uma sem impedir as demais e código de saída 1
- [x] T021 [US3] Ligar `src/arena/index.ts` a `runArena`, deixando nele só a borda (argv, ambiente, modelo, `process.exitCode`)

## Phase 6: Polish

- [x] T022 [P] Criar `README.md` com comandos, variáveis de `.env.example` e as duas estratégias, apontando para `specs/001-reasoning-core/quickstart.md`
- [x] T023 Executar `specs/001-reasoning-core/quickstart.md`: parte sem rede sempre; cenários com modelo via `npm run arena`, relatando como não executados se o ambiente não tiver as variáveis

## Dependencies & Execution Order

- Phase 2 bloqueia as histórias: T005 → T006 → T012; T007 → T008 → T009; T010 e T011 independentes.
- US1 (T013–T016) depende da Phase 2.
- US2 (T017–T019) depende da Phase 2; só T019 depende de T016.
- US3 (T020–T021) depende de T016 e T019.
- Polish depois das histórias.

## Parallel Opportunities

- Foundational: depois de T007, T010, T011 e o par T005/T006 usam arquivos distintos.
- US1: T015 em paralelo com T013/T014.
- US1 e US2: T013/T014 e T017/T018 podem andar juntos após a Phase 2.
- Polish: T022 em paralelo com T023.

## Implementation Strategy

MVP: Phase 2 e US1. Valide a US1, depois US2 e US3, parando em cada checkpoint. Um commit por tarefa
(princípio VIII), quando o usuário pedir para commitar.
