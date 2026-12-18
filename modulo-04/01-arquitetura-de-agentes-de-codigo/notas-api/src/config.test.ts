import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { loadDbPath, loadPort } from "./config.js";
import { InvalidInputError } from "./domain/errors.js";

test("usa data/notas.db na raiz do projeto, independente do diretório atual", () => {
  const expected = resolve(import.meta.dirname, "..", "data", "notas.db");
  const cwd = process.cwd();
  process.chdir(join(import.meta.dirname, "domain"));
  try {
    assert.equal(loadDbPath({}), expected);
  } finally {
    process.chdir(cwd);
  }
});

test("NOTAS_DB_PATH sobrescreve o padrão e não pode ser vazio", () => {
  assert.equal(loadDbPath({ NOTAS_DB_PATH: "/tmp/x.db" }), "/tmp/x.db");
  for (const value of ["", "   "]) {
    assert.throws(() => loadDbPath({ NOTAS_DB_PATH: value }), InvalidInputError);
  }
});

test("PORT usa 3000 por padrão e aceita a faixa válida", () => {
  assert.equal(loadPort({}), 3000);
  assert.equal(loadPort({ PORT: "0" }), 0);
  assert.equal(loadPort({ PORT: "65535" }), 65535);
});

test("rejeita PORT inválida", () => {
  for (const value of ["", "abc", "-1", "3000.5", "65536", " 80"]) {
    assert.throws(() => loadPort({ PORT: value }), InvalidInputError, value);
  }
});
