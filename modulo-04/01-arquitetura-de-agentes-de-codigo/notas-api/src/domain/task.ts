import { z } from "zod";

export const TaskTitleSchema = z
  .string("título: obrigatório, deve ser um texto")
  .trim()
  .min(1, "título: mínimo de 1 caractere")
  // Conta code points: um emoji simples vale 1.
  .refine((title) => [...title].length <= 200, "título: máximo de 200 caracteres");

export const TaskIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

// Ids que chegam como texto (URL, argv): só dígitos, sem zero à esquerda.
export const TaskIdParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "id: deve ser um inteiro positivo")
  .transform(Number)
  .pipe(TaskIdSchema);

export const TaskFilterSchema = z
  .enum(["all", "open", "done"], "filtro: use all, open ou done")
  .default("all");

export const CreateTaskInputSchema = z.strictObject(
  { title: TaskTitleSchema },
  "corpo: esperado um objeto apenas com o campo title",
);

const base = { id: TaskIdSchema, title: TaskTitleSchema, createdAt: z.iso.datetime() };

export const TaskSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...base, status: z.literal("open") }),
  z.strictObject({ ...base, status: z.literal("done"), completedAt: z.iso.datetime() }),
]);

export type Task = z.infer<typeof TaskSchema>;
export type TaskFilter = z.infer<typeof TaskFilterSchema>;
