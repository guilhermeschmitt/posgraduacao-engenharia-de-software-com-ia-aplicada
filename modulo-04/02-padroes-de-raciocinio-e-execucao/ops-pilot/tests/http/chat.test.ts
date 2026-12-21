import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import { createStrategyRegistry, type StrategyFactory } from '../../src/agents/index.js';
import type { ReasoningStrategy, RunResult } from '../../src/agents/types.js';
import { createApp } from '../../src/http/server.js';

const result = (answer: string): RunResult => ({
  answer,
  trace: [{ type: 'answer', content: answer }],
  metrics: { llmCalls: 1, latencyMs: 7 },
  reflection: { approved: true, reflections: 0 },
});
const fake = (name: string, run?: (input: string) => Promise<RunResult>): ReasoningStrategy => ({
  name,
  run: run ?? (async (input) => result(`${name}:${input}`)),
});

const servers: Server[] = [];
after(() => Promise.all(servers.map((s) => new Promise((done) => s.close(done)))));

async function start(factories: Record<string, StrategyFactory>, timeoutMs?: number) {
  const registry = createStrategyRegistry({
    factories,
    reflect: (s) => fake(`reflect(${s.name})`, async (input) => result(`reflect(${s.name}):${input}`)),
  });
  const server = createApp({ registry, timeoutMs }).listen(0);
  servers.push(server);
  await new Promise((ready) => server.once('listening', ready));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/chat`;
  return (body: string | object, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
    fetch(url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

const base = { react: () => fake('react'), outra: () => fake('outra') };

test('200: sem strategy usa react e devolve só answer, trace e metrics', async () => {
  const post = await start(base);
  const res = await post({ message: 'oi' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    answer: 'react:oi',
    trace: [{ type: 'answer', content: 'react:oi' }],
    metrics: { llmCalls: 1, latencyMs: 7 },
  });
});

test('200: strategy explícita e reflect', async () => {
  const post = await start(base);
  assert.equal(((await (await post({ message: 'x', strategy: 'outra' })).json()) as RunResult).answer, 'outra:x');
  assert.equal(
    ((await (await post({ message: 'x', reflect: true })).json()) as RunResult).answer,
    'reflect(react):x',
  );
  assert.equal(((await (await post({ message: 'x', reflect: false })).json()) as RunResult).answer, 'react:x');
});

test('400: corpos inválidos trazem issues com o campo', async () => {
  const post = await start(base);
  const cases: [object, string][] = [
    [{}, 'message'],
    [{ message: '' }, 'message'],
    [{ message: '   ' }, 'message'],
    [{ message: 1 }, 'message'],
    [{ message: 'x', strategy: 3 }, 'strategy'],
    [{ message: 'x', reflect: 'sim' }, 'reflect'],
  ];
  for (const [body, field] of cases) {
    const res = await post(body);
    assert.equal(res.status, 400);
    const { issues } = (await res.json()) as { issues: { path: string[] }[] };
    assert.equal(issues[0]?.path[0], field);
  }
});

test('400: JSON malformado, corpo vazio e sem Content-Type JSON', async () => {
  const post = await start(base);
  assert.equal((await post('{nope')).status, 400);
  assert.equal((await post('')).status, 400);
  assert.equal((await post('{"message":"oi"}', { 'content-type': 'text/plain' })).status, 400);
});

test('422: estratégia desconhecida não executa nada', async () => {
  let created = 0;
  const post = await start({ react: () => (created++, fake('react')) });
  for (const strategy of ['nope', 'React']) {
    const res = await post({ message: 'x', strategy });
    assert.equal(res.status, 422);
    assert.deepEqual(((await res.json()) as { available: string[] }).available, ['react']);
  }
  assert.equal(created, 0);
});

test('504: execução que passa do limite', async () => {
  const post = await start({ react: () => fake('react', () => new Promise(() => {})) }, 50);
  const started = Date.now();
  const res = await post({ message: 'x' });
  assert.equal(res.status, 504);
  assert.ok(Date.now() - started < 1050);
});

test('requisições concorrentes têm limites independentes', async () => {
  const slow = () => fake('slow', () => new Promise(() => {}));
  const post = await start({ react: () => fake('react'), slow }, 50);
  const [fast, late] = await Promise.all([post({ message: 'x' }), post({ message: 'x', strategy: 'slow' })]);
  assert.equal(fast.status, 200);
  assert.equal(late.status, 504);
});

test('500: erro inesperado não vaza a mensagem', async () => {
  const post = await start({ react: () => fake('react', () => Promise.reject(new Error('segredo interno'))) });
  const originalError = console.error;
  console.error = () => {};
  try {
    const res = await post({ message: 'x' });
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: 'internal error' });
  } finally {
    console.error = originalError;
  }
});

test('estratégia nova no registro é aceita sem mexer no endpoint', async () => {
  const post = await start({ ...base, nova: () => fake('nova') });
  const res = await post({ message: 'x', strategy: 'nova' });
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as RunResult).answer, 'nova:x');
});
