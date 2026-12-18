# OpsPilot Constitution

Princípios não negociáveis que toda spec, plano, tarefa e código DEVEM seguir.

## Core Principles

### I. Camadas MVC Explícitas

As dependências DEVEM fluir Controller -> Service -> Model.

### II. Núcleo Puro

Funções DEVEM ser puras por padrão. Efeitos colaterais (I/O, banco, LLM) DEVEM ficar isolados
nas bordas.

### III. Validações na Fronteira

Toda entrada externa (HTTP/CLI) e toda saída DEVEM ser validadas com zod. A entrada DEVE ser
validada antes de virar domínio.

### IV. Erros São de Domínio

Falhas previsíveis DEVEM ser classes de erro, traduzidas para a resposta na borda.

### V. Teste É Parte da Tarefa

Nenhuma lógica nova entra sem teste. `npm run typecheck` e `npm test` DEVEM estar sempre verdes.

### VI. Segurança por Padrão

O repositório NÃO PODE conter segredos, e o arquivo `.env` NÃO PODE ser lido (as variáveis
esperadas ficam em `.env.example`). Ações destrutivas DEVEM passar por guardrails (deny list),
sem depender da confiança no modelo.

### VII. Spec Antes de Código

Nenhuma funcionalidade é implementada sem spec.

### VIII. Pequeno e Reversível

Cada tarefa DEVE caber em um commit.

## Stack Obrigatória

- Node.js 22 LTS
- TypeScript ESM com `strict: true`
- Express
- SQLite (`sqlite3` + Sequelize)
- LangChain/LangGraph sobre OpenRouter
- zod
- `node:test` via `tsx`
- Variáveis de ambiente com `--env-file-if-exists`, sem `dotenv`

## Fluxo de Desenvolvimento

O fluxo é spec-driven com o Spec Kit, nesta ordem: `/speckit-specify` -> `/speckit-plan` ->
`/speckit-tasks` -> `/speckit-implement`. DEVE haver revisão humana entre as fases. As specs
ficam em `specs/` e são versionadas no git.

## Governance

Esta constitution prevalece sobre as demais práticas do projeto.

- Emendas DEVEM passar por revisão humana e atualizar também `specs/constitution.md`.
- Versionamento semântico: MAJOR remove ou redefine princípios; MINOR adiciona princípio ou
  seção; PATCH esclarece a redação.
- Todo plano e toda revisão DEVEM verificar a conformidade com os princípios.

**Version**: 1.0.0 | **Ratified**: 2026-12-18 | **Last Amended**: 2026-12-18
