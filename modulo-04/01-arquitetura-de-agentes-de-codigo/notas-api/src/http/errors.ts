import { InvalidInputError, StorageError, TaskNotFoundError } from "../domain/errors.js";

/** Falha de protocolo, sem equivalente no domínio. */
export class HttpError extends Error {
  override name = "HttpError";

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export interface ErrorResponse {
  status: number;
  body: { error: { code: string; message: string } };
  headers?: Record<string, string>;
}

export function toErrorResponse(error: unknown): ErrorResponse {
  const respond = (status: number, code: string, message: string) => ({
    status,
    body: { error: { code, message } },
  });

  if (error instanceof HttpError) {
    return { ...respond(error.status, error.code, error.message), headers: error.headers };
  }
  if (error instanceof InvalidInputError) return respond(400, "INVALID_INPUT", error.message);
  if (error instanceof TaskNotFoundError) return respond(404, "TASK_NOT_FOUND", error.message);
  // 503 e 500 usam mensagem fixa: a original pode expor caminho de arquivo.
  if (error instanceof StorageError) {
    return respond(503, "STORAGE_UNAVAILABLE", "armazenamento indisponível");
  }
  return respond(500, "INTERNAL", "erro interno");
}
