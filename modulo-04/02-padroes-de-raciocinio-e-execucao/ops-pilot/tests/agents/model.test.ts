import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createModel, ModelConfigError, parseModelEnv } from '../../src/agents/model.js';

test('nomeia a variável ausente sem expor valores', () => {
  assert.throws(
    () => parseModelEnv({ OPENROUTER_API_KEY: 'segredo', OPENROUTER_MODEL: '' }),
    (error: Error) =>
      error instanceof ModelConfigError && error.message.includes('OPENROUTER_MODEL') && !error.message.includes('segredo'),
  );
});

test('cria o modelo com temperatura 0', () => {
  const model = createModel({ OPENROUTER_API_KEY: 'chave-falsa', OPENROUTER_MODEL: 'fornecedor/modelo' });
  assert.equal(model.model, 'fornecedor/modelo');
  assert.equal(model.temperature, 0);
});
