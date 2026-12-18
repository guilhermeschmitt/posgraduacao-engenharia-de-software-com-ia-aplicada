import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { StorageError } from "../domain/errors.js";
import { TaskSchema, type Task, type TaskFilter } from "../domain/task.js";
import type { TaskStore } from "./task-store.js";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS tasks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT NOT NULL,
    status       TEXT NOT NULL CHECK (status IN ('open','done')),
    created_at   TEXT NOT NULL,
    completed_at TEXT,
    CHECK ((status = 'done') = (completed_at IS NOT NULL))
  );
  PRAGMA user_version = 1;
`;

const COLUMNS = "id, title, status, created_at, completed_at";

/** Traduz qualquer falha do SQLite, ou linha inválida, em erro de domínio. */
function guard<T>(operation: () => T): T {
  try {
    return operation();
  } catch (cause) {
    if (cause instanceof StorageError) throw cause;
    throw new StorageError("armazenamento indisponível ou inválido", { cause });
  }
}

function userVersion(db: DatabaseSync): unknown {
  return db.prepare("PRAGMA user_version").get()?.["user_version"];
}

/** Cria o esquema em um banco vazio. Qualquer outro conteúdo desconhecido é preservado. */
function migrate(db: DatabaseSync): void {
  if (userVersion(db) === 1) return;
  // Relê sob lock de escrita: outro processo pode estar inicializando o mesmo arquivo.
  db.exec("BEGIN IMMEDIATE");
  const version = userVersion(db);
  if (version === 0 && db.prepare("SELECT 1 FROM sqlite_master").get() === undefined) {
    db.exec(SCHEMA);
  } else if (version !== 1) {
    // Fechar a conexão desfaz a transação.
    throw new StorageError("esquema do banco incompatível");
  }
  db.exec("COMMIT");
}

function toTask(row: Record<string, unknown>): Task {
  const { id, title, status, created_at: createdAt, completed_at: completedAt } = row;
  return TaskSchema.parse({
    id,
    title,
    status,
    createdAt,
    ...(completedAt === null ? {} : { completedAt }),
  });
}

export class SqliteTaskStore implements TaskStore {
  readonly #db: DatabaseSync;

  constructor(path: string, { busyTimeoutMs = 5000 } = {}) {
    this.#db = guard(() => {
      mkdirSync(dirname(path), { recursive: true });
      const db = new DatabaseSync(path);
      try {
        db.exec(`PRAGMA busy_timeout = ${Math.trunc(busyTimeoutMs)}`);
        migrate(db);
        // Falha já na abertura se a tabela não tiver as colunas esperadas.
        db.prepare(`SELECT ${COLUMNS} FROM tasks LIMIT 0`);
        return db;
      } catch (error) {
        db.close();
        throw error;
      }
    });
  }

  insert(title: string, createdAt: string): Task {
    return guard(() => {
      const { lastInsertRowid } = this.#db
        .prepare("INSERT INTO tasks (title, status, created_at) VALUES (?, 'open', ?)")
        .run(title, createdAt);
      return TaskSchema.parse({ id: Number(lastInsertRowid), title, status: "open", createdAt });
    });
  }

  list(filter: TaskFilter): Task[] {
    return guard(() =>
      this.#db
        .prepare(`SELECT ${COLUMNS} FROM tasks WHERE ? IN ('all', status) ORDER BY created_at, id`)
        .all(filter)
        .map(toTask),
    );
  }

  complete(id: number, completedAt: string): Task | undefined {
    return guard(() => {
      this.#db
        .prepare("UPDATE tasks SET status = 'done', completed_at = ? WHERE id = ? AND status = 'open'")
        .run(completedAt, id);
      const row = this.#db.prepare(`SELECT ${COLUMNS} FROM tasks WHERE id = ?`).get(id);
      return row === undefined ? undefined : toTask(row);
    });
  }

  remove(id: number): boolean {
    return guard(
      () => Number(this.#db.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes) > 0,
    );
  }

  close(): void {
    this.#db.close();
  }
}
