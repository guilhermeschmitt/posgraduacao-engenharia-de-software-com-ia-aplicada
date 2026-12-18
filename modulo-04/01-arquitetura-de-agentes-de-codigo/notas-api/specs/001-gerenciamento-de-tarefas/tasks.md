# Tarefas 001 - Gerenciamento de tarefas

Status: aguardando revisão humana
Spec: [spec.md](spec.md) · Plano: [plan.md](plan.md) · Constitution: [../constitution.md](../constitution.md)

Toda tarefa só está pronta com `npm test` e `npm run typecheck` verdes, além do critério próprio.
As decisões H1 a H6 do plano são assumidas conforme a coluna "Proposta".

- [X] 1. Domínio: schemas, tipos e erros, com ajuste do `tsconfig.json` e do `package.json`
  - Pronto quando: `src/domain/task.test.ts` passa cobrindo trim, título vazio, 200 vs 201 code points (com emoji), id mal formado, filtro padrão e filtro inválido; `src/domain/errors.ts` tem `InvalidInputError`, `TaskNotFoundError` e `StorageError`; `tsconfig.json` tem `"types": ["node"]` e `package.json` tem `engines.node >=22.13` (CA-2, 3, 4, 10)
  - Depende de: nenhuma

- [X] 2. Store: interface `TaskStore` e implementação SQLite das quatro operações
  - Pronto quando: `src/store/sqlite-task-store.test.ts` passa, em diretório temporário, cobrindo inserir, listar (filtros, ordem por `created_at` e `id`), concluir idempotente, remover, id não reutilizado e dados preservados após fechar e reabrir; `data/` está no `.gitignore`; o `CLAUDE.md` descreve `src/store` como SQLite (`node:sqlite`) atrás de interface (CA-16, 18)
  - Depende de: 1

- [X] 3. Store: armazenamento com problema e concorrência
  - Pronto quando: os testes do store passam cobrindo arquivo corrompido (bytes preservados), `user_version` incompatível (arquivo inalterado), linha inválida e lock além do `busy_timeout`, todos resultando em `StorageError`, e duas conexões no mesmo arquivo enxergando as escritas uma da outra
  - Depende de: 2

- [X] 4. Service: criar, listar, concluir e remover, com store e relógio injetados
  - Pronto quando: `src/service/task-service.test.ts` passa com relógio fixo, cobrindo criação, títulos duplicados, filtros, ordenação e desempate, lista vazia, conclusão idempotente com data original e `TaskNotFoundError` em concluir e remover (CA-1, 5 a 9, 11 a 15)
  - Depende de: 2

- [X] 5. Composição: `src/config.ts` e `src/bootstrap.ts`
  - Pronto quando: testes passam cobrindo `NOTAS_DB_PATH` (padrão `data/notas.db` resolvido pelo caminho do módulo, sobrescrita, vazio rejeitado), `PORT` (padrão 3000, inválido rejeitado) e a montagem de store + service criando diretório e banco no primeiro uso
  - Depende de: 3, 4

- [X] 6. HTTP: `createServer` com `POST /tasks`, `GET /tasks` e tradução de erros
  - Pronto quando: `src/http/server.test.ts` passa (porta 0, `fetch`) cobrindo 201, 200 com filtros, 400 (JSON malformado, título inválido, campo extra, filtro inválido ou repetido, parâmetro desconhecido), 413, 415, 503 e 500 sem expor caminho nem stack, e 404 `ROUTE_NOT_FOUND`; entrada inválida não cria tarefa (CA-3, 10, 19)
  - Depende de: 4

- [X] 7. HTTP: `PATCH /tasks/:id/complete`, `DELETE /tasks/:id` e método não permitido
  - Pronto quando: os testes HTTP passam cobrindo 200 na conclusão (inclusive repetida), 204 na remoção, 400 para id mal formado, 404 `TASK_NOT_FOUND` e 405 com header `Allow` (CA-13, 15, 19)
  - Depende de: 6

- [X] 8. HTTP: entrada `src/index.ts` para o `npm run dev`
  - Pronto quando: um teste sobe `src/index.ts` em subprocesso, com banco temporário, e recebe 200 em `GET /tasks` em `127.0.0.1`; outro confirma que falha ao abrir o banco encerra o processo com mensagem e exit 3
  - Depende de: 5, 7

- [X] 9. CLI: `run(argv, deps)` com `add` e `list`, execução como script e exit codes
  - Pronto quando: `src/cli.test.ts` passa cobrindo o formato das linhas, `--filter`, `Nenhuma tarefa.`, escape de caracteres de controle no título, título começando com `-` após `--`, exit 2 para entrada inválida (sem efeito nos dados) e exit 3 para `StorageError`, com mensagens `erro: ...` no stderr e sem stack (CA-3, 10, 20)
  - Depende de: 5

- [X] 10. CLI: comandos `done` e `rm`
  - Pronto quando: os testes da CLI passam cobrindo a linha com `[x]` e `concluída <data>`, `Tarefa N removida.`, exit 1 para tarefa não encontrada e exit 2 para id mal formado ou argumento faltando ou sobrando (CA-11 a 15, 20)
  - Depende de: 9

- [X] 11. Testes ponta a ponta entre CLI e HTTP
  - Pronto quando: um teste com subprocessos e banco temporário compartilhado passa, provando criar, concluir e remover em uma borda e ver na outra, estado preservado após reiniciar o servidor e vários `add` simultâneos sem perda (CA-17, 18, 20)
  - Depende de: 8, 10

- [X] 12. README e verificação em Node 22
  - Pronto quando: o `README.md` documenta comandos da CLI, rotas e variáveis de ambiente, sem o status "esqueleto", e recomenda `NOTAS_DB_PATH` fora do OneDrive (R1); `npm test` e `npm run typecheck` passam em Node 22 (R2)
  - Depende de: 11
