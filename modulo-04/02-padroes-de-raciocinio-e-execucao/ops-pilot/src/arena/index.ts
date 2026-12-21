import { createModel, ModelConfigError } from '../agents/model.js';
import { createPlanAndExecuteStrategy } from '../agents/plan-execute.js';
import { createReactStrategy } from '../agents/react.js';
import { withReflection } from '../agents/reflection.js';
import { createTools } from '../agents/tools.js';
import { ArenaArgsError, parseArenaArgs } from './args.js';
import { runArena } from './runner.js';
import { createDatabase, type Database } from '../models/database.js';
import { seedDatabase } from '../models/seed.js';

try {
  const { input, strategies, maxIterations } = parseArenaArgs(process.argv.slice(2));
  const model = createModel();
  const options = (db: Database) => ({ model, tools: createTools(db), maxIterations });

  process.exitCode = await runArena({
    input,
    strategies,
    factories: {
      react: (db) => createReactStrategy(options(db)),
      'plan-and-execute': (db) => createPlanAndExecuteStrategy(options(db)),
      'reflect:react': (db) => withReflection(createReactStrategy(options(db)), { model }),
      'reflect:plan-and-execute': (db) => withReflection(createPlanAndExecuteStrategy(options(db)), { model }),
    },
    createDb: async () => {
      const db = createDatabase();
      await seedDatabase(db);
      return db;
    },
    write: console.log,
  });
} catch (error) {
  if (!(error instanceof ArenaArgsError || error instanceof ModelConfigError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
