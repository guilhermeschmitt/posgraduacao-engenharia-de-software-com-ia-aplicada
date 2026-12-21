# Research: Endpoint HTTP de chat

## Nomes das estratégias
- **Decision**: registrar `react` e `plan-and-execute` (nomes já usados na arena e no bench).
- **Rationale**: consistência; a spec referia `plan-execute` por engano e foi corrigida.

## Registro
- **Decision**: `createStrategyRegistry({ factories, reflect })` puro; `resolve(name, reflect)` lança `UnknownStrategyError` (com `available`). `reflect` é uma função injetada (`s => withReflection(s, { model })`).
- **Rationale**: o núcleo não conhece modelo nem rede; testes passam fábricas fake.
- **Alternatives**: Map global mutável (estado compartilhado, difícil de testar).

## Estado entre requisições
- **Decision**: um banco em memória semeado na subida, compartilhado; estratégias criadas por requisição pelas fábricas.
- **Rationale**: copiloto de plantão deve ver incidentes abertos por chamadas anteriores; criar a estratégia por requisição evita estado interno compartilhado.
- **Alternatives**: banco novo por requisição (perderia o efeito das ações; é o modo da arena/bench, não de uma API).

## Timeout
- **Decision**: `Promise.race` entre `strategy.run` e um timer (`ChatTimeoutError`), com `clearTimeout` no `finally`; `timeoutMs` injetável (padrão 180 000).
- **Rationale**: cancelamento real está fora do escopo (spec); a execução ao fundo é descartada.
- **Alternatives**: AbortSignal — as estratégias não o aceitam hoje.

## Validação e erros
- **Decision**: `express.json()` + `safeParse`; falha → 400 `{ issues }` (`error.issues` do zod); JSON malformado capturado no middleware de erro → 400 com issue sintética; desconhecida → 422 `{ error, available }`; timeout → 504; resto → 500 `{ error: 'internal error' }`. `message` com `trim().min(1)`; objeto não estrito (campos extras ignorados); `strategy` sem normalização.
- **Alternatives**: `.strict()` — a spec manda tolerar campos extras.

## Testes
- **Decision**: `app.listen(0)` + `fetch`; estratégia fake determinística (resposta fixa) e uma fake que nunca resolve com `timeoutMs` pequeno; fake de `reflect` injetada que marca o trace.
- **Rationale**: sem dependência nova, sem rede externa (apenas loopback).
