import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './models/database.js';
import { seedDatabase } from './models/seed.js';

const dataDir = new URL('../data/', import.meta.url);
await mkdir(dataDir, { recursive: true });

const storage = fileURLToPath(new URL('ops-pilot.sqlite', dataDir));
const db = createDatabase(storage);
try {
  await seedDatabase(db);
  const [services, alerts, firing] = await Promise.all([
    db.Service.count(),
    db.Alert.count(),
    db.Alert.count({ where: { status: 'firing' } }),
  ]);
  console.log(`Seed concluído em ${storage}`);
  console.log(`${services} serviços, ${alerts} alertas (${firing} firing, ${alerts - firing} resolved)`);
} finally {
  await db.sequelize.close();
}
