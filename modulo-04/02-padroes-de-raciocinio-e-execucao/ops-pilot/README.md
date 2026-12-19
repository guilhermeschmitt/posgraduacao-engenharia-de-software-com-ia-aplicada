# OpsPilot

Copiloto de plantão que gerencia alertas e incidentes. As ações atingem apenas um banco SQLite
local e simulado.

## Instalação

```bash
npm install
```

Copie `.env.example` para `.env` e preencha `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` (um modelo
com suporte a tool calling). Só a arena precisa dessas variáveis.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run arena -- "<pedido>"` | roda as estratégias e imprime trace e métricas |
| `npm run seed` | grava 5 serviços e 6 alertas em `data/ops-pilot.sqlite`, para inspeção |
| `npm test` | testes sem rede e sem credenciais |
| `npm run typecheck` | verificação de tipos |

A arena aceita `--strategies react,plan-and-execute` (padrão: as duas) e `--max-iterations` de 1 a
50 (padrão: 8). Cada estratégia recebe uma base em memória recém-semeada; o arquivo do
`npm run seed` não é usado por ela.

## Estratégias

| Nome | Como funciona | Uma iteração |
| --- | --- | --- |
| `react` | raciocina, age e observa em um único agente | um turno do modelo |
| `plan-and-execute` | planeja, executa um passo por vez e revisa o plano | um passo (no máximo 8) |

Detalhes e cenários de validação em
[specs/001-reasoning-core/quickstart.md](specs/001-reasoning-core/quickstart.md).
