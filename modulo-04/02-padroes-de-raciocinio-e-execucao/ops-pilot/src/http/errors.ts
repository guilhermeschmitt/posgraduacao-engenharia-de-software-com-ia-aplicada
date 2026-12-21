import { ZodError } from 'zod';
import { UnknownStrategyError } from '../agents/index.js';

export class ChatTimeoutError extends Error {
  override name = 'ChatTimeoutError';

  constructor(readonly timeoutMs: number) {
    super(`a execução passou do limite de ${timeoutMs} ms`);
  }
}

/** Corpo que não é JSON válido (ou vazio): vira 400 com um issue sintético. */
export class InvalidBodyError extends Error {
  override name = 'InvalidBodyError';
}

export type HttpError = { status: number; body: Record<string, unknown> };

export function toHttpError(error: unknown): HttpError {
  if (error instanceof ZodError) return { status: 400, body: { issues: error.issues } };
  if (error instanceof InvalidBodyError) {
    return { status: 400, body: { issues: [{ code: 'custom', path: [], message: error.message }] } };
  }
  if (error instanceof UnknownStrategyError) {
    return { status: 422, body: { error: error.message, available: error.available } };
  }
  if (error instanceof ChatTimeoutError) return { status: 504, body: { error: error.message } };
  return { status: 500, body: { error: 'internal error' } };
}
