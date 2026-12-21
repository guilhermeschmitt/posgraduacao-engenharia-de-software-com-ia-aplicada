import { createModel, ModelConfigError } from './agents/model.js';
import { createPlanAndExecuteStrategy } from './agents/plan-execute.js';
import { createReactStrategy } from './agents/react.js';
import { createTools } from './agents/tools.js';
import { BenchArgsError, parseBenchArgs } from './bench/args.js';
import { runBench } from './bench/runner.js';
import { SCENARIOS } from './bench/scenarios.js';
import { createBenchDatabase } from './bench/store.js';
import type { Database } from './models/database.js';

const MAX_ITERATIONS = 8;

try {
  const { scenarios, replanner } = parseBenchArgs(process.argv.slice(2));
  const model = createModel();
  const options = (db: Database) => ({ model, tools: createTools(db), maxIterations: MAX_ITERATIONS });

  const { exitCode } = await runBench({
    scenarios: SCENARIOS.filter((scenario) => scenarios.includes(scenario.id)),
    strategies: [
      { label: 'react', create: (db) => createReactStrategy(options(db)) },
      {
        label: replanner ? 'plan-and-execute' : 'plan-and-execute (sem replanner)',
        create: (db) => createPlanAndExecuteStrategy({ ...options(db), replanner }),
      },
    ],
    createDb: createBenchDatabase,
    write: console.log,
  });
  process.exitCode = exitCode;
} catch (error) {
  if (!(error instanceof BenchArgsError || error instanceof ModelConfigError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
