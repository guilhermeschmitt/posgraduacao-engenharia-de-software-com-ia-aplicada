import assert from "node:assert/strict";
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { promisify } from "node:util";
import type { Task } from "./domain/task.js";

const ROOT = resolve(import.meta.dirname, "..");
const exec = promisify(execFile);

let dir: string;
let env: NodeJS.ProcessEnv;
let servers: ChildProcess[];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "notas-"));
  env = { ...process.env, NOTAS_DB_PATH: join(dir, "notas.db"), PORT: "0" };
  servers = [];
});

afterEach(async () => {
  for (const server of servers) await stop(server);
  rmSync(dir, { recursive: true, force: true });
});

async function stop(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, "exit");
  server.kill();
  await exited;
}

async function startServer(): Promise<{ server: ChildProcess; url: string }> {
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  servers.push(server);
  let stdout = "";
  let stderr = "";
  server.stderr.on("data", (chunk) => (stderr += chunk));
  const url = await new Promise<string>((done, reject) => {
    server.stdout.on("data", (chunk) => {
      stdout += chunk;
      const match = /http:\/\/127\.0\.0\.1:\d+/.exec(stdout);
      if (match !== null) done(match[0]);
    });
    server.once("exit", () => reject(new Error(stderr)));
  });
  return { server, url };
}

/** Rejeita se o comando sair com código diferente de zero. */
async function cli(...argv: string[]): Promise<string> {
  const { stdout } = await exec(process.execPath, ["--import", "tsx", "src/cli.ts", ...argv], {
    cwd: ROOT,
    env,
  });
  return stdout.trim();
}

async function list(url: string): Promise<Task[]> {
  const response = await fetch(`${url}/tasks`);
  assert.equal(response.status, 200);
  return ((await response.json()) as { tasks: Task[] }).tasks;
}

function post(url: string, title: string): Promise<Response> {
  return fetch(`${url}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
}

const summary = (tasks: Task[]) => tasks.map(({ title, status }) => `${title}:${status}`);

test("o que uma borda faz a outra vê, inclusive após reiniciar", { timeout: 60_000 }, async () => {
  const first = await startServer();

  // criar
  await cli("add", "pela CLI");
  assert.equal((await post(first.url, "pelo HTTP")).status, 201);
  assert.deepEqual(summary(await list(first.url)), ["pela CLI:open", "pelo HTTP:open"]);
  assert.match(await cli("list"), /^1 .*pela CLI.*\r?\n2 .*pelo HTTP/);

  // concluir
  await cli("done", "1");
  assert.deepEqual(summary(await list(first.url)), ["pela CLI:done", "pelo HTTP:open"]);
  const patched = await fetch(`${first.url}/tasks/2/complete`, { method: "PATCH" });
  assert.equal(patched.status, 200);
  assert.match(await cli("list", "--filter", "done"), /pela CLI[^]*pelo HTTP/);

  // remover
  await cli("rm", "2");
  assert.deepEqual(summary(await list(first.url)), ["pela CLI:done"]);
  await cli("add", "sobra");
  assert.equal((await fetch(`${first.url}/tasks/1`, { method: "DELETE" })).status, 204);
  const listed = await cli("list");
  assert.match(listed, /^3  \[ \]  sobra  [^\n]*$/);

  // reiniciar
  const before = await list(first.url);
  await stop(first.server);
  const second = await startServer();
  assert.deepEqual(await list(second.url), before);
  assert.equal(await cli("list"), listed);
});

test("add simultâneos, desde o banco inexistente, não se perdem", { timeout: 60_000 }, async () => {
  const titles = (prefix: string) => Array.from({ length: 8 }, (_, i) => `${prefix}-${i}`);

  // Os processos da CLI disputam também a criação do banco.
  await Promise.all(titles("inicial").map((title) => cli("add", title)));

  const { url } = await startServer();
  const [responses] = await Promise.all([
    Promise.all(titles("http").map((title) => post(url, title))),
    Promise.all(titles("cli").map((title) => cli("add", title))),
  ]);
  assert.deepEqual(responses.map((r) => r.status), Array(8).fill(201));

  const tasks = await list(url);
  assert.deepEqual(
    tasks.map((t) => t.title).sort(),
    [...titles("inicial"), ...titles("http"), ...titles("cli")].sort(),
  );
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length);
});
