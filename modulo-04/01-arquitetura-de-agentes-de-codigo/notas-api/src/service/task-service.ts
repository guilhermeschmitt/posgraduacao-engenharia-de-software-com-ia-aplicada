import { TaskNotFoundError } from "../domain/errors.js";
import type { Task, TaskFilter } from "../domain/task.js";
import type { TaskStore } from "../store/task-store.js";

/** Recebe valores já validados pelas bordas. */
export interface TaskService {
  create(title: string): Task;
  list(filter: TaskFilter): Task[];
  complete(id: number): Task;
  remove(id: number): void;
}

export function createTaskService(store: TaskStore, now: () => Date = () => new Date()): TaskService {
  const timestamp = () => now().toISOString();

  return {
    create: (title) => store.insert(title, timestamp()),
    list: (filter) => store.list(filter),
    complete(id) {
      const task = store.complete(id, timestamp());
      if (task === undefined) throw new TaskNotFoundError(id);
      return task;
    },
    remove(id) {
      if (!store.remove(id)) throw new TaskNotFoundError(id);
    },
  };
}
