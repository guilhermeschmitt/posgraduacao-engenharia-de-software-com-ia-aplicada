# notas-api

## Stack
- Node 22 LTS, TypeScript ESM em modo strict.
- Zod valida na fronteira (HTTP/CLI).
- Testes com `node:test`, executados via `tsx`; typecheck via `tsc`.
- Sem framework HTTP: `node:http` de propósito.

## Comandos
- `npm run dev`: sobe a API em http://localhost:3000
- `npm run cli`: roda a CLI (`src/cli.ts`)
- `npm test`: roda os testes (`src/**/*.test.ts`)
- `npm run typecheck`: `tsc --noEmit`

## Estrutura
- `src/domain`: tipos + schemas zod, sem IO
- `src/store`: persistência SQLite (`node:sqlite`) atrás de interface
- `src/service`: regras de negócio
- `src/http`: borda HTTP
- `src/cli.ts`: borda CLI
- `specs/`: artefatos do spec-driven

## Convenções
- Camadas não pulam: http/cli -> service -> store.
- Toda entrada externa é validada com zod.
- Erros de domínio são classes, traduzidas na borda.
- Lógica nova nasce com teste.
- `typecheck` e `test` sempre verdes.
- Nunca comitar segredos (secrets) nem ler `.env`.

## Fluxo de trabalho
- `/especificar` -> `/planejar` -> `/tarefas` -> `/implementar`
- Revisão humana entre as fases: pare e aguarde aprovação antes de seguir.
- Artefatos de cada fase ficam em `specs/`.
