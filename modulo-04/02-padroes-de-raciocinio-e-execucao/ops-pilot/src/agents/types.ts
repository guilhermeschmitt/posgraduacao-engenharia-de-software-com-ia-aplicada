import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { StructuredToolInterface } from '@langchain/core/tools';

export type TraceEvent =
  | { type: 'thought' | 'critique' | 'answer'; content: string }
  | { type: 'plan'; steps: string[] }
  | { type: 'action'; tool: string; args: Record<string, unknown> }
  | { type: 'observation'; tool: string; content: string };

export type Metrics = { llmCalls: number; latencyMs: number };

/** Preenchido só pela camada Reflection. `reflections` = regenerações feitas. */
export type ReflectionInfo = { approved: boolean; reflections: number };

export type RunResult = { answer: string; trace: TraceEvent[]; metrics: Metrics; reflection?: ReflectionInfo };

export interface ReasoningStrategy {
  readonly name: string;
  run(input: string): Promise<RunResult>;
}

export type StrategyOptions = {
  model: BaseChatModel;
  tools: StructuredToolInterface[];
  maxIterations: number;
};
