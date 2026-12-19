import { HumanMessage } from '@langchain/core/messages';
import { createAgent, modelCallLimitMiddleware } from 'langchain';
import { LlmCounter } from './llm-counter.js';
import { hitCallLimit, lastText, toTrace } from './trace.js';
import type { ReasoningStrategy, StrategyOptions, TraceEvent } from './types.js';

export function createReactStrategy({ model, tools, maxIterations }: StrategyOptions): ReasoningStrategy {
  return {
    name: 'react',
    async run(input) {
      const started = performance.now();
      const counter = new LlmCounter();
      const agent = createAgent({
        model,
        tools,
        // guardrail: nada de loop infinito
        middleware: [modelCallLimitMiddleware({ runLimit: maxIterations, exitBehavior: 'end' })],
      });
      const { messages } = await agent.invoke(
        { messages: [new HumanMessage(input)] },
        { callbacks: [counter], recursionLimit: 4 * maxIterations + 10 },
      );

      const interrupted = hitCallLimit(messages, maxIterations);
      const answer = interrupted
        ? `Execução interrompida: limite de ${maxIterations} iterações atingido.`
        : lastText(messages) || 'O modelo não retornou uma resposta.';
      // Descarta a resposta final original: o evento `answer` é sempre o último e igual a `answer`.
      const steps = toTrace(interrupted ? messages.slice(0, -1) : messages).filter((event) => event.type !== 'answer');
      const trace: TraceEvent[] = [...steps, { type: 'answer', content: answer }];

      return {
        answer,
        trace,
        metrics: { llmCalls: counter.count, latencyMs: Math.round(performance.now() - started) },
      };
    },
  };
}
