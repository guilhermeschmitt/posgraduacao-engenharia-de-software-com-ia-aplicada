import express, { type ErrorRequestHandler } from 'express';
import type { StrategyRegistry } from '../agents/index.js';
import type { RunResult } from '../agents/types.js';
import { ChatTimeoutError, InvalidBodyError, toHttpError } from './errors.js';
import { chatRequestSchema, chatResponseSchema } from './schema.js';

export const DEFAULT_TIMEOUT_MS = 180_000;

export type AppConfig = { registry: StrategyRegistry; timeoutMs?: number };

/** Limita a espera; a execução em andamento não é cancelada (fora do escopo). */
async function withTimeout(run: Promise<RunResult>, timeoutMs: number): Promise<RunResult> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ChatTimeoutError(timeoutMs)), timeoutMs);
  });
  try {
    return await Promise.race([run, limit]);
  } finally {
    clearTimeout(timer);
  }
}

export function createApp({ registry, timeoutMs = DEFAULT_TIMEOUT_MS }: AppConfig) {
  const app = express();
  app.use(express.json());

  app.post('/chat', async (req, res, next) => {
    try {
      const { message, strategy, reflect } = chatRequestSchema.parse(req.body);
      const selected = registry.resolve(strategy, reflect);
      const result = await withTimeout(selected.run(message), timeoutMs);
      res.status(200).json(chatResponseSchema.parse(result));
    } catch (error) {
      next(error);
    }
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    // Falha do parser JSON do Express (corpo malformado).
    const parsed = error?.type === 'entity.parse.failed' ? new InvalidBodyError('corpo não é um JSON válido') : error;
    const { status, body } = toHttpError(parsed);
    if (status === 500) console.error(error);
    res.status(status).json(body);
  };
  app.use(onError);

  return app;
}
