# Contrato: ReasoningStrategy

```ts
interface ReasoningStrategy {
  readonly name: string; // 'react' | 'plan-and-execute'
  run(input: string): Promise<{ answer: string; trace: TraceEvent[]; metrics: Metrics }>;
}
```

Cada estratégia é criada por uma fábrica que recebe `{ model, tools, maxIterations }`.

## Garantias

- O último evento do trace é `answer`, com o mesmo texto de `answer`.
- Toda `action` executada tem uma `observation` correspondente, na mesma ordem.
- Ao atingir o limite, `run` resolve (não rejeita), com trace parcial e uma resposta que declara a
  interrupção.
- `run` rejeita somente em falha de infraestrutura (provedor do modelo, banco).
- `llmCalls` e `latencyMs` valem para uma única execução.

## Iteração

| Estratégia | 1 iteração | Teto |
| --- | --- | --- |
| `react` | um turno do modelo | `maxIterations` |
| `plan-and-execute` | um passo executado (até 3 turnos internos) | `min(maxIterations, 8)` |

## Eventos da plan-and-execute

`plan` (planner) → para cada passo: eventos do executor (`thought`, `action`, `observation`) e
então `critique` com `plan` atualizado (replanner) → `answer`.
