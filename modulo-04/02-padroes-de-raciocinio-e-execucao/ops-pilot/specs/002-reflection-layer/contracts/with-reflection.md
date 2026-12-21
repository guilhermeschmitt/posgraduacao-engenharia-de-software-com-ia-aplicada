# Contrato: withReflection

```ts
type ReflectionOptions = { model: BaseChatModel; maxReflections?: number }; // padrão 2

function withReflection(strategy: ReasoningStrategy, options: ReflectionOptions): ReasoningStrategy;
// name === `reflect:${strategy.name}`
// run resolve com RunResult & { reflection: { approved: boolean; reflections: number } }
```

## Garantias

- Mesmo formato de `RunResult` da 001; `reflection` é um campo adicional opcional no tipo.
- `maxReflections` inválido (negativo, não inteiro) → `ReflectionConfigError` ao criar, sem chamar o modelo.
- A base roda no máximo `1 + maxReflections` vezes; o crítico, no máximo `1 + maxReflections` vezes.
- Todo resultado tem pelo menos um evento `critique` (de veredito ou de falha), exceto se a
  primeira execução da base rejeitar (o erro propaga, como na 001).
- O último evento do trace é `answer`, igual a `answer`.
- `metrics.llmCalls` é a soma exata das bases e do crítico; `latencyMs` cobre tudo.
- Aprovação: `reflection.approved === true` só se o último veredito aprovou.

## Entrada do crítico (resumo)

Pedido original, resposta e lista de `action`/`observation` da tentativa. Saída:
`{ approved: boolean, feedback: string }`.

## Pedido de regeneração (resumo)

```text
<pedido original>

Revisão (tentativa N reprovada)
Resposta anterior: ...
Feedback do crítico: ...
Já executado: <ações e observações>
Corrija a resposta; não repita ações com efeito já concluído.
```
