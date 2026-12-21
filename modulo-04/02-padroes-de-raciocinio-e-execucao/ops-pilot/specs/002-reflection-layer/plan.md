# Implementation Plan: Camada Reflection

**Branch**: `002-reflection-layer` (diretório da feature; o trabalho está no branch git `modulo-04/aula-02`) | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Um decorador `withReflection(strategy, opts)` que devolve outra `ReasoningStrategy`: roda a base,
pede a um crítico (o mesmo modelo, saída estruturada `{approved, feedback}`) que confira a
resposta contra as observações do trace e, se reprovar, roda a base de novo com o feedback no
pedido, até aprovação ou `maxReflections` (padrão 2). Cada avaliação vira um evento `critique`; as
métricas somam base, crítico e regenerações. A arena ganha `reflect:react` e
`reflect:plan-and-execute`. Decisões em [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 7.1.2 (ESM, `strict`) sobre Node.js 22 LTS (herdado da 001).

**Primary Dependencies**: nenhuma nova. Usa `@langchain/core` (mensagens, `withStructuredOutput`),
`zod` 4.6.7 e o `LlmCounter` existente.

**Storage**: nenhum novo. A camada não toca o banco; as bases continuam usando as ferramentas.

**Testing**: `node:test` via `tsx`, sem rede, com `FakeModel` (tests/helpers) para o crítico e uma
estratégia base falsa roteirizada.

**Target Platform**: linha de comando (a arena), como na 001.

**Project Type**: biblioteca (núcleo de agentes) + CLI.

**Performance Goals**: nenhum; custo extra é medido e exibido, não limitado além de `maxReflections`.

**Constraints**: crítico no mesmo modelo, temperatura 0; `maxReflections` inteiro ≥ 0 (padrão 2),
no máximo 1 + `maxReflections` execuções da base e 1 + `maxReflections` críticas; o limite de
iterações vale por execução da base.

**Scale/Scope**: um arquivo novo de núcleo, ajustes pequenos em `types.ts`, `arena/args.ts` e
`arena/index.ts`.

## Constitution Check

| Princípio | Como o desenho atende | Status |
| --- | --- | --- |
| I. MVC | Sem rota nem banco novos; `arena/index.ts` (borda) monta as fábricas e chama `agents/` | OK |
| II. Núcleo puro | Montagem do prompt do crítico, do pedido de regeneração, formatação do evento `critique`, regra de parada e soma de métricas são funções puras; só a chamada ao modelo e o relógio ficam na borda do `run` | OK |
| III. Validação | Saída do crítico validada por zod; `maxReflections` validado por zod; nomes de estratégia validados na arena | OK |
| IV. Erros de domínio | `ReflectionConfigError` para opções inválidas; falha do crítico é degradada para evento, não exceção | OK |
| V. Testes | `tests/agents/reflection.test.ts` e ajustes em `tests/arena/args.test.ts`, sem rede | OK |
| VI. Segurança | Sem segredos; ferramentas continuam simuladas. Ver nota | OK |
| VII. Spec antes de código | Spec 002 existe e este plano a precede a implementação | OK |
| VIII. Pequeno e reversível | Tarefas por módulo, uma por commit | OK |

**Nota VI**: a regeneração reexecuta a base e pode repetir ações com efeito colateral
(`open_incident`, `resolve_incident`). Mitigação: o pedido de regeneração inclui as ações e
observações da tentativa anterior, e o prompt manda não repetir o que já foi feito. Como as
ferramentas são simuladas, nada atinge produção; antes de usar ferramentas reais será preciso um
guardrail (aprovação humana ou deny list).

**Reavaliação após o Phase 1**: sem mudanças; nenhum gate falhou.

## Project Structure

### Documentation (this feature)

```text
specs/002-reflection-layer/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
├── contracts/
│   ├── with-reflection.md
│   └── arena-cli.md
└── tasks.md          # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── agents/
│   ├── types.ts          # RunResult ganha `reflection?` (opcional, compatível)
│   └── reflection.ts     # NOVO: withReflection + funções puras + ReflectionConfigError
└── arena/
    ├── args.ts           # STRATEGY_NAMES inclui reflect:react e reflect:plan-and-execute
    └── index.ts          # fábricas das duas variantes

tests/
├── agents/reflection.test.ts   # NOVO
└── arena/args.test.ts          # casos novos
```

**Structure Decision**: estrutura única da 001. Um só módulo `reflection.ts`, porque a camada tem
uma responsabilidade; as funções puras são exportadas para teste direto.

## Complexity Tracking

Sem violações.
