import { z } from 'zod';
import { DEFAULT_STRATEGY } from '../agents/index.js';

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1),
  strategy: z.string().default(DEFAULT_STRATEGY),
  reflect: z.boolean().default(false),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

const traceEventSchema = z.union([
  z.object({ type: z.enum(['thought', 'critique', 'answer']), content: z.string() }),
  z.object({ type: z.literal('plan'), steps: z.array(z.string()) }),
  z.object({ type: z.literal('action'), tool: z.string(), args: z.record(z.string(), z.unknown()) }),
  z.object({ type: z.literal('observation'), tool: z.string(), content: z.string() }),
]);

/** `reflection` (se existir no resultado) fica fora do contrato: o zod remove chaves extras. */
export const chatResponseSchema = z.object({
  answer: z.string(),
  trace: z.array(traceEventSchema),
  metrics: z.object({ llmCalls: z.number(), latencyMs: z.number() }),
});

export type ChatResponse = z.infer<typeof chatResponseSchema>;
