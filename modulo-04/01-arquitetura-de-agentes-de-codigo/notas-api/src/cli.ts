import { realpathSync } from "node:fs";
import { parseArgs } from "node:util";
import { bootstrap, type App } from "./bootstrap.js";
import { InvalidInputError, parseInput, TaskNotFoundError } from "./domain/errors.js";
import { TaskFilterSchema, TaskIdParamSchema, TaskTitleSchema, type Task } from "./domain/task.js";
import type { TaskService } from "./service/task-service.js";

export interface CliDeps {
  open: () => App;
  out: (line: string) => void;
  err: (line: string) => void;
}

/** Ação com a entrada já validada. Devolve as linhas a exibir. */
type Action = (service: TaskService) => string[];

/** Mantém uma tarefa por linha e impede sequências de terminal. */
function escapeControls(text: string): string {
  return text.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, (char) => {
    if (char === "\n") return "\\n";
    if (char === "\r") return "\\r";
    if (char === "\t") return "\\t";
    return `\\u{${char.codePointAt(0)?.toString(16)}}`;
  });
}

function formatTask(task: Task): string {
  const mark = task.status === "done" ? "[x]" : "[ ]";
  const completed = task.status === "done" ? `, concluída ${task.completedAt}` : "";
  return `${task.id}  ${mark}  ${escapeControls(task.title)}  (criada ${task.createdAt}${completed})`;
}

function parseCommandLine(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      options: { filter: { type: "string", multiple: true } },
      allowPositionals: true,
      strict: true,
    });
  } catch (error) {
    throw new InvalidInputError("opção desconhecida ou sem valor", { cause: error });
  }
}

function assertArgCount(args: string[], expected: number, usage: string): void {
  if (args.length !== expected) throw new InvalidInputError(`uso: ${usage}`);
}

function parseCommand(argv: string[]): Action {
  const { values, positionals } = parseCommandLine(argv);
  const [command, ...args] = positionals;
  const filters = values.filter;

  if (filters !== undefined && command !== "list") {
    throw new InvalidInputError("--filter só vale para list");
  }

  switch (command) {
    case "add": {
      assertArgCount(args, 1, 'add "<título>"');
      const title = parseInput(TaskTitleSchema, args[0]);
      return (service) => [formatTask(service.create(title))];
    }
    case "list": {
      assertArgCount(args, 0, "list [--filter all|open|done]");
      if (filters !== undefined && filters.length > 1) {
        throw new InvalidInputError("--filter repetido");
      }
      const filter = parseInput(TaskFilterSchema, filters?.[0]);
      return (service) => {
        const tasks = service.list(filter);
        return tasks.length === 0 ? ["Nenhuma tarefa."] : tasks.map(formatTask);
      };
    }
    case "done": {
      assertArgCount(args, 1, "done <id>");
      const id = parseInput(TaskIdParamSchema, args[0]);
      return (service) => [formatTask(service.complete(id))];
    }
    case "rm": {
      assertArgCount(args, 1, "rm <id>");
      const id = parseInput(TaskIdParamSchema, args[0]);
      return (service) => {
        service.remove(id);
        return [`Tarefa ${id} removida.`];
      };
    }
    default:
      throw new InvalidInputError(
        command === undefined ? "informe um comando: add, list, done ou rm" : `comando desconhecido: ${command}`,
      );
  }
}

function exitCodeFor(error: unknown): number {
  if (error instanceof TaskNotFoundError) return 1;
  if (error instanceof InvalidInputError) return 2;
  return 3;
}

/** Executa um comando e devolve o código de saída. */
export function run(argv: string[], { open, out, err }: CliDeps): number {
  try {
    // Valida tudo antes de abrir o banco: entrada inválida não tem efeito.
    const action = parseCommand(argv);
    const app = open();
    try {
      action(app.service).forEach(out);
    } finally {
      app.close();
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    err(`erro: ${escapeControls(message)}`);
    return exitCodeFor(error);
  }
}

// Só executa como script, não quando importado. `realpath` normaliza a grafia do caminho.
const script = process.argv[1];
if (script !== undefined && realpathSync.native(script) === realpathSync.native(import.meta.filename)) {
  process.exitCode = run(process.argv.slice(2), {
    open: bootstrap,
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
}
