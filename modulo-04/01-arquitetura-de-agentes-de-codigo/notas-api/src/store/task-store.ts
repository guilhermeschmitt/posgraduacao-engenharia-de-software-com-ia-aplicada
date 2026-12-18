import type { Task, TaskFilter } from "../domain/task.js";

export interface TaskStore {
  insert(title: string, createdAt: string): Task;
  /** Ordenada por data de criação e, no empate, por id. */
  list(filter: TaskFilter): Task[];
  /** Idempotente: uma tarefa já concluída não muda. `undefined` se o id não existe. */
  complete(id: number, completedAt: string): Task | undefined;
  /** `false` se o id não existe. */
  remove(id: number): boolean;
  close(): void;
}
