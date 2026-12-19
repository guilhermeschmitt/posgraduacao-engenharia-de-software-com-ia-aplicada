# Research: Núcleo de Raciocínio

## Agente ReAct

- **Decisão**: `createAgent` do pacote `langchain` (1.6.13).
- **Motivo**: sucessor de `createReactAgent`, que está deprecated; continua sendo um agente ReAct
  pré-construído, executado sobre o LangGraph.
- **Alternativa**: `createReactAgent` de `@langchain/langgraph/prebuilt`, o pedido original;
  substituído por decisão do usuário em 2026-12-19.

## Limite de iterações na ReAct

- **Decisão**: `modelCallLimitMiddleware({ runLimit: maxIterations, exitBehavior: 'end' })`, com
  `recursionLimit = 4 × maxIterations + 10`.
- **Motivo**: verificado com modelo falso em 2026-12-19: o middleware permite exatamente N chamadas
  e encerra sem exceção. Sem `recursionLimit`, o padrão estoura antes (6 chamadas com limite 50).
- **Interrupção**: o middleware acrescenta uma `AIMessage` própria, em inglês. Ela é detectada por
  haver mais `AIMessage` do que o limite, e trocada pela resposta de interrupção.
- **Alternativa**: só `recursionLimit` e capturar `GraphRecursionError`: depende do número de nós
  internos do grafo.

## Contagem de chamadas ao modelo

- **Decisão**: callback `handleChatModelStart`, um contador novo por execução, passado no `config`
  e propagado aos subgrafos.
- **Motivo**: conta planner, executor e replanner num só lugar. Verificado com o agente pré-construído.
- **Alternativa**: contar `AIMessage`: ignora planner e replanner.
- **Ressalva**: novas tentativas internas do cliente HTTP não contam como chamadas separadas.

## Plan-and-execute

- **Decisão**: `StateGraph` com `planner → executor → replanner → (executor | fim)`. O executor é
  um `createAgent` por passo, com no máximo 3 turnos (mesmo middleware). Planner e replanner usam
  `withStructuredOutput(schema, { method: 'functionCalling' })`.
- **Motivo**: um passo pode exigir consultar e depois agir; function calling é o método com suporte
  mais amplo entre os modelos do OpenRouter.
- **Alternativas**: executor com uma única chamada (não encadeia ferramentas); `jsonSchema` (nem
  todo modelo aceita).
- **Prompts**: planner e replanner recebem a lista de ferramentas, e o replanner recebe as ações
  executadas. Sem isso, o modelo real afirmou uma ação não feita e negou uma ferramenta existente.
- **Passos**: executa `min(maxIterations, 8)`. Se sobrar plano, a resposta é composta por função
  pura, sem chamada extra, listando o que ficou pendente.

## Ferramentas e erros

- **Decisão**: `tool()` com schema zod; erros de domínio viram texto `Error: ...` na observação.
- **Motivo**: o modelo pode corrigir e tentar de novo. Argumentos fora do schema já voltam como
  observação no `createAgent`, assim como exceções da ferramenta (verificado).

## Modelo

- **Decisão**: `ChatOpenAI` com `configuration.baseURL = https://openrouter.ai/api/v1`,
  `temperature: 0`, criado só em `model.ts` a partir do ambiente validado por zod.
- **Alternativa**: cliente próprio do OpenRouter: dependência nova sem ganho.

## Store

- **Decisão**: Sequelize sobre SQLite, `:memory:` por execução (já implementado em `models/`).
- **Motivo**: isola as estratégias na arena e deixa os testes determinísticos.

## Argumentos da arena

- **Decisão**: `node:util` `parseArgs` mais zod.
- **Alternativa**: biblioteca de CLI: desnecessária para duas flags.
