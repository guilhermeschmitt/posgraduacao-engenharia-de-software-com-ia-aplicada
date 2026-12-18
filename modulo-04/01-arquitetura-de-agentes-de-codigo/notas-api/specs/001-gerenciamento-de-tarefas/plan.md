# Plano 001 - Gerenciamento de tarefas

Status: aguardando revisão humana
Spec: [spec.md](spec.md) · Constitution: [../constitution.md](../constitution.md)

## 0. Ponto de partida

- `src/` não existe: há só configuração (`package.json`, `tsconfig.json`), dependências instaladas e documentação. Tudo abaixo é código novo.
- **O `typecheck` falharia com o `tsconfig.json` atual.** O TypeScript 7 instalado não carrega `@types/node` por padrão (`Cannot find name 'process'` / `'node:sqlite'`). Correção verificada: adicionar `"types": ["node"]` em `compilerOptions`.
- A máquina de desenvolvimento tem Node 24.20.0; a constitution exige Node 22.

## 1. Arquitetura

```text
src/http  ─┐
           ├─> src/service ─> src/store (interface) ─> SQLite
src/cli.ts ┘         │
                     └─> src/domain (tipos, schemas, erros; sem IO)
```

### Arquivos criados

| Arquivo | Responsabilidade |
| --- | --- |
| `src/domain/task.ts` | Tipos e schemas zod |
| `src/domain/errors.ts` | Classes de erro de domínio |
| `src/store/task-store.ts` | Interface `TaskStore` |
| `src/store/sqlite-task-store.ts` | Implementação com `node:sqlite` |
| `src/service/task-service.ts` | Regras: criar, listar, concluir, remover. Recebe store e relógio por injeção |
| `src/config.ts` | Lê e valida `NOTAS_DB_PATH` e `PORT` |
| `src/bootstrap.ts` | Raiz de composição: monta store + service para as duas bordas |
| `src/http/server.ts` | `createServer(service)`: roteamento e leitura do corpo |
| `src/http/errors.ts` | Erro (domínio ou protocolo) -> status e corpo |
| `src/index.ts` | Entrada do `npm run dev`: compõe e faz `listen` |
| `src/cli.ts` | Borda CLI: `run(argv, deps)` testável + execução como script |
| `src/**/*.test.ts` | Testes ao lado do código |

`bootstrap.ts` é o único ponto fora do store que conhece a implementação concreta. `http/` e `cli.ts` chamam somente o service.

### Arquivos alterados

| Arquivo | Mudança |
| --- | --- |
| `tsconfig.json` | `"types": ["node"]` |
| `package.json` | `"engines": { "node": ">=22.13" }` |
| `.gitignore` | `data/` |
| `CLAUDE.md` | `src/store`: de "in-memory atrás de interface" para "SQLite (`node:sqlite`) atrás de interface" (QA-1) |
| `README.md` | Comandos da CLI, rotas, variáveis de ambiente; remover o status "esqueleto" |

Nenhuma dependência nova.

## 2. Modelo de dados

### Domínio (`src/domain/task.ts`)

```ts
import { z } from "zod";

export const TaskTitleSchema = z
  .string()
  .trim()                                                   // RF-4
  .min(1)                                                   // RF-5
  .refine((t) => [...t].length <= 200, "título: máximo de 200 caracteres");

export const TaskIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

// ids que chegam como texto (URL, argv): só dígitos, sem zero à esquerda
export const TaskIdParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(TaskIdSchema);

export const TaskFilterSchema = z.enum(["all", "open", "done"]).default("all"); // RF-7, RF-8

export const CreateTaskInputSchema = z.strictObject({ title: TaskTitleSchema });

const base = { id: TaskIdSchema, title: TaskTitleSchema, createdAt: z.iso.datetime() };

export const TaskSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...base, status: z.literal("open") }),
  z.strictObject({ ...base, status: z.literal("done"), completedAt: z.iso.datetime() }),
]);

export type Task = z.infer<typeof TaskSchema>;
export type TaskFilter = z.infer<typeof TaskFilterSchema>;
```

`completedAt` só existe em tarefa `done` (RF-1, RF-3): o tipo impede o estado inconsistente.

### Erros (`src/domain/errors.ts`)

| Classe | Quando | HTTP | Saída da CLI |
| --- | --- | --- | --- |
| `InvalidInputError` | Falha de validação zod ou de parsing | 400 | 2 |
| `TaskNotFoundError` | Id válido que não existe | 404 | 1 |
| `StorageError` | Banco ilegível, ocupado, indisponível ou com linha inválida | 503 | 3 |

Um id mal formado (`abc`, `0`, `-1`) é **entrada inválida**, não "não encontrada".

### Interface do store

```ts
export interface TaskStore {
  insert(title: string, createdAt: string): Task;
  list(filter: TaskFilter): Task[];                                   // created_at, id
  complete(id: number, completedAt: string): Task | undefined;        // idempotente
  remove(id: number): boolean;
  close(): void;
}
```

A interface é síncrona, como o `node:sqlite`.

### Esquema SQLite

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,   -- nunca reutiliza id (RF-2)
  title        TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('open','done')),
  created_at   TEXT NOT NULL,                        -- ISO 8601 UTC
  completed_at TEXT,
  CHECK ((status = 'done') = (completed_at IS NOT NULL))
);
PRAGMA user_version = 1;
```

- Abertura: `PRAGMA busy_timeout = 5000`; journal padrão (sem WAL).
- `user_version` diferente de 0 ou 1 -> `StorageError`, sem alterar o arquivo.
- `complete`: `UPDATE ... WHERE id = ? AND status = 'open'` seguido de `SELECT`. Uma tarefa já `done` não é tocada (RF-11).
- Toda linha lida passa por `TaskSchema`; linha inválida -> `StorageError`.
- Todos os comandos usam parâmetros (`?`), nunca concatenação.

## 3. Contratos

### HTTP

Escuta em `127.0.0.1:3000` (`PORT` opcional). Respostas em `application/json; charset=utf-8`.

| Rota | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| `POST /tasks` | corpo `{"title": "..."}` | `201` + `Task` | 400, 413, 415, 503 |
| `GET /tasks?filter=all\|open\|done` | `filter` opcional | `200` + `{"tasks": Task[]}` | 400, 503 |
| `PATCH /tasks/:id/complete` | sem corpo | `200` + `Task` | 400, 404, 503 |
| `DELETE /tasks/:id` | sem corpo | `204` sem corpo | 400, 404, 503 |

Corpo de erro:

```json
{ "error": { "code": "INVALID_INPUT", "message": "título: mínimo de 1 caractere" } }
```

| Status | `code` | Causa |
| --- | --- | --- |
| 400 | `INVALID_INPUT` | JSON malformado, título inválido, campo extra, filtro inválido ou repetido, parâmetro desconhecido, id mal formado |
| 404 | `TASK_NOT_FOUND` | Id inexistente ou já removido |
| 404 | `ROUTE_NOT_FOUND` | Rota desconhecida |
| 405 | `METHOD_NOT_ALLOWED` | Método errado em rota conhecida (com header `Allow`) |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima de 16 KiB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `POST` sem `Content-Type: application/json` |
| 503 | `STORAGE_UNAVAILABLE` | `StorageError` |
| 500 | `INTERNAL` | Erro não previsto; detalhe só no log |

Mensagens de 500 e 503 não expõem caminho de arquivo nem stack.

### CLI

```text
npm run cli -- add "<título>"
npm run cli -- list [--filter all|open|done]
npm run cli -- done <id>
npm run cli -- rm <id>
```

Parsing com `node:util` `parseArgs` em modo strict; o resultado passa pelos mesmos schemas do HTTP.

| Comando | stdout no sucesso (exit 0) |
| --- | --- |
| `add` | `3  [ ]  Comprar café  (criada 2026-12-18T12:00:00.000Z)` |
| `list` | uma linha por tarefa; sem resultados, `Nenhuma tarefa.` |
| `done` | a linha da tarefa, com `[x]` e `concluída <data>` |
| `rm` | `Tarefa 3 removida.` |

Erros vão para stderr como `erro: <mensagem>`, sem stack:

| Exit | Causa |
| --- | --- |
| 1 | Tarefa não encontrada |
| 2 | Entrada inválida: comando ou opção desconhecida, argumento faltando ou sobrando, título, filtro ou id inválido |
| 3 | Armazenamento ou erro não previsto |

- Título com espaços precisa de aspas; `add comprar café` é rejeitado (argumento sobrando).
- Título começando com `-`: `add -- "-título"`.
- Na exibição, quebras de linha e caracteres de controle do título são escapados, para manter uma tarefa por linha e evitar sequências de terminal. O dado armazenado não muda.

## 4. Decisões e trade-offs

### D1. Persistência: SQLite via `node:sqlite` (QA-1)

| Opção | A favor | Contra |
| --- | --- | --- |
| **`node:sqlite` (proposta)** | Nativo, transações, lock entre processos, `AUTOINCREMENT` | Experimental no Node 22 (emite `ExperimentalWarning` no stderr) |
| Arquivo JSON | Legível, sem API experimental | Exige escrever lock, tratamento de lock órfão, rename atômico e contador de ids |
| Pacote externo (`better-sqlite3`) | API estável | Dependência com binário nativo |

Sem flag a partir do Node 22.13, daí o `engines`. O aviso experimental aparece no stderr inclusive em comandos bem-sucedidos; CA-20 continua atendido, pois se baseia no código de saída. Não é suprimido.

### D2. Concorrência: suportada (QA-2)

Servidor e CLI podem escrever ao mesmo tempo. Cada operação é um comando atômico do SQLite (ou uma escrita seguida de leitura que tolera corrida); o `busy_timeout` espera o lock por até 5 s e depois falha com `StorageError`. Como a API é síncrona, essa espera bloqueia o servidor; aceitável para uso local.

### D3. Armazenamento com problema (QA-3)

| Situação | Comportamento |
| --- | --- |
| Arquivo não existe | Primeiro uso: cria diretório e banco vazios |
| Arquivo não é um banco, esquema incompatível ou sem permissão | `StorageError`; o arquivo não é sobrescrito |
| Falha ao abrir na subida do servidor | Processo termina com mensagem e exit 3 |
| Falha durante uma requisição | 503 |
| Lock além de 5 s | 503 / exit 3 |

Limite: arquivo **apagado** ou **truncado para 0 bytes** é indistinguível do primeiro uso e aparece como lista vazia (verificado: o SQLite abre um arquivo vazio sem erro).

### D4. Localização dos dados

`data/notas.db` na raiz do projeto, resolvido a partir do caminho do módulo e não do diretório atual, para HTTP e CLI abrirem sempre a mesma lista (RF-14). `NOTAS_DB_PATH` sobrescreve (usado nos testes); vazio é rejeitado. Só `process.env` é lido, nunca `.env`.

### D5. Demais escolhas

- **Id inteiro sequencial** em vez de UUID: fácil de digitar na CLI. É previsível, o que não importa sem usuários.
- **`PATCH` para concluir** e `Content-Type` obrigatório no `POST`: sem autenticação, isso faz o navegador exigir preflight, que o servidor não autoriza, e impede que uma página qualquer altere as tarefas locais.
- **Bind em `127.0.0.1`**: não há autenticação, então a API não fica exposta na rede.
- **200 caracteres = 200 code points**: um emoji simples conta 1. `.max(200)` do zod contaria unidades UTF-16.
- **Validação nas bordas, schemas no domínio**: o service recebe valores já validados; as regras não se duplicam (RF-13).

## 5. Estratégia de testes (`node:test`)

Cada teste com banco usa um diretório temporário próprio, removido ao final; nenhum toca em `data/`.

| Alvo | O que cobre | CAs |
| --- | --- | --- |
| `domain` | Trim, vazio, 200 vs 201, emoji, id mal formado, filtro padrão e inválido | 2, 3, 4, 10 |
| `service` (relógio fixo) | Criação, duplicadas, filtros, ordenação e desempate, idempotência, não encontrada | 1, 5, 6-9, 11-15 |
| `store` | Id não reutilizado; dados após fechar e reabrir; duas conexões no mesmo arquivo; arquivo corrompido (bytes preservados); esquema incompatível; linha inválida; lock ocupado | 16, 18 |
| `http` (porta 0, `fetch`) | Cada rota, cada status de erro, entrada inválida sem efeito | 3, 10, 13, 15, 19 |
| `cli` (`run()` com saídas capturadas) | Cada comando, mensagens, exit codes | 20 |
| Ponta a ponta (subprocesso da CLI + servidor) | Escrita em uma borda vista na outra; reinício; vários `add` simultâneos sem perda | 17, 18, 20 |

Os testes de subprocesso são os mais lentos; ficam restritos ao que só eles provam.

## 6. Riscos e decisões humanas

### Decisões pendentes

| # | Decisão | Proposta |
| --- | --- | --- |
| H1 | Persistência (QA-1): aceitar API experimental? | `node:sqlite` (D1) |
| H2 | Concorrência (QA-2): suportar ou declarar não suportada? | Suportar (D2) |
| H3 | Arquivo apagado ou zerado aparecer como lista vazia (QA-3) | Aceitar o limite (D3) |
| H4 | "200 caracteres" conta o quê? A spec não define | Code points |
| H5 | Saída da CLI: texto legível ou JSON? A spec não define | Texto |
| H6 | Campos extras no corpo e parâmetros desconhecidos: rejeitar ou ignorar? | Rejeitar |

### Riscos

- **R1. OneDrive.** O projeto está numa pasta sincronizada. A sincronização pode travar o arquivo do banco, criar cópias de conflito ou restaurar uma versão antiga. Mitigação: apontar `NOTAS_DB_PATH` para fora do OneDrive; mudar o padrão para o diretório do usuário é a alternativa, se preferir.
- **R2. Node 22 não testado localmente.** A máquina tem Node 24. Antes de dar a feature por concluída, rodar `npm test` em Node 22.
- **R3. `node:sqlite` experimental.** A API pode mudar entre versões; o uso fica isolado em `sqlite-task-store.ts`.
- **R4. Interface síncrona.** Trocar por um banco remoto exigiria tornar `TaskStore` e o service assíncronos.
