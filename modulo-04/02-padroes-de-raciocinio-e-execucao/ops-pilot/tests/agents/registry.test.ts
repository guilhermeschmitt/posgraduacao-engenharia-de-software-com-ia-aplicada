import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultRegistry, createStrategyRegistry, UnknownStrategyError } from '../../src/agents/index.js';
import type { ReasoningStrategy } from '../../src/agents/types.js';
import { FakeModel } from '../helpers/fake-model.js';

const fake = (name: string): ReasoningStrategy => ({
  name,
  run: async () => ({ answer: name, trace: [], metrics: { llmCalls: 0, latencyMs: 0 } }),
});
const reflect = (s: ReasoningStrategy): ReasoningStrategy => fake(`reflect:${s.name}`);

const registry = () => createStrategyRegistry({ factories: { a: () => fake('a'), b: () => fake('b') }, reflect });

test('resolve devolve a estratégia registrada e lista os nomes', () => {
  const r = registry();
  assert.deepEqual(r.names(), ['a', 'b']);
  assert.equal(r.resolve('b', false).name, 'b');
});

test('reflect=true envolve a base com a Reflection', () => {
  assert.equal(registry().resolve('a', true).name, 'reflect:a');
});

test('nome desconhecido lança UnknownStrategyError sem normalizar caixa', () => {
  for (const name of ['A', 'zzz', 'toString', '']) {
    assert.throws(
      () => registry().resolve(name, false),
      (e) => e instanceof UnknownStrategyError && e.available.join() === 'a,b',
    );
  }
});

test('a fábrica roda a cada resolve', () => {
  let calls = 0;
  const r = createStrategyRegistry({ factories: { a: () => (calls++, fake('a')) }, reflect });
  r.resolve('a', false);
  r.resolve('a', true);
  assert.equal(calls, 2);
});

test('registro padrão expõe react e plan-and-execute', () => {
  const r = createDefaultRegistry({ model: new FakeModel([]), tools: [], maxIterations: 3 });
  assert.deepEqual(r.names(), ['react', 'plan-and-execute']);
  assert.equal(r.resolve('react', false).name, 'react');
});
