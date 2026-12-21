import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createDatabase, type Database } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';
import { IncidentAlreadyResolvedError, IncidentNotFoundError, ServiceNotFoundError } from '../../src/services/errors.js';
import { listAlerts, listIncidents, openIncident, resolveIncident } from '../../src/services/ops-service.js';

let db: Database;
beforeEach(async () => {
  db = createDatabase();
  await seedDatabase(db);
});
afterEach(() => db.sequelize.close());

test('listAlerts filtra por status e ordena por id', async () => {
  assert.deepEqual((await listAlerts(db, 'firing')).map((a) => a.id), [1, 2, 3]);
  assert.deepEqual((await listAlerts(db, 'resolved')).map((a) => a.id), [4, 5, 6]);
  assert.equal((await listAlerts(db)).length, 6);
  assert.equal((await listAlerts(db))[0]?.service, 'payments');
});

test('abre e resolve um incidente', async () => {
  const opened = await openIncident(db, { title: 'Erros 5xx', service: 'payments', severity: 'critical' });
  assert.deepEqual(opened, { id: 1, service: 'payments', title: 'Erros 5xx', severity: 'critical', status: 'open' });

  assert.equal((await resolveIncident(db, opened.id)).status, 'resolved');
  await assert.rejects(resolveIncident(db, opened.id), IncidentAlreadyResolvedError);
});

test('erros não alteram dados', async () => {
  await assert.rejects(openIncident(db, { title: 'x', service: 'nao-existe', severity: 'low' }), ServiceNotFoundError);
  await assert.rejects(resolveIncident(db, 99), IncidentNotFoundError);
  assert.equal(await db.Incident.count(), 0);
});

test('listIncidents devolve os incidentes por id, com o estado atual', async () => {
  assert.deepEqual(await listIncidents(db), []);
  await openIncident(db, { title: 'a', service: 'payments', severity: 'low' });
  await openIncident(db, { title: 'b', service: 'search', severity: 'high' });
  await resolveIncident(db, 1);

  const incidents = await listIncidents(db);
  assert.deepEqual(incidents.map((i) => [i.id, i.service, i.status]), [[1, 'payments', 'resolved'], [2, 'search', 'open']]);
});
