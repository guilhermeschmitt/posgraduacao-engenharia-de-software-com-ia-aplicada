import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatRequestSchema, chatResponseSchema } from '../../src/http/schema.js';

test('aplica padrões e ignora campos extras', () => {
  assert.deepEqual(chatRequestSchema.parse({ message: '  oi ', extra: 1 }), {
    message: 'oi',
    strategy: 'react',
    reflect: false,
  });
});

test('rejeita corpos inválidos apontando o campo', () => {
  const bad: [unknown, string][] = [
    [{}, 'message'],
    [{ message: '' }, 'message'],
    [{ message: '   ' }, 'message'],
    [{ message: 1 }, 'message'],
    [{ message: 'x', strategy: 2 }, 'strategy'],
    [{ message: 'x', reflect: 'sim' }, 'reflect'],
  ];
  for (const [body, field] of bad) {
    const result = chatRequestSchema.safeParse(body);
    assert.equal(result.success, false);
    assert.equal(result.error?.issues[0]?.path[0], field);
  }
});

test('resposta descarta reflection', () => {
  const out = chatResponseSchema.parse({
    answer: 'a',
    trace: [{ type: 'answer', content: 'a' }],
    metrics: { llmCalls: 1, latencyMs: 2 },
    reflection: { approved: true, reflections: 0 },
  });
  assert.deepEqual(Object.keys(out), ['answer', 'trace', 'metrics']);
});
