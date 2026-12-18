import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { TaskNotFoundError } from "../domain/errors.js";
import { SqliteTaskStore } from "../store/sqlite-task-store.js";
import { createTaskService, type TaskService } from "./task-service.js";

let store: SqliteTaskStore;
let service: TaskService;
let clock: Date;

beforeEach(() => {
  store = new SqliteTaskStore(":memory:");
  clock = new Date("2026-01-02T00:00:00.000Z");
  service = createTaskService(store, () => clock);
});

afterEach(() => store.close());

test("cria uma tarefa open datada pelo relógio", () => {
  const task = service.create("a");
  assert.deepEqual(task, { id: 1, title: "a", status: "open", createdAt: clock.toISOString() });
  assert.deepEqual(service.list("all"), [task]);
});

test("títulos duplicados geram tarefas distintas", () => {
  assert.notEqual(service.create("a").id, service.create("a").id);
  assert.equal(service.list("all").length, 2);
});

test("devolve coleção vazia quando nada corresponde", () => {
  assert.deepEqual(service.list("all"), []);
  service.create("a");
  assert.deepEqual(service.list("done"), []);
});

test("filtra e ordena por criação, desempatando por id", () => {
  const second = service.create("b");
  const third = service.create("c");
  clock = new Date("2026-01-01T00:00:00.000Z");
  const first = service.create("a");
  service.complete(third.id);

  assert.deepEqual(service.list("all").map((t) => t.id), [first.id, second.id, third.id]);
  assert.deepEqual(service.list("open").map((t) => t.id), [first.id, second.id]);
  assert.deepEqual(service.list("done").map((t) => t.id), [third.id]);
});

test("concluir registra a data e repetir preserva a original", () => {
  const { id } = service.create("a");
  clock = new Date("2026-01-03T00:00:00.000Z");
  const done = service.complete(id);
  assert.equal(done.status, "done");
  assert.equal(done.status === "done" && done.completedAt, "2026-01-03T00:00:00.000Z");

  clock = new Date("2026-01-04T00:00:00.000Z");
  assert.deepEqual(service.complete(id), done);
});

test("remove tarefas abertas e concluídas", () => {
  const open = service.create("a");
  const done = service.create("b");
  service.complete(done.id);
  service.remove(open.id);
  service.remove(done.id);
  assert.deepEqual(service.list("all"), []);
});

test("lança TaskNotFoundError para id inexistente ou já removido", () => {
  const { id } = service.create("a");
  service.remove(id);
  for (const missing of [id, 999]) {
    assert.throws(() => service.complete(missing), TaskNotFoundError);
    assert.throws(() => service.remove(missing), TaskNotFoundError);
  }
});
