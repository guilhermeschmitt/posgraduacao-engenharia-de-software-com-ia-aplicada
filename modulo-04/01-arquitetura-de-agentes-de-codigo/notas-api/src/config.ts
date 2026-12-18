import { fileURLToPath } from "node:url";
import { z } from "zod";
import { parseInput } from "./domain/errors.js";

// Relativo ao módulo, não ao diretório atual: HTTP e CLI abrem sempre a mesma lista.
const DEFAULT_DB_PATH = fileURLToPath(new URL("../data/notas.db", import.meta.url));

const DbPathSchema = z
  .string()
  .trim()
  .min(1, "NOTAS_DB_PATH: não pode ser vazio")
  .default(DEFAULT_DB_PATH);

const PORT_MESSAGE = "PORT: deve ser um inteiro entre 0 e 65535";

// 0 deixa o sistema escolher uma porta livre.
const PortSchema = z
  .string()
  .regex(/^\d+$/, PORT_MESSAGE)
  .transform(Number)
  .pipe(z.number().max(65535, PORT_MESSAGE))
  .default(3000);

export type Env = Record<string, string | undefined>;

// Funções separadas: uma PORT inválida não deve afetar a CLI.
export function loadDbPath(env: Env): string {
  return parseInput(DbPathSchema, env["NOTAS_DB_PATH"]);
}

export function loadPort(env: Env): number {
  return parseInput(PortSchema, env["PORT"]);
}
