import type { z } from "zod";

export class InvalidInputError extends Error {
  override name = "InvalidInputError";
}

export class TaskNotFoundError extends Error {
  override name = "TaskNotFoundError";

  constructor(readonly id: number) {
    super(`tarefa ${id} não encontrada`);
  }
}

export class StorageError extends Error {
  override name = "StorageError";
}

/** Valida uma entrada externa, traduzindo a falha em erro de domínio. */
export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new InvalidInputError(result.error.issues[0]?.message ?? "entrada inválida");
  }
  return result.data;
}
