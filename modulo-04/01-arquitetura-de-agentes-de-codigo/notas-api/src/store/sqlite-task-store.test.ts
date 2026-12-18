import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, test } from "node:test";
import { StorageError } from "../domain/errors.js";
import { SqliteTaskStore } from "./sqlite-task-store.js";

const T1 = "2026-01-01T00:00:00.000Z";
const T2 = "2026-01-02T00:00:00.000Z";
const T3 = "2026-01-03T00:00:00.000Z";

let dir: string;
let path: string;
let opened: SqliteTaskStore[];

function open(): SqliteTaskStore {
  const store = new SqliteTaskStore(path);
  opened.push(store);
  return store;
}

function close(store: SqliteTaskStore): void {
  store.close();
  opened = opened.filter((other) => other !== store);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "notas-"));
  path = join(dir, "sub", "notas.db");
  opened = [];
});

afterEach(() => {
  for (const store of opened) store.close();
  rmSync(dir, { recursive: true, force: true });
});

test("insere uma tarefa open sem data de conclusão", () => {
  const store = open();
  const task = store.insert("a", T1);
  assert.deepEqual(task, { id: 1, title: "a", status: "open", createdAt: T1 });
  assert.deepEqual(store.list("all"), [task]);
});

test("lista por filtro, ordenando por data de criação e depois id", () => {
  const store = open();
  assert.deepEqual(store.list("all"), []);
  const late = store.insert("tarde", T2);
  const early = store.insert("cedo", T1);
  const tie = store.insert("empate", T2);
  store.complete(late.id, T3);

  assert.deepEqual(store.list("all").map((t) => t.id), [early.id, late.id, tie.id]);
  assert.deepEqual(store.list("open").map((t) => t.id), [early.id, tie.id]);
  assert.deepEqual(store.list("done").map((t) => t.id), [late.id]);
});

test("conclui de forma idempotente", () => {
  const store = open();
  const { id } = store.insert("a", T1);
  const done = store.complete(id, T2);
  assert.deepEqual(done, { id, title: "a", status: "done", createdAt: T1, completedAt: T2 });
  assert.deepEqual(store.complete(id, T3), done);
  assert.equal(store.complete(999, T3), undefined);
});

test("remove e não reutiliza o id", () => {
  const store = open();
  const { id } = store.insert("a", T1);
  assert.equal(store.remove(id), true);
  assert.equal(store.remove(id), false);
  assert.deepEqual(store.list("all"), []);
  assert.ok(store.insert("b", T2).id > id);
});

test("preserva dados e sequência de ids após fechar e reabrir", () => {
  const first = open();
  first.insert("a", T1);
  first.complete(1, T2);
  first.insert("b", T2);
  first.remove(2);
  const before = first.list("all");
  close(first);

  const second = open();
  assert.deepEqual(second.list("all"), before);
  assert.equal(second.insert("c", T3).id, 3);
});

test("trata o título como dado, não como SQL", () => {
  const title = "'); DROP TABLE tasks; --";
  const store = open();
  store.insert(title, T1);
  assert.equal(store.list("all")[0]?.title, title);
});

/** Acessa o arquivo por fora do store, para montar cenários. */
function raw(sql: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(sql);
  db.close();
}

function assertRejectsWithoutChanging(): void {
  const before = readFileSync(path);
  assert.throws(open, StorageError);
  assert.deepEqual(readFileSync(path), before);
}

test("rejeita arquivo que não é um banco, preservando os bytes", () => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, "isto não é um banco sqlite ".repeat(100));
  assertRejectsWithoutChanging();
});

test("rejeita user_version desconhecido sem alterar o arquivo", () => {
  raw("PRAGMA user_version = 2");
  assertRejectsWithoutChanging();
});

test("rejeita banco de outra aplicação sem alterar o arquivo", () => {
  raw("CREATE TABLE outra (x)");
  assertRejectsWithoutChanging();
});

test("rejeita tabela tasks com colunas inesperadas", () => {
  raw("CREATE TABLE tasks (id INTEGER); PRAGMA user_version = 1");
  assertRejectsWithoutChanging();
});

test("rejeita diretório indisponível", () => {
  writeFileSync(join(dir, "sub"), "um arquivo no lugar do diretório");
  assert.throws(open, StorageError);
});

test("linha inválida vira StorageError", () => {
  const store = open();
  raw("INSERT INTO tasks (title, status, created_at) VALUES ('a', 'open', 'ontem')");
  assert.throws(() => store.list("all"), StorageError);
  assert.throws(() => store.complete(1, T2), StorageError);
});

test("lock além do busy_timeout vira StorageError", () => {
  const store = new SqliteTaskStore(path, { busyTimeoutMs: 50 });
  opened.push(store);
  const locker = new DatabaseSync(path);
  locker.exec("BEGIN EXCLUSIVE");
  try {
    assert.throws(() => store.insert("a", T1), StorageError);
    assert.throws(() => store.list("all"), StorageError);
  } finally {
    locker.close();
  }
  assert.deepEqual(store.list("all"), []);
});

test("duas conexões no mesmo arquivo enxergam as escritas uma da outra", () => {
  const a = open();
  const b = open();
  const { id } = a.insert("de a", T1);
  assert.equal(b.list("all")[0]?.title, "de a");
  b.complete(id, T2);
  assert.equal(a.list("done").length, 1);
  a.remove(id);
  assert.deepEqual(b.list("all"), []);
});
