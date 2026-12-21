# Data Model: Endpoint HTTP de chat

Sem persistência nova. Tipos de fronteira (zod); `RunResult`, `TraceEvent` e `Metrics` já existem em `src/agents/types.ts`.

## ChatRequest
| Campo | Tipo | Regra |
| --- | --- | --- |
| message | string | obrigatório, `trim()`, mínimo 1 |
| strategy | string | opcional, padrão `react`; sem normalização de caixa |
| reflect | boolean | opcional, padrão `false` |

Campos extras são ignorados.

## ChatResponse
`{ answer: string, trace: TraceEvent[], metrics: { llmCalls: number, latencyMs: number } }`.
`reflection` (se presente em `RunResult`) não faz parte do contrato.

## StrategyRegistry
- `names(): string[]`
- `resolve(name: string, reflect: boolean): ReasoningStrategy` — lança `UnknownStrategyError { name, available }`.

## Erros
| Classe | Status | Corpo |
| --- | --- | --- |
| ZodError (corpo) | 400 | `{ issues }` |
| UnknownStrategyError | 422 | `{ error, available }` |
| ChatTimeoutError | 504 | `{ error }` |
| outros | 500 | `{ error: 'internal error' }` |
