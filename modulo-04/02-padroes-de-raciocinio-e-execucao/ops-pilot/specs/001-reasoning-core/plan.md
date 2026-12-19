# Implementation Plan: Núcleo de Raciocínio do OpsPilot

**Branch**: `001-reasoning-core` (diretório da feature; o trabalho está no branch git `modulo-04/aula-02`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

Duas estratégias de raciocínio (ReAct e plan-and-execute) atrás de uma interface comum, agindo
sobre alertas e incidentes em SQLite por três ferramentas, com trace tipado, métricas e uma arena
de linha de comando para compará-las. Decisões em [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 7.1.2 (ESM, `strict`) sobre Node.js 22 LTS. A máquina de
desenvolvimento está com Node 24.20.0.

**Primary Dependencies**: `@langchain/core` 1.5.6, `@langchain/langgraph` 1.8.1,
`@langchain/openai` 1.9.0, `langchain` 1.6.13 (nova, já instalada, pelo `createAgent`), `zod`
4.6.7, `sequelize` 6.37.8, `sqlite3` 6.0.1.

**Storage**: SQLite. `:memory:` na arena e nos testes; `data/ops-pilot.sqlite` no `npm run seed`.

**Testing**: `node:test` via `tsx`, sem rede, com modelo falso injetado.

**Target Platform**: linha de comando (Windows, Linux, macOS).

**Project Type**: CLI sobre um núcleo de biblioteca.

**Performance Goals**: nenhum; a latência é medida e exibida, não limitada.

**Constraints**: temperatura 0; iterações de 1 a 50 (padrão 8); no máximo 8 passos de plano;
`.env` nunca é lido pelo código além do `--env-file-if-exists` do Node.

**Scale/Scope**: 5 serviços, 6 alertas, um usuário local.

## Constitution Check

| Princípio | Como o desenho atende | Status |
| --- | --- | --- |
| I. MVC | `arena/index.ts` e `agents/tools.ts` (controllers) → `services/` → `models/` | OK |
| II. Núcleo puro | Trace, métricas, resposta de interrupção e argumentos da CLI são funções puras; banco, LLM e relógio ficam nas bordas | OK |
| III. Validação | zod em variáveis de ambiente, flags, argumentos e saídas das ferramentas e saídas do planner/replanner | OK |
| IV. Erros de domínio | Classes em `services/errors.ts`, traduzidas em observação na ferramenta e em mensagem na arena | OK |
| V. Testes | Cada módulo novo tem teste; estratégias testadas com modelo falso | OK |
| VI. Segurança | Sem segredos; ferramentas simuladas, sem ação em produção (ver nota) | OK |
| VII. Spec antes de código | Spec 001 existe. O seed foi implementado antes deste plano, a pedido | Ver abaixo |
| VIII. Pequeno e reversível | Tarefas por módulo, uma por commit | OK |

**Nota VI**: `resolve_incident` altera só o banco local simulado. Quando passar a agir em sistemas
reais, precisará de guardrail (deny list ou aprovação).

**Reavaliação após o Phase 1**: sem mudanças; nenhum gate falhou.

## Project Structure

### Documentation (this feature)

```text
specs/001-reasoning-core/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── reasoning-strategy.md
│   ├── tools.md
│   └── arena-cli.md
└── tasks.md          # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── models/
│   ├── database.ts            # existe
│   ├── seed.ts                # existe (teste em tests/models/seed.test.ts)
├── services/
│   ├── errors.ts              # erros de domínio
│   └── ops-service.ts         # listar alertas, abrir e resolver incidente (teste em tests/)
├── agents/
│   ├── types.ts               # ReasoningStrategy, TraceEvent, Metrics
│   ├── trace.ts               # mensagens → eventos e formatação, puras (teste em tests/)
│   ├── llm-counter.ts         # callback que conta chamadas
│   ├── model.ts               # fábrica única do modelo (teste em tests/)
│   ├── tools.ts               # ferramentas LangChain sobre o service (teste em tests/)
│   ├── react.ts               # estratégia ReAct (teste em tests/)
│   ├── plan-execute.ts    # grafo planner/executor/replanner (teste em tests/)
├── arena/
│   ├── index.ts               # CLI (borda)
│   ├── runner.ts              # laço da arena com dependências injetadas (teste em tests/arena/)
│   └── args.ts                # parse e validação das flags, puro (teste em tests/arena/)
├── seed.ts                    # existe
└── index.ts                   # inalterado
```

**Structure Decision**: projeto único, testes em `tests/`, espelhando `src/` (`tests/**/*.test.ts`, como o
`npm test` já espera).

## Complexity Tracking

Sem violações a justificar.
