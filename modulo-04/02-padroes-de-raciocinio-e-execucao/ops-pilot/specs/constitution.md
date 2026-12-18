# Constitution - OpsPilot

Princípios não negociáveis que toda spec, plano, tarefa e código seguem.

1. Camadas MVC explícitas. Dependências fluem Controller -> Service -> Model.
2. Núcleo puro. Funções puras por padrão; efeitos colaterais (I/O, banco, LLM) ficam isolados nas bordas.
3. Validações na fronteira. Toda entrada externa (HTTP/CLI) e toda saída são validadas com zod; a entrada é validada antes de virar domínio.
4. Erros são de domínio. Falhas previsíveis viram classes de erro, traduzidas para a resposta na borda.
5. Teste é parte da tarefa. Nenhuma lógica nova entra sem teste. typecheck e test sempre verdes.
6. Segurança por padrão. Sem segredos no repo e sem leitura de `.env` (as variáveis esperadas ficam em `.env.example`). Ações destrutivas passam por guardrails (deny list), não pela confiança no modelo.
7. Spec antes de código. Nenhuma funcionalidade sem spec. O fluxo é specify -> plan -> tasks -> implement (Spec Kit), com revisão humana entre as fases e specs versionadas em `specs/`.
8. Pequeno e reversível. Cada tarefa cabe em um commit.

## Stack obrigatória

Node 22 LTS, TypeScript ESM strict, Express, SQLite (sqlite3 + Sequelize), LangChain/LangGraph sobre OpenRouter, zod, node:test via tsx, variáveis de ambiente com `--env-file-if-exists` (sem dotenv)
