import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { UnknownStrategyError } from '../../src/agents/index.js';
import { ChatTimeoutError, InvalidBodyError, toHttpError } from '../../src/http/errors.js';

test('traduz cada erro para seu status', () => {
  const zod = z.object({ a: z.string() }).safeParse({}).error!;
  assert.equal(toHttpError(zod).status, 400);
  assert.equal((toHttpError(zod).body.issues as unknown[]).length, 1);
  assert.equal(toHttpError(new InvalidBodyError('x')).status, 400);
  const unknown = toHttpError(new UnknownStrategyError('x', ['react']));
  assert.equal(unknown.status, 422);
  assert.deepEqual(unknown.body.available, ['react']);
  assert.equal(toHttpError(new ChatTimeoutError(5)).status, 504);
});

test('erro inesperado vira 500 sem vazar detalhes', () => {
  assert.deepEqual(toHttpError(new Error('segredo')), { status: 500, body: { error: 'internal error' } });
});
