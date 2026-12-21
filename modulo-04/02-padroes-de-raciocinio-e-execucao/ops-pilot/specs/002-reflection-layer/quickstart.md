# Quickstart: validar a camada Reflection

## Pré-requisitos

- `npm install`
- `.env` com `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` (ver `.env.example`); só a arena precisa dele.

## Sem rede

```bash
npm run typecheck
npm test     # inclui tests/agents/reflection.test.ts, tudo verde, sem credenciais
```

Casos cobertos pelos testes (modelo e base falsos): aprovação direta; reprovação seguida de
aprovação; reprovação até `maxReflections`; `maxReflections = 0`; opções inválidas; saída inválida
do crítico; soma de métricas; ordem do trace; feedback presente na regeneração.

## Com o modelo

| Cenário | Comando | Esperado |
| --- | --- | --- |
| História 1 | `npm run arena -- --strategies reflect:react "Quais alertas estão disparando?"` | trace da ReAct seguido de `[critique] reflexão: aprovada`; resposta igual à da base |
| História 2 | `npm run arena -- --strategies reflect:plan-and-execute "Abra um incidente para o alerta mais grave disparando"` | uma ou mais críticas; se reprovar, nova tentativa com a revisão; no máximo 3 críticas |
| História 3 | `npm run arena -- --strategies react,reflect:react "Qual o alerta mais grave disparando?"` | dois blocos; `llmCalls` de `reflect:react` ≥ o de `react` |
| Entrada inválida | `npm run arena -- --strategies reflect:foo "x"` | mensagem com os valores aceitos; saída 1 |

Contratos em [contracts/](./contracts/).
