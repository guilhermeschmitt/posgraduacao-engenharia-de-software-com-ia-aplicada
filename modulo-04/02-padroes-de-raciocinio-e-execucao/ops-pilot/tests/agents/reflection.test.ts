import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCriticMessages,
  buildRegenerationInput,
  formatCritique,
  formatCritiqueFailure,
  parseReflectionOptions,
  ReflectionConfigError,
  sumMetrics,
  verdictSchema,
  withReflection,
} from '../../src/agents/reflection.js';
import type { ReasoningStrategy, RunResult, TraceEvent } from '../../src/agents/types.js';
import type { BaseMessage } from '@langchain/core/messages';
import { FakeModel, reply } from '../helpers/fake-model.js';

const trace: TraceEvent[] = [
  { type: 'thought', content: 'vou listar' },
  { type: 'action', tool: 'list_alerts', args: { status: 'firing' } },
  { type: 'observation', tool: 'list_alerts', content: '[{"id":1}]' },
  { type: 'critique', content: 'ok' },
  { type: 'answer', content: 'um alerta' },
];

test('verdictSchema aceita o veredito e recusa formato inválido', () => {
  assert.deepEqual(verdictSchema.parse({ approved: true, feedback: '' }), { approved: true, feedback: '' });
  assert.equal(verdictSchema.safeParse({ approved: 'sim', feedback: 'x' }).success, false);
  assert.equal(verdictSchema.safeParse({ approved: true }).success, false);
});

test('maxReflections: padrão 2, aceita 0, recusa negativo e fracionário', () => {
  assert.deepEqual(parseReflectionOptions({}), { maxReflections: 2 });
  assert.deepEqual(parseReflectionOptions({ maxReflections: 0 }), { maxReflections: 0 });
  for (const value of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => parseReflectionOptions({ maxReflections: value }), ReflectionConfigError);
  }
});

test('mensagens do crítico trazem só ações e observações como evidência', () => {
  const [system, user] = buildCriticMessages('pedido', 'resposta', trace);

  assert.equal(system[0], 'system');
  assert.equal(user[0], 'user');
  assert.match(user[1], /Pedido: pedido/);
  assert.match(user[1], /Resposta:\nresposta/);
  assert.match(user[1], /1\. \[action\] list_alerts/);
  assert.match(user[1], /2\. \[observation\] list_alerts: \[\{"id":1\}\]/);
  assert.doesNotMatch(user[1], /vou listar|um alerta/);
});

test('sem observações, o crítico é informado', () => {
  const [, user] = buildCriticMessages('p', 'r', [{ type: 'answer', content: 'r' }]);
  assert.match(user[1], /nenhuma observação/);
});

test('pedido de regeneração mantém o original, o feedback e o que já foi feito', () => {
  const text = buildRegenerationInput('abra um incidente', 'feito', 'cite o id', trace, 1);

  assert.ok(text.startsWith('abra um incidente'));
  assert.match(text, /tentativa 1 reprovada/);
  assert.match(text, /Resposta anterior: feito/);
  assert.match(text, /Feedback do crítico: cite o id/);
  assert.match(text, /\[action\] list_alerts/);
  assert.match(text, /não repita ações/i);
});

test('feedback vazio vira "sem orientação"', () => {
  assert.match(buildRegenerationInput('p', 'r', '  ', [], 1), /sem orientação/);
});

test('formata o evento de crítica', () => {
  assert.equal(formatCritique({ approved: true, feedback: 'ok' }), 'reflexão: aprovada — ok');
  assert.equal(formatCritique({ approved: true, feedback: '' }), 'reflexão: aprovada');
  assert.equal(formatCritique({ approved: false, feedback: 'cite o id' }), 'reflexão: reprovada — cite o id');
  assert.equal(formatCritique({ approved: false, feedback: '' }), 'reflexão: reprovada — sem orientação');
  assert.equal(formatCritiqueFailure('saída inválida'), 'reflexão: falha do crítico — saída inválida');
});

test('soma métricas', () => {
  assert.deepEqual(sumMetrics([3, 1, 4], 120), { llmCalls: 8, latencyMs: 120 });
});

// --- withReflection ---

const attempt = (answer: string, events: TraceEvent[] = [], llmCalls = 2): RunResult => ({
  answer,
  trace: [...events, { type: 'answer', content: answer }],
  metrics: { llmCalls, latencyMs: 5 },
});

const withObservation = (tool = 'list_alerts', content = '[]'): TraceEvent[] => [
  { type: 'action', tool, args: {} },
  { type: 'observation', tool, content },
];

/** Base roteirizada: guarda os pedidos recebidos. Uma saída `Error` faz a execução rejeitar. */
function scriptedBase(name: string, outputs: (RunResult | Error)[]) {
  const inputs: string[] = [];
  const strategy: ReasoningStrategy = {
    name,
    async run(input) {
      const output = outputs[inputs.length];
      inputs.push(input);
      if (!output) throw new Error('roteiro da base esgotado');
      if (output instanceof Error) throw output;
      return output;
    },
  };
  return { strategy, inputs };
}

const verdict = (approved: boolean, feedback = '') => reply({ approved, feedback });
const contentOf = (event?: TraceEvent) => (event && 'content' in event ? event.content : undefined);
const types = (events: { type: string }[]) => events.map((event) => event.type);

test('aprova: mantém resposta e eventos da base, registra a crítica e soma as métricas', async () => {
  const base = scriptedBase('react', [attempt('um alerta', withObservation(), 3)]);
  const critic = new FakeModel([verdict(true, 'fiel')]);
  const strategy = withReflection(base.strategy, { model: critic, maxReflections: 0 });
  const result = await strategy.run('pedido');

  assert.equal(strategy.name, 'reflect:react');
  assert.equal(result.answer, 'um alerta');
  assert.deepEqual(types(result.trace), ['action', 'observation', 'answer', 'critique', 'answer']);
  assert.equal(contentOf(result.trace.at(-1)), 'um alerta');
  assert.deepEqual(result.trace[3], { type: 'critique', content: 'reflexão: aprovada — fiel' });
  assert.deepEqual(result.reflection, { approved: true, reflections: 0 });
  assert.equal(result.metrics.llmCalls, 3 + critic.calls);
  assert.equal(critic.calls, 1);
  assert.equal(base.inputs.length, 1);
});

test('reprovada com maxReflections 0: entrega a resposta, não aprovada, sem nova execução', async () => {
  const base = scriptedBase('react', [attempt('errada', withObservation())]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([verdict(false, 'corrija')]),
    maxReflections: 0,
  }).run('pedido');

  assert.equal(result.answer, 'errada');
  assert.deepEqual(result.reflection, { approved: false, reflections: 0 });
  assert.equal(base.inputs.length, 1);
  assert.equal(contentOf(result.trace.find((event) => event.type === 'critique')), 'reflexão: reprovada — corrija');
});

test('base sem observações ainda é avaliada, e o crítico é informado', async () => {
  const seen: string[] = [];
  class SpyModel extends FakeModel {
    override async _generate(messages: BaseMessage[]) {
      seen.push(messages.map((message) => message.text).join('\n'));
      return super._generate(messages);
    }
  }
  const model = new SpyModel([verdict(true)]);
  const base = scriptedBase('react', [attempt('oi')]);
  const result = await withReflection(base.strategy, { model, maxReflections: 0 }).run('p');

  assert.equal(result.reflection?.approved, true);
  assert.match(seen.join(''), /nenhuma observação/);
});

test('base interrompida pelo limite ainda é avaliada', async () => {
  const base = scriptedBase('react', [attempt('Execução interrompida: limite de 2 iterações atingido.')]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([verdict(false, 'incompleta')]),
    maxReflections: 0,
  }).run('p');

  assert.match(result.answer, /interrompida/);
  assert.equal(result.reflection?.approved, false);
});

test('saída inválida do crítico: entrega a resposta da base e registra a falha', async () => {
  const base = scriptedBase('react', [attempt('resposta', withObservation())]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([reply({ foo: 1 })]),
    maxReflections: 2,
  }).run('p');

  assert.equal(result.answer, 'resposta');
  assert.deepEqual(result.reflection, { approved: false, reflections: 0 });
  assert.match(String(contentOf(result.trace.find((event) => event.type === 'critique'))), /^reflexão: falha do crítico/);
  assert.equal(base.inputs.length, 1);
});

test('erro do provedor no crítico: entrega a resposta da base e registra a falha', async () => {
  const base = scriptedBase('react', [attempt('resposta')]);
  const model = new FakeModel(() => {
    throw new Error('provedor fora');
  });
  const result = await withReflection(base.strategy, { model }).run('p');

  assert.equal(result.answer, 'resposta');
  assert.equal(result.reflection?.approved, false);
  assert.match(String(contentOf(result.trace.find((event) => event.type === 'critique'))), /provedor fora/);
});

test('erro da primeira execução da base propaga', async () => {
  const base = scriptedBase('react', [new Error('base fora')]);
  await assert.rejects(withReflection(base.strategy, { model: new FakeModel([]) }).run('p'), /base fora/);
});

test('opções inválidas são recusadas ao criar, sem chamar o modelo', () => {
  const model = new FakeModel([]);
  const base = scriptedBase('react', []);
  assert.throws(() => withReflection(base.strategy, { model, maxReflections: -1 }), ReflectionConfigError);
  assert.equal(model.calls, 0);
});

test('uma estratégia embrulhada pode ser embrulhada de novo', async () => {
  const base = scriptedBase('react', [attempt('r', withObservation())]);
  const inner = withReflection(base.strategy, { model: new FakeModel([verdict(true)]), maxReflections: 0 });
  const outer = withReflection(inner, { model: new FakeModel([verdict(true)]), maxReflections: 0 });

  assert.equal(outer.name, 'reflect:reflect:react');
  const result = await outer.run('p');
  assert.equal(result.metrics.llmCalls, 2 + 1 + 1);
});

// --- regeneração ---

test('reprovada e depois aprovada: a segunda execução recebe o feedback e a resposta final é a dela', async () => {
  const base = scriptedBase('react', [
    attempt('cita alerta errado', withObservation('list_alerts', '[{"id":1}]'), 3),
    attempt('cita o alerta 1', withObservation('list_alerts', '[{"id":1}]'), 2),
  ]);
  const critic = new FakeModel([verdict(false, 'o alerta citado não existe'), verdict(true, 'ok')]);
  const result = await withReflection(base.strategy, { model: critic }).run('quais alertas?');

  assert.equal(base.inputs[0], 'quais alertas?');
  assert.ok(base.inputs[1]!.startsWith('quais alertas?'));
  assert.match(base.inputs[1]!, /o alerta citado não existe/);
  assert.match(base.inputs[1]!, /Resposta anterior: cita alerta errado/);
  assert.match(base.inputs[1]!, /\[observation\] list_alerts: \[\{"id":1\}\]/);
  assert.equal(result.answer, 'cita o alerta 1');
  assert.deepEqual(result.reflection, { approved: true, reflections: 1 });
  assert.deepEqual(types(result.trace), [
    'action', 'observation', 'answer', 'critique',
    'action', 'observation', 'answer', 'critique',
    'answer',
  ]);
  assert.equal(contentOf(result.trace.at(-1)), 'cita o alerta 1');
  assert.equal(result.trace.filter((event) => event.type === 'critique').length, 2);
  assert.equal(result.metrics.llmCalls, 3 + 2 + critic.calls);
});

test('sempre reprovada com o padrão 2: 3 execuções, 3 críticas, entrega a última resposta não aprovada', async () => {
  const base = scriptedBase('react', [attempt('a1'), attempt('a2'), attempt('a3'), attempt('nunca')]);
  const critic = new FakeModel([verdict(false, 'f1'), verdict(false, 'f2'), verdict(false, 'f3'), verdict(true)]);
  const result = await withReflection(base.strategy, { model: critic }).run('p');

  assert.equal(base.inputs.length, 3);
  assert.equal(critic.calls, 3);
  assert.equal(result.answer, 'a3');
  assert.deepEqual(result.reflection, { approved: false, reflections: 2 });
  assert.equal(result.metrics.llmCalls, 2 * 3 + 3);
  assert.match(base.inputs[2]!, /tentativa 2 reprovada/);
  assert.match(base.inputs[2]!, /Resposta anterior: a2/);
});

test('maxReflections 1: uma regeneração', async () => {
  const base = scriptedBase('react', [attempt('a1'), attempt('a2'), attempt('a3')]);
  const critic = new FakeModel([verdict(false, 'f1'), verdict(false, 'f2'), verdict(true)]);
  const result = await withReflection(base.strategy, { model: critic, maxReflections: 1 }).run('p');

  assert.equal(base.inputs.length, 2);
  assert.equal(critic.calls, 2);
  assert.deepEqual(result.reflection, { approved: false, reflections: 1 });
});

test('a evidência acumulada vai ao crítico e à regeneração seguinte', async () => {
  const seen: string[] = [];
  class SpyModel extends FakeModel {
    override async _generate(messages: BaseMessage[]) {
      seen.push(messages.map((message) => message.text).join('\n'));
      return super._generate(messages);
    }
  }
  const base = scriptedBase('react', [
    attempt('abri o incidente 1', withObservation('open_incident', '{"id":1}')),
    attempt('feito', withObservation('list_alerts', '[]')),
  ]);
  const model = new SpyModel([verdict(false, 'cite o id'), verdict(true)]);
  await withReflection(base.strategy, { model }).run('abra um incidente');

  assert.match(base.inputs[1]!, /open_incident/);
  assert.match(seen[1]!, /open_incident/);
  assert.match(seen[1]!, /list_alerts/);
});

test('feedback vazio em reprovação ainda regenera', async () => {
  const base = scriptedBase('react', [attempt('a1'), attempt('a2')]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([verdict(false, ''), verdict(true)]),
  }).run('p');

  assert.match(base.inputs[1]!, /sem orientação/);
  assert.equal(result.reflection?.approved, true);
});

test('falha da base em uma regeneração entrega a resposta anterior, não aprovada', async () => {
  const base = scriptedBase('react', [attempt('a1', withObservation()), new Error('base caiu')]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([verdict(false, 'f1')]),
  }).run('p');

  assert.equal(result.answer, 'a1');
  assert.deepEqual(result.reflection, { approved: false, reflections: 0 });
  assert.match(
    String(contentOf(result.trace.filter((event) => event.type === 'critique').at(-1))),
    /^reflexão: falha na regeneração — base caiu/,
  );
  assert.equal(contentOf(result.trace.at(-1)), 'a1');
});

test('falha do crítico depois de uma regeneração entrega a resposta mais recente', async () => {
  const base = scriptedBase('react', [attempt('a1'), attempt('a2')]);
  const result = await withReflection(base.strategy, {
    model: new FakeModel([verdict(false, 'f1'), reply({ foo: 1 })]),
  }).run('p');

  assert.equal(result.answer, 'a2');
  assert.deepEqual(result.reflection, { approved: false, reflections: 1 });
});

test('as métricas separam as chamadas da base e as do crítico', async () => {
  const limits: number[] = [];
  const base: ReasoningStrategy = {
    name: 'react',
    async run() {
      limits.push(1);
      return attempt('r', [], 2);
    },
  };
  const result = await withReflection(base, {
    model: new FakeModel([verdict(false, 'f'), verdict(false, 'f'), verdict(false, 'f')]),
  }).run('p');

  // Cada execução da base informa só as próprias chamadas (2), independentemente das do crítico.
  assert.equal(limits.length, 3);
  assert.equal(result.metrics.llmCalls, 3 * 2 + 3);
});
