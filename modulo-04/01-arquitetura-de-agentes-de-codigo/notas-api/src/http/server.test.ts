import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, test } from "node:test";
import { StorageError } from "../domain/errors.js";
import { createTaskService, type TaskService } from "../service/task-service.js";
import { SqliteTaskStore } from "../store/sqlite-task-store.js";
import { createServer } from "./server.js";

let store: SqliteTaskStore;
let service: TaskService;
let base: string;
let logged: unknown[];
let stops: (() => void)[];

async function listen(target: TaskService): Promise<string> {
  const server = createServer(target, (error) => logged.push(error));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  stops.push(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  store = new SqliteTaskStore(":memory:");
  service = createTaskService(store);
  logged = [];
  stops = [];
  base = await listen(service);
});

afterEach(() => {
  for (const stop of stops) stop();
  store.close();
});

function post(body: string, contentType = "application/json", url = `${base}/tasks`) {
  return fetch(url, { method: "POST", headers: { "Content-Type": contentType }, body });
}

async function assertError(response: Response, status: number, code: string): Promise<string> {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
  const { error } = (await response.json()) as { error: { code: string; message: string } };
  assert.equal(error.code, code);
  assert.ok(error.message);
  return error.message;
}

test("POST /tasks cria com título aparado e responde 201", async () => {
  const response = await post(JSON.stringify({ title: "  café  " }), "Application/JSON; charset=utf-8");
  assert.equal(response.status, 201);
  const task = await response.json();
  assert.deepEqual(service.list("all"), [task]);
  assert.equal(service.list("all")[0]?.title, "café");
});

test("GET /tasks aplica o filtro e usa all por padrão", async () => {
  const open = service.create("a");
  const done = service.complete(service.create("b").id);

  for (const [query, expected] of [
    ["", [open, done]],
    ["?filter=all", [open, done]],
    ["?filter=open", [open]],
    ["?filter=done", [done]],
  ] as const) {
    const response = await fetch(`${base}/tasks${query}`);
    assert.equal(response.status, 200, query);
    assert.deepEqual(await response.json(), { tasks: expected }, query);
  }
});

test("GET /tasks sem tarefas devolve coleção vazia", async () => {
  assert.deepEqual(await (await fetch(`${base}/tasks`)).json(), { tasks: [] });
});

test("rejeita entrada inválida com 400 sem criar tarefa", async () => {
  const bodies = [
    "",
    "{",
    "null",
    "[]",
    "{}",
    '{"title":1}',
    '{"title":"   "}',
    JSON.stringify({ title: "a".repeat(201) }),
    '{"title":"a","extra":1}',
  ];
  for (const body of bodies) {
    await assertError(await post(body), 400, "INVALID_INPUT");
  }
  await assertError(await post('{"title":"a"}', "application/json", `${base}/tasks?x=1`), 400, "INVALID_INPUT");
  assert.deepEqual(service.list("all"), []);
});

test("rejeita filtro inválido, repetido ou parâmetro desconhecido", async () => {
  for (const query of ["filter=todas", "filter=", "filter=open&filter=done", "page=1"]) {
    await assertError(await fetch(`${base}/tasks?${query}`), 400, "INVALID_INPUT");
  }
});

test("responde 415 sem Content-Type JSON e não cria tarefa", async () => {
  await assertError(await post('{"title":"a"}', "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
  assert.deepEqual(service.list("all"), []);
});

test("responde 413 para corpo acima de 16 KiB", async () => {
  const body = JSON.stringify({ title: "a".repeat(100_000) });
  await assertError(await post(body), 413, "PAYLOAD_TOO_LARGE");
  assert.deepEqual(service.list("all"), []);
});

test("responde 404 para rota desconhecida", async () => {
  for (const path of ["/", "/outra", "/tasks/", "//tasks"]) {
    await assertError(await fetch(`${base}${path}`), 404, "ROUTE_NOT_FOUND");
  }
});

test("responde 503 e 500 sem expor detalhes, que vão para o log", async () => {
  for (const [failure, status, code] of [
    [new StorageError("falha em C:\\segredo\\notas.db"), 503, "STORAGE_UNAVAILABLE"],
    [new Error("falha em C:\\segredo\\notas.db"), 500, "INTERNAL"],
  ] as const) {
    const url = await listen({
      ...service,
      list: () => {
        throw failure;
      },
    });
    const message = await assertError(await fetch(`${url}/tasks`), status, code);
    assert.doesNotMatch(message, /segredo|\bat /);
    assert.equal(logged.at(-1), failure);
  }
});

const complete = (id: number | string) =>
  fetch(`${base}/tasks/${id}/complete`, { method: "PATCH" });
const remove = (id: number | string) => fetch(`${base}/tasks/${id}`, { method: "DELETE" });

test("PATCH conclui com 200 e repetir devolve a tarefa inalterada", async () => {
  const { id } = service.create("a");
  const first = await complete(id);
  assert.equal(first.status, 200);
  const task = (await first.json()) as { status: string };
  assert.equal(task.status, "done");

  const again = await complete(id);
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), task);
});

test("DELETE remove tarefa open ou done e responde 204 sem corpo", async () => {
  const open = service.create("a");
  const done = service.complete(service.create("b").id);
  for (const { id } of [open, done]) {
    const response = await remove(id);
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(service.list("all"), []);
});

test("responde 404 TASK_NOT_FOUND para id inexistente ou já removido", async () => {
  const { id } = service.create("a");
  service.remove(id);
  for (const missing of [id, 999]) {
    await assertError(await complete(missing), 404, "TASK_NOT_FOUND");
    await assertError(await remove(missing), 404, "TASK_NOT_FOUND");
  }
});

test("responde 400 para id mal formado ou parâmetro desconhecido, sem efeito", async () => {
  const task = service.create("a");
  for (const id of ["abc", "0", "-1", "01", "1.5", `${task.id}?x=1`]) {
    await assertError(await remove(id), 400, "INVALID_INPUT");
  }
  await assertError(await complete("abc"), 400, "INVALID_INPUT");
  assert.deepEqual(service.list("all"), [task]);
});

test("responde 405 com Allow para método errado em rota conhecida, sem efeito", async () => {
  const task = service.create("a");
  for (const [method, path, allow] of [
    ["DELETE", "/tasks", "GET, POST"],
    ["GET", `/tasks/${task.id}`, "DELETE"],
    ["POST", `/tasks/${task.id}/complete`, "PATCH"],
    ["OPTIONS", "/tasks", "GET, POST"],
  ] as const) {
    const response = await fetch(`${base}${path}`, { method });
    assert.equal(response.headers.get("allow"), allow, `${method} ${path}`);
    await assertError(response, 405, "METHOD_NOT_ALLOWED");
  }
  assert.deepEqual(service.list("all"), [task]);
});
