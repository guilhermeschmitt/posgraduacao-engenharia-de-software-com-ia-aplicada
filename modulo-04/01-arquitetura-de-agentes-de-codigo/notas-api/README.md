# notas-api

API e CLI para gerenciar tarefas, em Node.js com TypeScript. As duas operam sobre a mesma lista, gravada em um banco SQLite local.

## Tecnologias

- [Node.js](https://nodejs.org/) com ES Modules (`"type": "module"`)
- [TypeScript](https://www.typescriptlang.org/) em modo `strict`
- [tsx](https://tsx.is/) para executar TypeScript sem build prévio
- [Zod](https://zod.dev/) para validação de dados
- [node:sqlite](https://nodejs.org/api/sqlite.html) para persistência
- [node:http](https://nodejs.org/api/http.html), sem framework
- [node:test](https://nodejs.org/api/test.html), o test runner nativo do Node.js

## Pré-requisitos

- Node.js 22.13 ou superior
- npm

No Node 22, o `node:sqlite` ainda é experimental e escreve um `ExperimentalWarning` na saída de erro, mesmo quando o comando dá certo. Use o código de saída para saber se houve falha.

## Como inicializar

```bash
cd notas-api
npm install
```

## Como executar

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe a API em `http://127.0.0.1:3000` |
| `npm run cli -- <comando>` | Executa a CLI |
| `npm test` | Roda os testes |
| `npm run typecheck` | Verifica os tipos sem gerar arquivos |

## Configuração

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `NOTAS_DB_PATH` | `data/notas.db`, na raiz do projeto | Arquivo do banco. Não pode ser vazio. |
| `PORT` | `3000` | Porta da API, de 0 a 65535 (0 escolhe uma porta livre). |

As variáveis são lidas do ambiente; arquivos `.env` não são carregados. HTTP e CLI precisam do mesmo `NOTAS_DB_PATH` para enxergar a mesma lista.

> **Projeto em pasta sincronizada (OneDrive e similares):** a sincronização pode travar o banco, criar cópias de conflito ou restaurar uma versão antiga. Nesse caso, aponte `NOTAS_DB_PATH` para fora da pasta sincronizada.
>
> ```powershell
> # PowerShell
> $env:NOTAS_DB_PATH = "$env:USERPROFILE\.notas-api\notas.db"
> ```
>
> ```bash
> # bash
> export NOTAS_DB_PATH="$HOME/.notas-api/notas.db"
> ```

Um arquivo de banco apagado ou zerado é tratado como primeiro uso, e a lista aparece vazia.

## CLI

```bash
npm run cli -- add "Comprar café"
npm run cli -- list
npm run cli -- list --filter open    # all (padrão), open ou done
npm run cli -- done 1
npm run cli -- rm 1
```

- Título com espaços precisa de aspas.
- Título começando com `-`: `npm run cli -- add -- "-título"`.

| Código de saída | Significado |
| --- | --- |
| 0 | Sucesso |
| 1 | Tarefa não encontrada |
| 2 | Entrada inválida |
| 3 | Falha de armazenamento ou erro não previsto |

## API HTTP

A API escuta apenas em `127.0.0.1`, pois não há autenticação.

| Rota | Entrada | Sucesso |
| --- | --- | --- |
| `POST /tasks` | corpo `{"title": "..."}`, com `Content-Type: application/json` | `201` e a tarefa |
| `GET /tasks?filter=all\|open\|done` | `filter` opcional (padrão `all`) | `200` e `{"tasks": [...]}` |
| `PATCH /tasks/:id/complete` | sem corpo | `200` e a tarefa |
| `DELETE /tasks/:id` | sem corpo | `204` |

Exemplos em bash (no PowerShell, a sintaxe de aspas é diferente):

```bash
curl -X POST http://127.0.0.1:3000/tasks -H 'Content-Type: application/json' -d '{"title":"Comprar leite"}'
curl 'http://127.0.0.1:3000/tasks?filter=open'
curl -X PATCH http://127.0.0.1:3000/tasks/1/complete
curl -X DELETE http://127.0.0.1:3000/tasks/1
```

Uma tarefa tem este formato; `completedAt` só existe quando `status` é `done`:

```json
{
  "id": 1,
  "title": "Comprar leite",
  "status": "done",
  "createdAt": "2026-01-01T12:00:00.000Z",
  "completedAt": "2026-01-02T08:30:00.000Z"
}
```

O título tem de 1 a 200 caracteres, sem contar espaços nas pontas.

### Erros

```json
{ "error": { "code": "TASK_NOT_FOUND", "message": "tarefa 7 não encontrada" } }
```

| Status | `code` | Causa |
| --- | --- | --- |
| 400 | `INVALID_INPUT` | JSON, título, filtro, id ou parâmetro inválido |
| 404 | `TASK_NOT_FOUND` | Id inexistente ou já removido |
| 404 | `ROUTE_NOT_FOUND` | Rota desconhecida |
| 405 | `METHOD_NOT_ALLOWED` | Método errado; o header `Allow` lista os aceitos |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima de 16 KiB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `POST` sem `Content-Type: application/json` |
| 503 | `STORAGE_UNAVAILABLE` | Banco ilegível, ocupado ou indisponível |
| 500 | `INTERNAL` | Erro não previsto |

## Hook de pre-commit

O [.githooks/pre-commit](.githooks/pre-commit) roda `npm run typecheck` e `npm test` antes de cada commit que altera o `notas-api`. Se um dos dois falhar, o commit é cancelado. Commits que não tocam no projeto passam direto.

A ativação é local, então rode uma vez em cada clone, dentro de `notas-api` (bash ou PowerShell):

```bash
git config core.hooksPath "$(git rev-parse --show-prefix).githooks"
```

- O `core.hooksPath` vale para o repositório inteiro e substitui a pasta `.git/hooks`.
- É preciso ter as dependências instaladas (`npm install`).
- Os comandos verificam os arquivos como estão no disco, inclusive mudanças fora do stage.

## Estrutura do projeto

```text
notas-api/
├── src/
│   ├── domain/        # tipos, schemas zod e erros, sem IO
│   ├── store/         # persistência SQLite atrás de interface
│   ├── service/       # regras de negócio
│   ├── http/          # borda HTTP
│   ├── bootstrap.ts   # monta store e service para as duas bordas
│   ├── config.ts      # variáveis de ambiente
│   ├── cli.ts         # borda CLI
│   └── index.ts       # entrada da API
├── specs/             # artefatos do spec-driven
├── package.json
└── tsconfig.json
```

## Convenções

- Dependências fluem de `http`/`cli` para `service` e daí para `store`.
- Toda entrada externa é validada com zod.
- Testes usam o sufixo `.test.ts` e ficam ao lado do código.
- Por usar `moduleResolution: NodeNext`, imports relativos precisam da extensão `.js`, mesmo apontando para um arquivo `.ts`.
- Arquivos `.env`, `.env.*` e a pasta `data/` estão no `.gitignore`. Não versione credenciais.
