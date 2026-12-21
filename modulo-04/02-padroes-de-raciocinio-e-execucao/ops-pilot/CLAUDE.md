# OpsPilot

Copiloto de plantão que gerencia alertas e incidentes de produção. A API é um agente LangChain/LangGraph sobre o OpenRouter.

## Stack

- Node.js 22 LTS
- TypeScript ESM com `strict: true`
- `zod` na fronteira (HTTP/CLI) para validar entrada e saída
- Testes com `node:test` via `tsx`
- Express, com SQLite (`sqlite3` + Sequelize) como banco
- Variáveis de ambiente pelo suporte nativo do Node (`--env-file-if-exists`), sem `dotenv`

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | executa `src/index.ts` |
| `npm run arena` | executa `src/arena/index.ts` |
| `npm run bench` | executa `src/bench.ts` |
| `npm run serve` | sobe a API (`POST /chat`) em `src/http/main.ts` |
| `npm test` | roda `tests/**/*.test.ts` |
| `npm run typecheck` | `tsc --noEmit` |

## Convenções

- Camadas MVC: Model, Service, Controller
- Toda entrada externa é validada com `zod`
- Erros de domínio são classes, traduzidas para a resposta na borda
- Lógica nova nasce com teste
- `npm run typecheck` e `npm test` sempre verdes
- Sempre usar funções puras; efeitos colaterais (I/O, banco, LLM) ficam isolados nas bordas
- Nunca commitar secrets e nunca ler `.env` (as variáveis esperadas estão em `.env.example`)

## Fluxo

Spec-driven com o Spec Kit, nesta ordem:

1. `/speckit-specify`
2. `/speckit-plan`
3. `/speckit-tasks`
4. `/speckit-implement`

Specs ficam em `specs/` e são versionadas no git. Não implementar funcionalidade sem spec.
