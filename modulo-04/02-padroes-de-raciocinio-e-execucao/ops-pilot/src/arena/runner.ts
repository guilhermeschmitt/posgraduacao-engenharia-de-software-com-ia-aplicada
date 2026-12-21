import { formatTrace } from '../agents/trace.js';
import type { ReasoningStrategy } from '../agents/types.js';
import type { StrategyName } from './args.js';
import type { Database } from '../models/database.js';

type ArenaOptions = {
  input: string;
  strategies: readonly StrategyName[];
  factories: Record<StrategyName, (db: Database) => ReasoningStrategy>;
  createDb: () => Promise<Database>;
  write: (text: string) => void;
};

/** Roda cada estratégia sobre uma base própria e devolve o código de saída. */
export async function runArena({ input, strategies, factories, createDb, write }: ArenaOptions): Promise<0 | 1> {
  let exitCode: 0 | 1 = 0;

  for (const name of strategies) {
    write(`\n=== ${name} ===`);
    let db: Database | undefined;
    try {
      db = await createDb();
      const { answer, trace, metrics, reflection } = await factories[name](db).run(input);
      write(formatTrace(trace));
      write(`\nResposta: ${answer}`);
      write(`llmCalls: ${metrics.llmCalls} | latencyMs: ${metrics.latencyMs}`);
      if (reflection) write(`aprovada: ${reflection.approved ? 'sim' : 'não'} | reflexões: ${reflection.reflections}`);
    } catch (error) {
      exitCode = 1;
      write(`Falha na estratégia: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await db?.sequelize.close();
    }
  }
  return exitCode;
}
