import { loadDbPath, type Env } from "./config.js";
import { createTaskService, type TaskService } from "./service/task-service.js";
import { SqliteTaskStore } from "./store/sqlite-task-store.js";

export interface App {
  service: TaskService;
  close(): void;
}

/** Raiz de composição das duas bordas. */
export function bootstrap(env: Env = process.env): App {
  const store = new SqliteTaskStore(loadDbPath(env));
  return { service: createTaskService(store), close: () => store.close() };
}
