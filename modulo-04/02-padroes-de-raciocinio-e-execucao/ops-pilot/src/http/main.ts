import { createDefaultRegistry } from '../agents/index.js';
import { createModel, ModelConfigError } from '../agents/model.js';
import { createTools } from '../agents/tools.js';
import { createDatabase } from '../models/database.js';
import { seedDatabase } from '../models/seed.js';
import { createApp } from './server.js';

const MAX_ITERATIONS = 8;

try {
  const model = createModel();
  const db = createDatabase();
  await seedDatabase(db);
  const registry = createDefaultRegistry({ model, tools: createTools(db), maxIterations: MAX_ITERATIONS });
  const port = Number(process.env.PORT ?? 3000);
  createApp({ registry }).listen(port, () => console.log(`OpsPilot ouvindo em http://localhost:${port}`));
} catch (error) {
  if (!(error instanceof ModelConfigError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
