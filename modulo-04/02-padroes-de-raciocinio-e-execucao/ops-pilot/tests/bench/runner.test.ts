import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReasoningStrategy } from '../../src/agents/types.js';
import { runBench } from '../../src/bench/runner.js';
import { SCENARIOS } from '../../src/bench/scenarios.js';
import { createBenchDatabase } from '../../src/bench/store.js';
import type { Database } from '../../src/models/database.js';
import { openIncident } from '../../src/services/ops-service.js';

const result = (answer: string) => ({ answer, trace: [], metrics: { llmCalls: 2, latencyMs: 7 } });

test('a base do bench tem o seed mais checkout, payment e catalog', async () => {
  const db = await createBenchDatabase();
  const names = (await db.Service.findAll({ order: [['id', 'ASC']] })).map((s) => s.get('name'));
  assert.deepEqual(names.slice(5), ['checkout', 'payment', 'catalog']);
  assert.equal(await db.Incident.count(), 0);
  await db.sequelize.close();
});

test('acerto vem do estado: resposta certa com estado errado reprova, e cada execução parte do zero', async () => {
  const seenIncidents: number[] = [];
  const lying = (db: Database): ReasoningStrategy => ({
    name: 'react',
    async run() {
      seenIncidents.push(await db.Incident.count());
      return result('Há 1 alerta crítico e sobraram 2.');
    },
  });
  const acting = (db: Database): ReasoningStrategy => ({
    name: 'plan-and-execute',
    async run() {
      await openIncident(db, { title: 't', service: 'payments', severity: 'critical' });
      return result('Abri; sobraram 2 alertas.');
    },
  });
  const output: string[] = [];
  const { rows, exitCode } = await runBench({
    scenarios: SCENARIOS.filter((s) => s.id !== 2),
    strategies: [
      { label: 'react', create: lying },
      { label: 'plan-and-execute', create: acting },
    ],
    createDb: createBenchDatabase,
    write: (text) => output.push(text),
  });

  assert.deepEqual(rows.map((row) => [row.scenario, row.strategy, row.ok]), [
    ['1 Direto', 'react', true],
    ['1 Direto', 'plan-and-execute', false], // alterou dados em cenário de leitura
    ['3 Dinâmico', 'react', false], // não abriu incidente
    ['3 Dinâmico', 'plan-and-execute', true],
  ]);
  assert.deepEqual(seenIncidents, [0, 0]);
  assert.equal(exitCode, 0);
  const text = output.join('\n');
  assert.match(text, /Cenário\s+\| Estratégia/);
  assert.match(text, /1 Direto \(plan-and-execute\):/);
});

test('falha de uma combinação não impede as demais e a saída é 1', async () => {
  const output: string[] = [];
  const { rows, exitCode } = await runBench({
    scenarios: [SCENARIOS[0]!],
    strategies: [
      { label: 'react', create: () => ({ name: 'react', run: () => Promise.reject(new Error('provedor fora')) }) },
      { label: 'plan-and-execute', create: () => ({ name: 'plan-and-execute', run: async () => result('1 alerta') }) },
    ],
    createDb: createBenchDatabase,
    write: (text) => output.push(text),
  });

  assert.equal(exitCode, 1);
  assert.equal(rows[0]?.error, 'provedor fora');
  assert.equal(rows[1]?.ok, true);
});
