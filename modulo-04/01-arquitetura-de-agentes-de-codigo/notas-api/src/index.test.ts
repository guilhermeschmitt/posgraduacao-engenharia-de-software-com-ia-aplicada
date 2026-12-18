import assert from "node:assert/strict";
import { spawn, type ChildProcessByStdio } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Readable } from "node:stream";
import { afterEach, beforeEach, test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");

let dir: string;
let child: ChildProcessByStdio<null, Readable, Readable> | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "notas-"));
});

afterEach(async () => {
  if (child !== undefined && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
  child = undefined;
  rmSync(dir, { recursive: true, force: true });
});

function start(env: Record<string, string>) {
  const started = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: ROOT,
    env: { ...process.env, NOTAS_DB_PATH: join(dir, "notas.db"), PORT: "0", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child = started;
  const output = { stdout: "", stderr: "" };
  started.stdout.on("data", (chunk) => (output.stdout += chunk));
  started.stderr.on("data", (chunk) => (output.stderr += chunk));
  return { process: started, output };
}

async function assertExits(env: Record<string, string>, code: number): Promise<void> {
  const { process: server, output } = start(env);
  const [exitCode] = await once(server, "close");
  assert.equal(exitCode, code, output.stderr);
  assert.match(output.stderr, /^erro: .+$/m);
  assert.doesNotMatch(output.stderr, /^\s+at /m);
  assert.equal(output.stdout, "");
}

test("sobe em 127.0.0.1 e responde GET /tasks", { timeout: 30_000 }, async () => {
  const { process: server, output } = start({});
  const url = await new Promise<string>((done, reject) => {
    server.stdout.on("data", () => {
      const match = /http:\/\/127\.0\.0\.1:\d+/.exec(output.stdout);
      if (match !== null) done(match[0]);
    });
    server.once("exit", () => reject(new Error(output.stderr)));
  });

  const response = await fetch(`${url}/tasks`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { tasks: [] });
});

test("banco que não abre encerra com mensagem e exit 3", { timeout: 30_000 }, async () => {
  const path = join(dir, "notas.db");
  writeFileSync(path, "isto não é um banco sqlite ".repeat(100));
  await assertExits({}, 3);
});

test("PORT inválida encerra com exit 2", { timeout: 30_000 }, async () => {
  await assertExits({ PORT: "abc" }, 2);
});

test("porta ocupada encerra com exit 3", { timeout: 30_000 }, async () => {
  const blocker = createServer();
  await new Promise<void>((done) => blocker.listen(0, "127.0.0.1", done));
  try {
    await assertExits({ PORT: String((blocker.address() as AddressInfo).port) }, 3);
  } finally {
    blocker.close();
  }
});
