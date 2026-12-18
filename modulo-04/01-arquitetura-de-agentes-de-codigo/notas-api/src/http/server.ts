import { createServer as createHttpServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { InvalidInputError, parseInput } from "../domain/errors.js";
import { CreateTaskInputSchema, TaskFilterSchema, TaskIdParamSchema } from "../domain/task.js";
import type { TaskService } from "../service/task-service.js";
import { HttpError, toErrorResponse } from "./errors.js";

const MAX_BODY_BYTES = 16 * 1024;

interface Result {
  status: number;
  body?: unknown;
  headers?: Record<string, string> | undefined;
}

function assertKnownParams(query: URLSearchParams, allowed: string[]): void {
  for (const name of new Set(query.keys())) {
    if (!allowed.includes(name)) throw new InvalidInputError(`parâmetro desconhecido: ${name}`);
    if (query.getAll(name).length > 1) throw new InvalidInputError(`parâmetro repetido: ${name}`);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const mediaType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "use Content-Type: application/json");
  }

  const chunks: Buffer[] = [];
  let size = 0;
  // Acima do limite, continua lendo sem acumular, para o cliente receber a resposta.
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "corpo acima de 16 KiB");
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InvalidInputError("corpo: JSON malformado");
  }
}

type Handler = () => Result | Promise<Result>;

/** Métodos aceitos pelo caminho; `undefined` se a rota não existe. */
function handlersFor(
  service: TaskService,
  path: string,
  query: URLSearchParams,
  req: IncomingMessage,
): Record<string, Handler> | undefined {
  if (path === "/tasks") {
    return {
      GET: () => {
        assertKnownParams(query, ["filter"]);
        const filter = parseInput(TaskFilterSchema, query.get("filter") ?? undefined);
        return { status: 200, body: { tasks: service.list(filter) } };
      },
      POST: async () => {
        assertKnownParams(query, []);
        const { title } = parseInput(CreateTaskInputSchema, await readJson(req));
        return { status: 201, body: service.create(title) };
      },
    };
  }

  const match = /^\/tasks\/([^/]+)(\/complete)?$/.exec(path);
  if (match === null) return undefined;

  const taskId = () => {
    assertKnownParams(query, []);
    return parseInput(TaskIdParamSchema, match[1]);
  };

  if (match[2] !== undefined) {
    return { PATCH: () => ({ status: 200, body: service.complete(taskId()) }) };
  }
  return {
    DELETE: () => {
      service.remove(taskId());
      return { status: 204 };
    },
  };
}

async function route(service: TaskService, req: IncomingMessage): Promise<Result> {
  // Separado à mão: `new URL` trataria um caminho iniciado por // como host.
  const [path = "", ...rest] = (req.url ?? "").split("?");
  const handlers = handlersFor(service, path, new URLSearchParams(rest.join("?")), req);
  if (handlers === undefined) {
    throw new HttpError(404, "ROUTE_NOT_FOUND", "rota não encontrada");
  }

  const handler = handlers[req.method ?? ""];
  if (handler === undefined) {
    throw new HttpError(405, "METHOD_NOT_ALLOWED", "método não permitido", {
      Allow: Object.keys(handlers).join(", "),
    });
  }
  return handler();
}

function send(res: ServerResponse, { status, body, headers }: Result): void {
  if (body === undefined) {
    res.writeHead(status, headers).end();
    return;
  }
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...headers,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

export function createServer(
  service: TaskService,
  log: (error: unknown) => void = console.error,
): Server {
  return createHttpServer((req, res) => {
    route(service, req).then(
      (result) => send(res, result),
      (error: unknown) => {
        const response = toErrorResponse(error);
        if (response.status >= 500) log(error);
        send(res, response);
      },
    );
  });
}
