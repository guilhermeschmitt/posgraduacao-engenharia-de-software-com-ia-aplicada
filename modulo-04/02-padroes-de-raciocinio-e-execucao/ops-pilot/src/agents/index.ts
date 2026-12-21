import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { createPlanAndExecuteStrategy } from './plan-execute.js';
import { createReactStrategy } from './react.js';
import { withReflection } from './reflection.js';
import type { ReasoningStrategy, StrategyOptions } from './types.js';

export const DEFAULT_STRATEGY = 'react';

export class UnknownStrategyError extends Error {
  override name = 'UnknownStrategyError';

  constructor(
    readonly strategy: string,
    readonly available: readonly string[],
  ) {
    super(`estratégia desconhecida: "${strategy}" (disponíveis: ${available.join(', ')})`);
  }
}

export type StrategyFactory = () => ReasoningStrategy;

export type StrategyRegistry = {
  names(): string[];
  resolve(name: string, reflect: boolean): ReasoningStrategy;
};

type RegistryConfig = {
  factories: Readonly<Record<string, StrategyFactory>>;
  reflect: (strategy: ReasoningStrategy) => ReasoningStrategy;
};

/** Registro puro nome → estratégia. A fábrica roda a cada `resolve`; `reflect` envolve a base. */
export function createStrategyRegistry({ factories, reflect }: RegistryConfig): StrategyRegistry {
  const names = () => Object.keys(factories);
  return {
    names,
    resolve(name, withReflect) {
      const factory = Object.hasOwn(factories, name) ? factories[name] : undefined;
      if (!factory) throw new UnknownStrategyError(name, names());
      const base = factory();
      return withReflect ? reflect(base) : base;
    },
  };
}

/** Registro real: `react` e `plan-and-execute` (mesmos nomes da arena). */
export function createDefaultRegistry(options: StrategyOptions): StrategyRegistry {
  const model: BaseChatModel = options.model;
  return createStrategyRegistry({
    factories: {
      react: () => createReactStrategy(options),
      'plan-and-execute': () => createPlanAndExecuteStrategy(options),
    },
    reflect: (strategy) => withReflection(strategy, { model }),
  });
}
