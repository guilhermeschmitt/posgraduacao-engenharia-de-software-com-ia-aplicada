import { parseArgs } from 'node:util';
import { z } from 'zod';
import { SCENARIOS } from './scenarios.js';

export class BenchArgsError extends Error {
  override name = 'BenchArgsError';
}

const IDS = SCENARIOS.map((scenario) => scenario.id);
const USAGE = `Uso: npm run bench -- [--scenario ${IDS.join('|')}|${IDS.join(',')}|all] [--no-replanner]`;

const scenarioSchema = z
  .string()
  .transform((value) => (value === 'all' ? IDS : value.split(',').map((item) => Number(item.trim()))))
  .pipe(
    z
      .array(z.number().refine((id) => IDS.includes(id as never)))
      .min(1)
      .refine((ids) => new Set(ids).size === ids.length),
  )
  .transform((ids) => [...ids].sort((a, b) => a - b));

export type BenchArgs = { scenarios: number[]; replanner: boolean };

export function parseBenchArgs(argv: string[]): BenchArgs {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      allowPositionals: false,
      options: { scenario: { type: 'string', default: 'all' }, 'no-replanner': { type: 'boolean', default: false } },
    }));
  } catch (error) {
    throw new BenchArgsError(`${(error as Error).message}\n${USAGE}`);
  }
  const scenarios = scenarioSchema.safeParse(values.scenario);
  if (!scenarios.success) throw new BenchArgsError(`Argumentos inválidos: --scenario\n${USAGE}`);
  return { scenarios: scenarios.data, replanner: !values['no-replanner'] };
}
