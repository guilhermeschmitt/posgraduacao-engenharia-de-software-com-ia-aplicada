# Tasks: Camada Reflection

**Input**: documentos de design em `specs/002-reflection-layer/`

**Tests**: obrigatórios (princípio V da constitution e FR-016). Em cada par, escreva o teste, veja-o
falhar e então implemente.

**Regras para todas as tarefas**: TypeScript ESM `strict` com imports terminados em `.js`; funções
puras, com I/O só nas bordas; textos de usuário em português; `npm run typecheck` e `npm test`
verdes ao fim de cada tarefa; nenhum teste usa rede ou credenciais; não ler `.env`; uma tarefa cabe
em um commit. Os testes usam `FakeModel` de `tests/helpers/fake-model.ts` para o crítico e uma
`ReasoningStrategy` falsa roteirizada como base.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

Nada a fazer: sem dependência nova, sem script novo.

## Phase 2: Foundational (bloqueia todas as histórias)

- [x] T001 Em `src/agents/types.ts`, adicionar `ReflectionInfo = { approved: boolean; reflections: number }` e o campo opcional `reflection?: ReflectionInfo` em `RunResult` (`data-model.md` `ReflectionInfo`, `RunResult.reflection`); as estratégias da 001 não mudam
- [x] T002 Escrever `tests/agents/reflection.test.ts` (parte pura) e criar `src/agents/reflection.ts` com as funções puras exportadas, conforme `research.md` e `contracts/with-reflection.md`: `verdictSchema` zod para `data-model.md` `Verdict.approved` e `Verdict.feedback`; `ReflectionConfigError`; `parseReflectionOptions` para `data-model.md` `ReflectionOptions.maxReflections` (padrão 2); `buildCriticMessages(input, answer, trace)` que inclui só `action`/`observation` numerados, ou "nenhuma observação" quando não houver; `buildRegenerationInput(input, answer, feedback, trace, attempt)` no formato "Revisão" do contrato, com "sem orientação" quando `feedback` vazio; `formatCritique(verdict)` e `formatCritiqueFailure(reason)` produzindo `reflexão: aprovada|reprovada — <feedback>` e `reflexão: falha do crítico — <motivo>`; `sumMetrics(llmCalls[], latencyMs)`. Testar cada função, inclusive `maxReflections` negativo, fracionário e `0`

**Checkpoint**: peças puras prontas e testadas.

## Phase 3: User Story 1 - Resposta conferida contra as evidências (P1) 🎯 MVP

**Goal**: embrulhar uma estratégia, avaliar a resposta e registrar a crítica; aqui a reprovação ainda não gera nova tentativa.

**Independent Test**: `tests/agents/reflection.test.ts` com base falsa e crítico aprovando: mesma resposta, evento `critique` e métricas somadas.

- [x] T003 [US1] Acrescentar a `tests/agents/reflection.test.ts` os casos de `withReflection` com `maxReflections: 0` e base/crítico falsos (`contracts/with-reflection.md`): nome `reflect:<base>`; resposta e eventos da base preservados; `critique` aprovando depois dos eventos da base e `answer` por último, igual a `answer`; `reflection: { approved: true, reflections: 0 }`; `llmCalls` = base + 1 do crítico (conferido com `LlmCounter`); reprovação com `maxReflections: 0` entrega a resposta com `approved: false` e sem nova execução; base sem observações é avaliada; base interrompida pelo limite ainda é avaliada; saída inválida do crítico e erro do provedor no crítico entregam a resposta da base com evento `reflexão: falha do crítico` e `approved: false`; erro da primeira execução da base propaga; uma estratégia embrulhada pode ser embrulhada de novo (`reflect:reflect:<base>`)
- [x] T004 [US1] Implementar `withReflection(strategy, options)` em `src/agents/reflection.ts`: valida opções (`parseReflectionOptions`), cria o crítico com `model.withStructuredOutput(verdictSchema, { method: 'functionCalling', name: 'critique' })` e um `LlmCounter` por execução, roda a base, critica, valida a saída com `verdictSchema.safeParse`, monta trace e métricas (`sumMetrics`, latência da camada com `performance.now()`) e devolve `RunResult` com `reflection`; falha do crítico degrada conforme `research.md` "Falhas"; o laço de regeneração ainda não existe

**Checkpoint**: a camada avalia e registra; T003 verde.

## Phase 4: User Story 2 - Corrigir resposta reprovada com o feedback (P2)

**Goal**: regenerar com o feedback até aprovação ou `maxReflections`.

**Independent Test**: base falsa que erra na primeira e acerta na segunda, crítico reprova e depois aprova: duas críticas e resposta final da segunda tentativa.

- [x] T005 [US2] Acrescentar a `tests/agents/reflection.test.ts`: reprovada e depois aprovada (a segunda execução da base recebe um pedido que contém o pedido original, o feedback e as ações/observações anteriores; duas `critique`; `answer` final da segunda; `approved: true`, `reflections: 1`); sempre reprovada com o padrão 2 (3 execuções da base, 3 críticas, `approved: false`, `reflections: 2`, entrega a última resposta); `maxReflections: 1`; trace com todas as tentativas e críticas em ordem cronológica e `answer` por último; `llmCalls` e `latencyMs` somados sobre todas as partes; feedback vazio em reprovação ainda regenera; falha da base numa regeneração entrega a resposta anterior, com evento de falha e `approved: false`; o `maxIterations` da base não é consumido pelo crítico
- [x] T006 [US2] Implementar o laço de regeneração em `withReflection` (`src/agents/reflection.ts`) conforme `data-model.md` "Transições do ciclo": reprovou e `reflections < maxReflections` → `buildRegenerationInput` → executar a base de novo → criticar; encerra em aprovação, no máximo ou em falha; acumula trace e métricas de todas as tentativas

**Checkpoint**: T005 verde; a camada completa funciona com modelo falso.

## Phase 5: User Story 3 - Comparar na arena (P3)

**Goal**: `reflect:react` e `reflect:plan-and-execute` disponíveis em `--strategies`.

**Independent Test**: `npm run arena -- --strategies react,reflect:react "Qual o alerta mais grave disparando?"`.

- [x] T007 [P] [US3] Atualizar `tests/arena/args.test.ts` e `src/arena/args.ts`: `STRATEGY_NAMES` inclui `reflect:react` e `reflect:plan-and-execute` (`contracts/arena-cli.md`); o padrão de `--strategies` continua `react,plan-and-execute`; nomes como `reflect:foo` ou repetidos são recusados com a mensagem de uso listando os valores aceitos
- [x] T008 [P] [US3] Atualizar `tests/arena/runner.test.ts` e `src/arena/runner.ts`: quando o resultado tem `reflection`, imprimir também `aprovada: sim|não | reflexões: N` depois de `llmCalls`/`latencyMs`; resultados sem `reflection` imprimem como antes
- [x] T009 [US3] Em `src/arena/index.ts`, registrar as fábricas `reflect:react` e `reflect:plan-and-execute` como `withReflection(createXStrategy(options(db)), { model })` (depende de T004, T006, T007)

**Checkpoint**: arena executa as quatro estratégias.

## Phase 6: Polish

- [x] T010 Rodar `npm run typecheck` e `npm test` e corrigir o que falhar; confirmar que nenhum teste da 001 mudou de resultado
- [x] T011 Rodar os cenários "Com o modelo" de `quickstart.md` (precisa de `.env`, que não deve ser lido) e registrar divergências; atualizar a tabela de comandos de `CLAUDE.md` só se algo mudar

## Dependências

```text
T001 → T002 → T003 → T004 → T005 → T006 ─┐
                T007 ─┬──────────────────┼→ T009 → T010 → T011
                T008 ─┘                  ┘
```

- US1 (T003–T004) é o MVP e não depende de US2 nem de US3.
- US2 depende de US1 (mesmo arquivo, mesma função).
- US3: T007 e T008 são independentes entre si e das demais, e podem rodar em paralelo a qualquer momento depois de T001; T009 espera as estratégias da camada.

## Paralelismo

- Depois de T001: T007 e T008 (arquivos distintos) em paralelo com T002–T006.

## Estratégia de implementação

1. MVP: T001–T004 entrega a avaliação com registro, sem regeneração.
2. Incremento 1: T005–T006 acrescenta a correção por feedback.
3. Incremento 2: T007–T009 expõe na arena; T010–T011 fecham.
