import { ChatOpenAI } from '@langchain/openai';
import { z } from 'zod';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export class ModelConfigError extends Error {
  override name = 'ModelConfigError';
}

const envSchema = z.object({
  OPENROUTER_API_KEY: z.string().trim().min(1),
  OPENROUTER_MODEL: z.string().trim().min(1),
});

export function parseModelEnv(env: Record<string, string | undefined>) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new ModelConfigError(`Variáveis de ambiente ausentes: ${missing} (ver .env.example)`);
  }
  return { apiKey: parsed.data.OPENROUTER_API_KEY, model: parsed.data.OPENROUTER_MODEL };
}

export function createModel(env: Record<string, string | undefined> = process.env): ChatOpenAI {
  const { apiKey, model } = parseModelEnv(env);
  return new ChatOpenAI({
    model,
    apiKey,
    configuration: { baseURL: OPENROUTER_BASE_URL },
    temperature: 0,
  });
}
