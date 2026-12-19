import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReasoningStrategy } from '../../src/agents/types.js';
import { runArena } from '../../src/arena/runner.js';
import { createDatabase, type Database } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';
import { openIncident } from '../../src/services/ops-service.js';

async function createDb() {
  const db = createDatabase();
  await seedDatabase(db);
  return db;
}

const counting = (db: Database): ReasoningStrategy => ({
  name: 'teste',
  async run() {
    await openIncident(db, { title: 't', service: 'search', severity: 'low' });
    const answer = `incidentes: ${await db.Incident.count()}`;
    return { answer, trace: [{ type: 'answer', content: answer }], metrics: { llmCalls: 1, latencyMs: 2 } };
  },
});

const failing = (): ReasoningStrategy => ({
  name: 'falha',
  run: () => Promise.reject(new Error('provedor fora')),
});

const arena = async (factories: Parameters<typeof runArena>[0]['factories']) => {
  const output: string[] = [];
  const code = await runArena({
    input: 'x',
    strategies: ['react', 'plan-and-execute'],
    factories,
    createDb,
    write: (text) => output.push(text),
  });
  return { code, output: output.join('\n') };
};

test('cada estratégia parte do mesmo estado inicial', async () => {
  const { code, output } = await arena({ react: counting, 'plan-and-execute': counting });

  assert.equal(code, 0);
  assert.equal(output.match(/Resposta: incidentes: 1/g)?.length, 2);
  assert.match(output, /llmCalls: 1 \| latencyMs: 2/);
});

test('falha de uma estratégia não impede as demais', async () => {
  const { code, output } = await arena({ react: failing, 'plan-and-execute': counting });

  assert.equal(code, 1);
  assert.match(output, /provedor fora/);
  assert.match(output, /Resposta: incidentes: 1/);
});
