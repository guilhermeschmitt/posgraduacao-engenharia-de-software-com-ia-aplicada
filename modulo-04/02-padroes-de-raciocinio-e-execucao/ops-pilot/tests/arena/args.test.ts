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

test('aceita as variantes com reflexão sem mudar o padrão', () => {
  assert.deepEqual(
    parseArenaArgs(['--strategies', 'react,reflect:react,reflect:plan-and-execute', 'oi']).strategies,
    ['react', 'reflect:react', 'reflect:plan-and-execute'],
  );
  assert.deepEqual(parseArenaArgs(['oi']).strategies, ['react', 'plan-and-execute']);
});

test('recusa variante de reflexão desconhecida ou repetida e lista os valores aceitos', () => {
  for (const strategies of ['reflect:foo', 'reflect:react,reflect:react', 'reflect:']) {
    assert.throws(
      () => parseArenaArgs(['--strategies', strategies, 'x']),
      (error: unknown) =>
        error instanceof ArenaArgsError && /reflect:react/.test(error.message) && /reflect:plan-and-execute/.test(error.message),
    );
  }
});
