# Data Model

## Persistidos (SQLite)

| Entidade | Campos | Regras |
| --- | --- | --- |
| Service | `id`, `name` | `name` único e obrigatório |
| Alert | `id`, `serviceId`, `title`, `severity`, `status` | `status`: `firing` \| `resolved` |
| Incident | `id`, `serviceId`, `title`, `severity`, `status` | `status`: `open` \| `resolved`, inicia `open` |

`severity`: `low` | `medium` | `high` | `critical`. Alert e Incident pertencem a um Service.

**Transição**: Incident `open` → `resolved`. Sem volta. Resolver um incidente já resolvido ou
inexistente é erro e não altera nada.

**Seed**: 5 serviços, 6 alertas (3 `firing`, 3 `resolved`), 0 incidentes; recria o schema.

## Em memória (não persistidos)

| Tipo | Campos |
| --- | --- |
| TraceEvent `thought` \| `critique` \| `answer` | `content` |
| TraceEvent `plan` | `steps: string[]` |
| TraceEvent `action` | `tool`, `args` |
| TraceEvent `observation` | `tool`, `content` |
| Metrics | `llmCalls`, `latencyMs` |
| RunResult | `answer`, `trace: TraceEvent[]`, `metrics` |

## Estado do grafo plan-and-execute

`input`, `plan: string[]` (restante), `completed: { step, result }[]`, `response?`,
`trace` (acumulado por concatenação).
