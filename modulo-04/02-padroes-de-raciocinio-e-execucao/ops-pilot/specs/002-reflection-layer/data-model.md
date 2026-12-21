# Data Model: Camada Reflection

Sem entidades persistidas novas; tudo é em memória.

| Tipo | Campos | Regras |
| --- | --- | --- |
| `ReflectionOptions` | `model`, `maxReflections?` | `maxReflections`: inteiro ≥ 0, padrão 2; inválido → `ReflectionConfigError` na criação, antes de qualquer chamada |
| `Verdict` | `approved: boolean`, `feedback: string` | validado por zod; `feedback` pode ser vazio |
| `Attempt` | `result: RunResult`, `verdict?: Verdict` | uma por execução da base (original + regenerações) |
| `ReflectionInfo` | `approved: boolean`, `reflections: number` | `reflections` = regenerações feitas; presente apenas em resultados da camada |
| `RunResult` | `answer`, `trace`, `metrics`, `reflection?` | `reflection` é opcional; as estratégias da 001 não o preenchem |
| TraceEvent `critique` | `content` | formato `reflexão: aprovada|reprovada — <feedback>` ou `reflexão: falha do crítico — <motivo>` |

## Transições do ciclo

```text
executar base ─▶ criticar ─┬─ aprovada ─────────────────────────▶ entregar (approved: true)
        ▲                  ├─ reprovada, reflections < max ─▶ regenerar ─┘
        │                  ├─ reprovada, reflections = max ─▶ entregar (approved: false)
        └──────────────────┴─ falha do crítico/regeneração ──▶ entregar última resposta (approved: false)
```

## Métricas

`llmCalls = Σ bases.llmCalls + Σ chamadas do crítico`; `latencyMs` = tempo total da camada.
