import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { createDatabase } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';
import { createTools } from '../../src/agents/tools.js';

test('ferramentas validam argumentos e devolvem JSON ou erro de domínio', async () => {
  const db = createDatabase();
  try {
    await seedDatabase(db);
    const [list, open, resolve] = createTools(db);
    assert.ok(list && open && resolve);
    const run = (target: StructuredToolInterface, args: object) => target.invoke(args) as Promise<string>;

    assert.equal(JSON.parse(await run(list, {})).length, 3);
    assert.equal(JSON.parse(await run(list, { status: 'all' })).length, 6);
    await assert.rejects(run(list, { status: 'xyz' }));
    await assert.rejects(run(open, { title: ' ', service: 'payments', severity: 'low' }));
    await assert.rejects(run(resolve, { id: -1 }));
    assert.match(await run(open, { title: 't', service: 'nada', severity: 'low' }), /^Error: Serviço não encontrado/);
    assert.match(await run(resolve, { id: 7 }), /^Error: Incidente não encontrado/);
    assert.equal(await db.Incident.count(), 0);
  } finally {
    await db.sequelize.close();
  }
});
