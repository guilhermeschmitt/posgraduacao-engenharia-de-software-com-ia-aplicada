import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { z } from 'zod';
import { LlmCounter } from './llm-counter.js';
import { formatEvent } from './trace.js';
import type { Metrics, ReasoningStrategy, RunResult, TraceEvent } from './types.js';

export const DEFAULT_MAX_REFLECTIONS = 2;

export class ReflectionConfigError extends Error {
  override name = 'ReflectionConfigError';
}

export const verdictSchema = z.object({
  approved: z.boolean().describe('true só se a resposta é fiel às observações e atende o pedido'),
  feedback: z
    .string()
    .describe('se reprovada: o que corrigir, de forma específica e acionável; se aprovada, pode ficar vazio'),
});

export type Verdict = z.infer<typeof verdictSchema>;
export type ChatMessage = ['system' | 'user', string];

const optionsSchema = z.object({
  maxReflections: z.number().int().min(0).default(DEFAULT_MAX_REFLECTIONS),
});

export function parseReflectionOptions(options: { maxReflections?: number }): { maxReflections: number } {
  const parsed = optionsSchema.safeParse({ maxReflections: options.maxReflections });
  if (!parsed.success) {
    throw new ReflectionConfigError('maxReflections inválido: use um inteiro maior ou igual a 0');
  }
  return parsed.data;
}

const CRITIC_PROMPT = [
  'Você é o crítico de um copiloto de plantão. Avalie a resposta APENAS contra as observações das ferramentas e o pedido.',
  'Reprove somente se a resposta afirmar algo ausente ou contraditório nas observações, ou deixar de atender o pedido mesmo havendo evidência.',
  'Não exija o que as ferramentas não permitem e não use conhecimento externo.',
  'Se reprovar, o feedback deve dizer em uma ou duas frases o que corrigir, de forma específica e acionável. Escreva em português.',
].join('\n');

/** Ações e observações: a evidência do que o copiloto fez e viu. */
export const evidenceOf = (trace: readonly TraceEvent[]): TraceEvent[] =>
  trace.filter((event) => event.type === 'action' || event.type === 'observation');

const describeEvidence = (evidence: readonly TraceEvent[]) =>
  evidence.map((event, index) => `${index + 1}. ${formatEvent(event)}`).join('\n') || '(nenhuma observação)';

/** `trace` pode ser o de uma tentativa ou a evidência acumulada de várias. */
export function buildCriticMessages(input: string, answer: string, trace: readonly TraceEvent[]): ChatMessage[] {
  return [
    ['system', CRITIC_PROMPT],
    ['user', `Pedido: ${input}\nObservações:\n${describeEvidence(evidenceOf(trace))}\nResposta:\n${answer}`],
  ];
}

export function buildRegenerationInput(
  input: string,
  answer: string,
  feedback: string,
  trace: readonly TraceEvent[],
  attempt: number,
): string {
  return [
    input,
    '',
    `Revisão (tentativa ${attempt} reprovada)`,
    `Resposta anterior: ${answer}`,
    `Feedback do crítico: ${feedback.trim() || 'sem orientação'}`,
    `Já executado:\n${describeEvidence(evidenceOf(trace))}`,
    'Corrija a resposta; não repita ações com efeito já concluído.',
  ].join('\n');
}

export function formatCritique({ approved, feedback }: Verdict): string {
  const text = feedback.trim();
  if (approved) return text ? `reflexão: aprovada — ${text}` : 'reflexão: aprovada';
  return `reflexão: reprovada — ${text || 'sem orientação'}`;
}

export const formatCritiqueFailure = (reason: string) => `reflexão: falha do crítico — ${reason}`;
export const formatRegenerationFailure = (reason: string) => `reflexão: falha na regeneração — ${reason}`;

export const sumMetrics = (llmCalls: readonly number[], latencyMs: number): Metrics => ({
  llmCalls: llmCalls.reduce((total, calls) => total + calls, 0),
  latencyMs,
});

export type ReflectionOptions = { model: BaseChatModel; maxReflections?: number };

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Decora uma estratégia: roda a base, um crítico confere a resposta contra as observações e,
 * se reprovar, a base é executada de novo com o feedback no pedido (até `maxReflections` vezes).
 */
export function withReflection(strategy: ReasoningStrategy, options: ReflectionOptions): ReasoningStrategy {
  const { maxReflections } = parseReflectionOptions(options);
  const critic = options.model.withStructuredOutput(verdictSchema, { method: 'functionCalling', name: 'critique' });

  return {
    name: `reflect:${strategy.name}`,
    async run(input): Promise<RunResult> {
      const started = performance.now();
      const counter = new LlmCounter();
      let current = await strategy.run(input);
      const baseCalls = [current.metrics.llmCalls];
      const trace: TraceEvent[] = [...current.trace];
      const evidence: TraceEvent[] = evidenceOf(current.trace);
      let reflections = 0;
      let approved = false;

      // O crítico não consulta ferramentas: só vê a evidência acumulada de todas as tentativas.
      while (true) {
        let verdict: Verdict;
        try {
          verdict = verdictSchema.parse(
            await critic.invoke(buildCriticMessages(input, current.answer, evidence), { callbacks: [counter] }),
          );
        } catch (error) {
          trace.push({ type: 'critique', content: formatCritiqueFailure(reasonOf(error)) });
          break;
        }
        trace.push({ type: 'critique', content: formatCritique(verdict) });
        if (verdict.approved) {
          approved = true;
          break;
        }
        if (reflections >= maxReflections) break;

        let next: RunResult;
        try {
          next = await strategy.run(
            buildRegenerationInput(input, current.answer, verdict.feedback, evidence, reflections + 1),
          );
        } catch (error) {
          trace.push({ type: 'critique', content: formatRegenerationFailure(reasonOf(error)) });
          break;
        }
        reflections += 1;
        current = next;
        baseCalls.push(next.metrics.llmCalls);
        trace.push(...next.trace);
        evidence.push(...evidenceOf(next.trace));
      }

      trace.push({ type: 'answer', content: current.answer });
      return {
        answer: current.answer,
        trace,
        metrics: sumMetrics([...baseCalls, counter.count], Math.round(performance.now() - started)),
        reflection: { approved, reflections },
      };
    },
  };
}
