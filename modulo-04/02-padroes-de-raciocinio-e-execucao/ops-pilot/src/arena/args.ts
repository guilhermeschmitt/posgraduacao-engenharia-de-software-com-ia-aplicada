import { parseArgs } from 'node:util';
import { z } from 'zod';

export const STRATEGY_NAMES = ['react', 'plan-and-execute', 'reflect:react', 'reflect:plan-and-execute'] as const;
/** Padrão: as simples; a reflexão custa mais chamadas e é opt-in. */
export const DEFAULT_STRATEGIES = ['react', 'plan-and-execute'] as const;
export type StrategyName = (typeof STRATEGY_NAMES)[number];

export class ArenaArgsError extends Error {
  override name = 'ArenaArgsError';
}

const USAGE = `Uso: npm run arena -- [--strategies ${STRATEGY_NAMES.join(',')}] [--max-iterations 1..50] "<pedido>"`;

const argsSchema = z.object({
  input: z.string().trim().min(1),
  strategies: z
    .array(z.enum(STRATEGY_NAMES))
    .min(1)
    .refine((names) => new Set(names).size === names.length),
  maxIterations: z.coerce.number().int().min(1).max(50),
});

export type ArenaArgs = z.infer<typeof argsSchema>;

function read(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        strategies: { type: 'string', default: DEFAULT_STRATEGIES.join(',') },
        'max-iterations': { type: 'string', default: '8' },
      },
    });
  } catch (error) {
    throw new ArenaArgsError(`${(error as Error).message}\n${USAGE}`);
  }
}

export function parseArenaArgs(argv: string[]): ArenaArgs {
  const { values, positionals } = read(argv);
  const parsed = argsSchema.safeParse({
    input: positionals.length === 1 ? positionals[0] : '',
    strategies: values.strategies.split(',').map((name) => name.trim()),
    maxIterations: values['max-iterations'],
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].join(', ');
    throw new ArenaArgsError(`Argumentos inválidos: ${fields}\n${USAGE}`);
  }
  return parsed.data;
}
