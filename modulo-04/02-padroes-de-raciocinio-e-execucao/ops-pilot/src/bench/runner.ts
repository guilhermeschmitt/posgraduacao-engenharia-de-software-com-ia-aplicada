import type { ReasoningStrategy } from '../agents/types.js';
import type { Database } from '../models/database.js';
import type { Scenario } from './scenarios.js';
import { readSnapshot } from './store.js';
import { formatTable, type BenchRow } from './table.js';

type BenchOptions = {
  scenarios: readonly Scenario[];
  strategies: readonly { label: string; create: (db: Database) => ReasoningStrategy }[];
  createDb: () => Promise<Database>;
  write: (text: string) => void;
};

/** Cada combinação roda sobre uma base nova; o acerto vem do estado dela depois da execução. */
export async function runBench({ scenarios, strategies, createDb, write }: BenchOptions) {
  const rows: BenchRow[] = [];
  const notes: string[] = [];

  for (const scenario of scenarios) {
    for (const { label, create } of strategies) {
      const row: BenchRow = { scenario: `${scenario.id} ${scenario.name}`, strategy: label, ok: false };
      const db = await createDb();
      try {
        const { answer, metrics } = await create(db).run(scenario.input);
        const check = scenario.check(await readSnapshot(db), answer);
        Object.assign(row, { ok: check.ok, llmCalls: metrics.llmCalls, latencyMs: metrics.latencyMs });
        if (!check.ok) notes.push(`${row.scenario} (${label}): ${check.reason}`);
      } catch (error) {
        row.error = error instanceof Error ? error.message : String(error);
        notes.push(`${row.scenario} (${label}): falha — ${row.error}`);
      } finally {
        await db.sequelize.close();
      }
      rows.push(row);
    }
  }

  write(`\n${formatTable(rows)}`);
  if (notes.length > 0) write(`\nMotivos:\n${notes.map((note) => `- ${note}`).join('\n')}`);
  return { rows, exitCode: rows.some((row) => row.error) ? (1 as const) : (0 as const) };
}
