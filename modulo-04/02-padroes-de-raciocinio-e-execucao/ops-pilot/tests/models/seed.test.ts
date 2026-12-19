import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDatabase } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';

test('seed grava 5 serviços e 6 alertas, sem duplicar ao repetir', async () => {
  const db = createDatabase();
  try {
    await seedDatabase(db);
    await seedDatabase(db);

    assert.equal(await db.Service.count(), 5);
    assert.equal(await db.Alert.count(), 6);
    assert.equal(await db.Alert.count({ where: { status: 'firing' } }), 3);
    assert.equal(await db.Alert.count({ where: { status: 'resolved' } }), 3);
    assert.equal(await db.Incident.count(), 0);
  } finally {
    await db.sequelize.close();
  }
});
