import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BenchArgsError, parseBenchArgs } from '../../src/bench/args.js';

test('padrões: todos os cenários, com replanner', () => {
  assert.deepEqual(parseBenchArgs([]), { scenarios: [1, 2, 3], replanner: true });
});

test('lê --scenario e --no-replanner', () => {
  assert.deepEqual(parseBenchArgs(['--scenario', '2']), { scenarios: [2], replanner: true });
  assert.deepEqual(parseBenchArgs(['--scenario', '3,1', '--no-replanner']), { scenarios: [1, 3], replanner: false });
  assert.deepEqual(parseBenchArgs(['--scenario', 'all']), { scenarios: [1, 2, 3], replanner: true });
});

test('recusa valores inválidos indicando os aceitos', () => {
  for (const argv of [['--scenario', '4'], ['--scenario', 'x'], ['--scenario', ''], ['--scenario', '1,1'], ['--outra'], ['posicional']]) {
    assert.throws(
      () => parseBenchArgs(argv),
      (error: unknown) => error instanceof BenchArgsError && /--scenario/.test(error.message),
      argv.join(' '),
    );
  }
});
