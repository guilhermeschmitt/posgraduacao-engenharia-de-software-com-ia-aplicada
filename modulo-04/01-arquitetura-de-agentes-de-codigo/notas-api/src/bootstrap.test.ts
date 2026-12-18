import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bootstrap } from "./bootstrap.js";

test("cria diretório e banco no primeiro uso e reabre os mesmos dados", () => {
  const dir = mkdtempSync(join(tmpdir(), "notas-"));
  const env = { NOTAS_DB_PATH: join(dir, "novo", "notas.db") };
  try {
    const first = bootstrap(env);
    assert.equal(existsSync(env.NOTAS_DB_PATH), true);
    const task = first.service.create("a");
    first.close();

    const second = bootstrap(env);
    assert.deepEqual(second.service.list("all"), [task]);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
