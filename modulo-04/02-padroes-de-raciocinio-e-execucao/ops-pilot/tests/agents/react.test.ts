import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createDatabase, type Database } from '../../src/models/database.js';
import { seedDatabase } from '../../src/models/seed.js';
import { createReactStrategy } from '../../src/agents/react.js';
import { callTool, FakeModel, reply } from '../helpers/fake-model.js';
import { createTools } from '../../src/agents/tools.js';

let db: Database;
beforeEach(async () => {
  db = createDatabase();
  await seedDatabase(db);
});
afterEach(() => db.sequelize.close());

const run = (model: FakeModel, maxIterations = 8) =>
  createReactStrategy({ model, tools: createTools(db), maxIterations }).run('o que está disparando?');

const loop = () => new FakeModel((call) => callTool('list_alerts', {}, `c${call}`));
const types = (trace: { type: string }[]) => trace.map((event) => event.type);

test('captura ação, observação e resposta, contando as chamadas', async () => {
  const result = await run(new FakeModel([callTool('list_alerts', { status: 'firing' }), reply('3 alertas')]));

  assert.deepEqual(types(result.trace), ['action', 'observation', 'answer']);
  assert.equal(result.answer, '3 alertas');
  assert.equal(result.metrics.llmCalls, 2);
});

test('para exatamente no limite e declara a interrupção', async () => {
  const model = loop();
  const result = await run(model, 2);

  assert.equal(model.calls, 2);
  assert.equal(result.metrics.llmCalls, 2);
  assert.match(result.answer, /limite de 2 iterações/);
  assert.deepEqual(types(result.trace), ['action', 'observation', 'action', 'observation', 'answer']);
});

test('limite alto não esbarra no recursionLimit', async () => {
  const result = await run(loop(), 50);
  assert.equal(result.metrics.llmCalls, 50);
});

test('resposta no último turno permitido não conta como interrupção', async () => {
  const result = await run(new FakeModel([callTool('list_alerts', {}), reply('ok')]), 2);
  assert.equal(result.answer, 'ok');
});

test('argumento inválido volta como observação', async () => {
  const result = await run(new FakeModel([callTool('list_alerts', { status: 'xyz' }), reply('corrigido')]));
  const observation = result.trace.find((event) => event.type === 'observation');

  assert.match(observation?.content ?? '', /error/i);
  assert.equal(result.answer, 'corrigido');
});
