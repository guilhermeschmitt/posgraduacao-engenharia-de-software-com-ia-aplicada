import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { bootstrap } from "./bootstrap.js";
import { run } from "./cli.js";

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "notas-"));
  dbPath = join(dir, "notas.db");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function cli(...argv: string[]) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const code = run(argv, {
    open: () => bootstrap({ NOTAS_DB_PATH: dbPath }),
    out: (line) => stdout.push(line),
    err: (line) => stderr.push(line),
  });
  return { code, stdout, stderr };
}

const DATE = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z`;

test("add cria a tarefa e exibe a linha dela", () => {
  const { code, stdout, stderr } = cli("add", "  Comprar café  ");
  assert.equal(code, 0);
  assert.deepEqual(stderr, []);
  assert.equal(stdout.length, 1);
  assert.match(stdout[0] ?? "", new RegExp(`^1  \\[ \\]  Comprar café  \\(criada ${DATE}\\)$`));
});

test("list sem tarefas diz Nenhuma tarefa.", () => {
  assert.deepEqual(cli("list"), { code: 0, stdout: ["Nenhuma tarefa."], stderr: [] });
});

test("list aplica --filter e mostra a conclusão", () => {
  cli("add", "aberta");
  cli("add", "feita");
  const app = bootstrap({ NOTAS_DB_PATH: dbPath });
  app.service.complete(2);
  app.close();

  assert.equal(cli("list").stdout.length, 2);
  assert.equal(cli("list", "--filter", "all").stdout.length, 2);
  assert.match(cli("list", "--filter=open").stdout.join("\n"), /^1  \[ \]  aberta  /);
  assert.match(
    cli("list", "--filter", "done").stdout.join("\n"),
    new RegExp(`^2  \\[x\\]  feita  \\(criada ${DATE}, concluída ${DATE}\\)$`),
  );
});

test("escapa caracteres de controle na exibição, sem mudar o dado", () => {
  const title = "a\nb\tc\u001b[31md";
  const [line] = cli("add", title).stdout;
  assert.match(line ?? "", /a\\nb\\tc\\u\{1b\}\[31md/);

  const app = bootstrap({ NOTAS_DB_PATH: dbPath });
  assert.equal(app.service.list("all")[0]?.title, title);
  app.close();
});

test("aceita título começando com - após --", () => {
  assert.match(cli("add", "--", "-título").stdout[0] ?? "", /  -título  /);
});

test("entrada inválida sai com 2, escreve no stderr e não toca no banco", () => {
  for (const argv of [
    [],
    ["apagar"],
    ["add"],
    ["add", "   "],
    ["add", "a".repeat(201)],
    ["add", "comprar", "café"],
    ["add", "-título"],
    ["add", "a", "--filter", "all"],
    ["list", "extra"],
    ["list", "--filter"],
    ["list", "--filter", "todas"],
    ["list", "--filter", "open", "--filter", "done"],
    ["list", "--outra"],
  ]) {
    const { code, stdout, stderr } = cli(...argv);
    assert.equal(code, 2, argv.join(" "));
    assert.deepEqual(stdout, []);
    assert.equal(stderr.length, 1);
    assert.match(stderr[0] ?? "", /^erro: [^\n]+$/);
  }
  assert.equal(existsSync(dbPath), false);
});

test("armazenamento com problema sai com 3, sem stack", () => {
  writeFileSync(dbPath, "isto não é um banco sqlite ".repeat(100));
  for (const argv of [["list"], ["add", "a"]]) {
    assert.deepEqual(cli(...argv), {
      code: 3,
      stdout: [],
      stderr: ["erro: armazenamento indisponível ou inválido"],
    });
  }
});

test("executado como script, usa stdout, stderr e o código de saída", { timeout: 30_000 }, () => {
  const script = (...argv: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...argv], {
      cwd: resolve(import.meta.dirname, ".."),
      env: { ...process.env, NOTAS_DB_PATH: dbPath },
      encoding: "utf8",
    });

  const added = script("add", "via script");
  assert.equal(added.status, 0, added.stderr);
  assert.match(added.stdout, /^1  \[ \]  via script  /);

  const failed = script("apagar");
  assert.equal(failed.status, 2);
  assert.equal(failed.stdout, "");
  assert.match(failed.stderr, /^erro: comando desconhecido: apagar$/m);
});

test("done exibe a linha com [x] e repetir mantém a data original", () => {
  cli("add", "a");
  const first = cli("done", "1");
  assert.equal(first.code, 0);
  assert.match(
    first.stdout.join("\n"),
    new RegExp(`^1  \\[x\\]  a  \\(criada ${DATE}, concluída ${DATE}\\)$`),
  );
  assert.deepEqual(cli("done", "1"), first);
});

test("rm remove tarefa open ou done e o id não volta", () => {
  cli("add", "a");
  cli("add", "b");
  cli("done", "2");
  for (const id of ["1", "2"]) {
    assert.deepEqual(cli("rm", id), { code: 0, stdout: [`Tarefa ${id} removida.`], stderr: [] });
  }
  assert.deepEqual(cli("list").stdout, ["Nenhuma tarefa."]);
  assert.match(cli("add", "c").stdout[0] ?? "", /^3  /);
});

test("done e rm em tarefa inexistente ou removida saem com 1", () => {
  cli("add", "a");
  cli("rm", "1");
  for (const command of ["done", "rm"]) {
    for (const id of ["1", "999"]) {
      assert.deepEqual(cli(command, id), {
        code: 1,
        stdout: [],
        stderr: [`erro: tarefa ${id} não encontrada`],
      });
    }
  }
});

test("done e rm com id mal formado ou contagem de argumentos errada saem com 2, sem efeito", () => {
  cli("add", "a");
  const before = cli("list").stdout;
  for (const command of ["done", "rm"]) {
    for (const args of [[], ["1", "2"], ["abc"], ["0"], ["01"], ["1.5"], ["--", "-1"], ["1", "--filter", "all"]]) {
      const { code, stdout, stderr } = cli(command, ...args);
      assert.equal(code, 2, `${command} ${args.join(" ")}`);
      assert.deepEqual(stdout, []);
      assert.match(stderr[0] ?? "", /^erro: /);
    }
  }
  assert.deepEqual(cli("list").stdout, before);
});
