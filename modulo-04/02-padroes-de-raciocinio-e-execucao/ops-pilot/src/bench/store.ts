import { createDatabase, type Database } from '../models/database.js';
import { seedDatabase } from '../models/seed.js';
import { listAlerts, listIncidents } from '../services/ops-service.js';
import type { Snapshot } from './scenarios.js';

/** Serviços do cenário 2, que o seed padrão não tem. */
export const BENCH_EXTRA_SERVICES = ['checkout', 'payment', 'catalog'] as const;

/** Base em memória: seed padrão mais os serviços do bench. */
export async function createBenchDatabase(): Promise<Database> {
  const db = createDatabase();
  await seedDatabase(db);
  const first = await db.Service.count();
  await db.Service.bulkCreate(BENCH_EXTRA_SERVICES.map((name, index) => ({ id: first + index + 1, name })));
  return db;
}

export async function readSnapshot(db: Database): Promise<Snapshot> {
  return { alerts: await listAlerts(db), incidents: await listIncidents(db) };
}
