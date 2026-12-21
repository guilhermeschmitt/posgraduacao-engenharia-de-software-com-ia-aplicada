import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import type { RunnableConfig } from '@langchain/core/runnables';
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { createAgent, modelCallLimitMiddleware } from 'langchain';
import { z } from 'zod';
import { LlmCounter } from './llm-counter.js';
import { formatTrace, hitCallLimit, lastText, toTrace } from './trace.js';
import type { ReasoningStrategy, StrategyOptions, TraceEvent } from './types.js';

export const MAX_PLAN_STEPS = 8;
const EXECUTOR_CALL_LIMIT = 3;

const step = z.string().trim().min(1);
const planSchema = z.object({ steps: z.array(step).min(1).describe('Passos curtos, em ordem') });
const replanSchema = z.object({
  critique: z.string().describe('Avaliação curta do resultado do último passo'),
  remainingSteps: z.array(step).describe('Passos que ainda faltam; vazio quando o pedido foi atendido'),
  answer: z.string().nullish().describe('Resposta final ao plantonista, quando não restar passo'),
});

/** Par [passo, resultado]. */
type Done = [string, string];

const PLANNER_PROMPT =
  'Você planeja o atendimento de um pedido de plantão. O plano deve cobrir o pedido inteiro: cada ação pedida (consultar, abrir, resolver) precisa de um passo próprio, mesmo que dependa do resultado de um passo anterior. Não crie passos só para redigir a resposta.';
const EXECUTOR_PROMPT =
  'Execute somente o passo indicado, usando as ferramentas quando necessário, e informe o resultado, em português, com os identificadores relevantes. Não execute passos futuros.';
const REPLANNER_PROMPT =
  'Revise o plano depois do último passo. Mantenha, altere, acrescente ou remova passos restantes. Uma ação só foi feita se aparece em "Ações executadas" com observação sem erro. Enquanto alguma ação do pedido não tiver sido feita e ainda for possível, ela deve estar em remainingSteps. Devolva remainingSteps vazio e a resposta final em answer somente quando o pedido foi atendido ou não puder ser; na resposta, nunca afirme uma ação que não aparece em "Ações executadas".';

const describe = (done: readonly Done[]) =>
  done.map(([step, result], index) => `${index + 1}. ${step}\n   Resultado: ${result}`).join('\n') || '(nenhum)';

export function composeInterrupted(done: readonly Done[], pending: readonly string[], limit: number): string {
  return [
    `Execução interrompida: limite de ${limit} passos atingido.`,
    `Feito:\n${describe(done)}`,
    `Pendente:\n${pending.map((item) => `- ${item}`).join('\n')}`,
  ].join('\n');
}

const PlanState = Annotation.Root({
  input: Annotation<string>,
  plan: Annotation<string[]>,
  done: Annotation<Done[]>({ reducer: (all, next) => all.concat(next), default: () => [] }),
  trace: Annotation<TraceEvent[]>({ reducer: (all, next) => all.concat(next), default: () => [] }),
  answer: Annotation<string>,
});

type State = typeof PlanState.State;

/** `replanner: false` executa o plano inicial sem revisão (padrão: true). */
export function createPlanAndExecuteStrategy({
  model,
  tools,
  maxIterations,
  replanner: useReplanner = true,
}: StrategyOptions & { replanner?: boolean }): ReasoningStrategy {
  const maxSteps = Math.min(maxIterations, MAX_PLAN_STEPS);
  // Derivado das próprias ferramentas, para planner e replanner não divergirem delas.
  const toolList = `Ferramentas disponíveis:\n${tools.map((item) => `- ${item.name}: ${item.description}`).join('\n')}`;
  const systemPrompt = (prompt: string) => new SystemMessage(`${prompt}\nEscreva sempre em português.\n${toolList}`);
  const planner = model.withStructuredOutput(planSchema, { method: 'functionCalling', name: 'plan' });
  const replanner = model.withStructuredOutput(replanSchema, { method: 'functionCalling', name: 'replan' });
  const executor = createAgent({
    model,
    tools,
    systemPrompt: EXECUTOR_PROMPT,
    middleware: [modelCallLimitMiddleware({ runLimit: EXECUTOR_CALL_LIMIT, exitBehavior: 'end' })],
  });

  async function plan(state: State, config: RunnableConfig) {
    const { steps } = planSchema.parse(
      await planner.invoke([systemPrompt(PLANNER_PROMPT), new HumanMessage(state.input)], config),
    );
    return { plan: steps, trace: [{ type: 'plan', steps } satisfies TraceEvent] };
  }

  async function execute(state: State, config: RunnableConfig) {
    const current = state.plan[0]!;
    const request = `Pedido original: ${state.input}\nPassos já executados:\n${describe(state.done)}\nPasso atual: ${current}`;
    const { messages } = await executor.invoke(
      { messages: [new HumanMessage(request)] },
      { ...config, recursionLimit: 4 * EXECUTOR_CALL_LIMIT + 10 },
    );

    const interrupted = hitCallLimit(messages, EXECUTOR_CALL_LIMIT);
    const events = toTrace(interrupted ? messages.slice(0, -1) : messages).filter((event) => event.type !== 'answer');
    const observations = events.flatMap((event) => (event.type === 'observation' ? [event.content] : []));
    const result = interrupted
      ? `Passo interrompido após ${EXECUTOR_CALL_LIMIT} chamadas. Observações: ${observations.join(' ')}`
      : lastText(messages) || 'Sem resultado.';

    return { done: [[current, result] satisfies Done], trace: events };
  }

  /** Sem replanner: segue o plano inicial; a resposta é o resultado do último passo. */
  function advance(state: State) {
    const remaining = state.plan.slice(1);
    if (remaining.length > 0 && state.done.length < maxSteps) return { plan: remaining };

    const response = remaining.length === 0 ? state.done.at(-1)![1] : composeInterrupted(state.done, remaining, maxSteps);
    return { plan: remaining, answer: response, trace: [{ type: 'answer', content: response } satisfies TraceEvent] };
  }

  async function replan(state: State, config: RunnableConfig) {
    const actions = formatTrace(state.trace.filter((event) => event.type === 'action' || event.type === 'observation'));
    const context = `Pedido original: ${state.input}\nPassos executados:\n${describe(state.done)}\nAções executadas:\n${actions || '(nenhuma)'}\nPassos restantes: ${JSON.stringify(state.plan.slice(1))}`;
    const { critique, remainingSteps, answer } = replanSchema.parse(
      await replanner.invoke([systemPrompt(REPLANNER_PROMPT), new HumanMessage(context)], config),
    );

    const trace: TraceEvent[] = [{ type: 'critique', content: critique }];
    if (remainingSteps.length > 0) trace.push({ type: 'plan', steps: remainingSteps });

    const done = remainingSteps.length === 0;
    if (!done && state.done.length < maxSteps) return { plan: remainingSteps, trace };

    const response = done
      ? answer?.trim() || state.done.at(-1)![1]
      : composeInterrupted(state.done, remainingSteps, maxSteps);
    trace.push({ type: 'answer', content: response });
    return { plan: remainingSteps, answer: response, trace };
  }

  const graph = new StateGraph(PlanState)
    .addNode('planner', plan)
    .addNode('executor', execute)
    .addNode('replanner', useReplanner ? replan : advance)
    .addEdge(START, 'planner')
    .addEdge('planner', 'executor')
    .addEdge('executor', 'replanner')
    .addConditionalEdges('replanner', (state) => (state.answer ? END : 'executor'), ['executor', END])
    .compile();

  return {
    name: 'plan-and-execute',
    async run(input) {
      const started = performance.now();
      const counter = new LlmCounter();
      const state = await graph.invoke(
        { input },
        { callbacks: [counter], recursionLimit: 2 * MAX_PLAN_STEPS + 10 },
      );
      return {
        answer: state.answer,
        trace: state.trace,
        metrics: { llmCalls: counter.count, latencyMs: Math.round(performance.now() - started) },
      };
    },
  };
}
