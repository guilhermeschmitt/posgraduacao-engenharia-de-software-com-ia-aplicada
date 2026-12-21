import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { AIMessage } from '@langchain/core/messages';
import { createDatabase, type Database } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';
import { createPlanAndExecuteStrategy } from '../../src/agents/plan-execute.js';
import { callTool, FakeModel, reply } from '../helpers/fake-model.js';
import { createTools } from '../../src/agents/tools.js';

let db: Database;
beforeEach(async () => {
  db = createDatabase();
  await seedDatabase(db);
});
afterEach(() => db.sequelize.close());

const run = (model: FakeModel, maxIterations = 8) =>
  createPlanAndExecuteStrategy({ model, tools: createTools(db), maxIterations }).run('pedido');

const replan = (remainingSteps: string[], answer?: string) => reply({ critique: 'ok', remainingSteps, answer });
const types = (trace: { type: string }[]) => trace.map((event) => event.type);

test('planeja, executa passo a passo, revisa o plano e encerra', async () => {
  const model = new FakeModel([
    reply({ steps: ['listar', 'abrir', 'descartar'] }),
    callTool('list_alerts', {}),
    reply('3 alertas'),
    replan(['abrir incidente crítico']),
    callTool('open_incident', { title: 'Erros 5xx', service: 'payments', severity: 'critical' }),
    reply('incidente 1'),
    replan([], 'Incidente 1 aberto'),
  ]);
  const result = await run(model);

  assert.deepEqual(types(result.trace), [
    'plan',
    'action', 'observation', 'critique', 'plan',
    'action', 'observation', 'critique', 'answer',
  ]);
  assert.equal(result.answer, 'Incidente 1 aberto');
  assert.equal(result.metrics.llmCalls, 7);
  assert.equal(await db.Incident.count(), 1);
});

/** Roteiro sem fim: planner, depois executor e replanner alternados. */
const endless = (steps: string[]) =>
  new FakeModel((call): AIMessage => {
    if (call === 0) return reply({ steps });
    return call % 2 === 1 ? reply(`feito ${call}`) : replan(steps.slice(call / 2));
  });

test('executa no máximo 8 passos e informa os pendentes', async () => {
  const steps = Array.from({ length: 10 }, (_, index) => `passo ${index + 1}`);
  const result = await run(endless(steps), 50);

  assert.equal(result.metrics.llmCalls, 1 + 8 * 2);
  assert.match(result.answer, /limite de 8 passos/);
  assert.match(result.answer, /- passo 9\n- passo 10/);
  assert.equal(result.trace.at(-1)?.type, 'answer');
});

test('respeita maxIterations como número de passos', async () => {
  const result = await run(endless(['a', 'b']), 1);

  assert.equal(result.metrics.llmCalls, 3);
  assert.match(result.answer, /limite de 1 passos[\s\S]*- b/);
});

test('passo que não converge para em 3 chamadas e segue para a revisão', async () => {
  const model = new FakeModel((call) => {
    if (call === 0) return reply({ steps: ['listar'] });
    return call <= 3 ? callTool('list_alerts', {}, `c${call}`) : replan([]);
  });
  const result = await run(model);

  assert.equal(result.metrics.llmCalls, 5);
  assert.match(result.answer, /Passo interrompido após 3 chamadas/);
});

test('sem replanner: executa o plano inicial sem revisão e responde com o último passo', async () => {
  const model = new FakeModel([
    reply({ steps: ['listar', 'abrir'] }),
    callTool('list_alerts', {}),
    reply('3 alertas'),
    callTool('open_incident', { title: 'Erros 5xx', service: 'payments', severity: 'critical' }),
    reply('incidente 1 aberto; sobraram 2'),
  ]);
  const result = await createPlanAndExecuteStrategy({
    model,
    tools: createTools(db),
    maxIterations: 8,
    replanner: false,
  }).run('pedido');

  assert.deepEqual(types(result.trace), ['plan', 'action', 'observation', 'action', 'observation', 'answer']);
  assert.equal(result.answer, 'incidente 1 aberto; sobraram 2');
  assert.equal(result.metrics.llmCalls, 1 + 2 + 2);
  assert.equal(await db.Incident.count(), 1);
});

test('sem replanner: o limite de passos ainda vale e os pendentes são informados', async () => {
  const model = new FakeModel((call) => (call === 0 ? reply({ steps: ['a', 'b', 'c'] }) : reply(`feito ${call}`)));
  const result = await createPlanAndExecuteStrategy({
    model,
    tools: createTools(db),
    maxIterations: 2,
    replanner: false,
  }).run('pedido');

  assert.equal(result.metrics.llmCalls, 1 + 2);
  assert.match(result.answer, /limite de 2 passos[\s\S]*- c/);
});
