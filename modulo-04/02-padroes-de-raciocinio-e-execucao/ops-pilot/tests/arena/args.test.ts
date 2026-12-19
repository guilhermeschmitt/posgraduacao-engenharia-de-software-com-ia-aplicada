import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ArenaArgsError, parseArenaArgs } from '../../src/arena/args.js';

test('aplica os padrões e lê as flags', () => {
  assert.deepEqual(parseArenaArgs(['oi']), {
    input: 'oi',
    strategies: ['react', 'plan-and-execute'],
    maxIterations: 8,
  });
  assert.deepEqual(parseArenaArgs(['--strategies', 'react', '--max-iterations', '3', 'oi']), {
    input: 'oi',
    strategies: ['react'],
    maxIterations: 3,
  });
});

test('recusa argumentos inválidos indicando os valores aceitos', () => {
  const invalid = [
    [],
    ['a', 'b'],
    ['--strategies', 'foo', 'x'],
    ['--strategies', 'react,react', 'x'],
    ['--max-iterations', '0', 'x'],
    ['--max-iterations', '51', 'x'],
    ['--max-iterations', '1.5', 'x'],
    ['--outra', 'x'],
  ];
  for (const argv of invalid) {
    assert.throws(
      () => parseArenaArgs(argv),
      (error: Error) => error instanceof ArenaArgsError && error.message.includes('react,plan-and-execute'),
      argv.join(' '),
    );
  }
});
