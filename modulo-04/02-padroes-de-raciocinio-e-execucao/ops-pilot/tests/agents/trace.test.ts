import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMessage, HumanMessage, ToolMessage } from '@langchain/core/messages';
import { formatTrace, hitCallLimit, lastText, toTrace } from '../../src/agents/trace.js';

const messages = [
  new HumanMessage('como está o plantão?'),
  new AIMessage({
    content: 'vou listar',
    tool_calls: [
      { id: 'a', name: 'list_alerts', args: { status: 'firing' } },
      { id: 'b', name: 'list_alerts', args: { status: 'resolved' } },
    ],
  }),
  new ToolMessage({ content: '[1]', tool_call_id: 'a' }),
  new ToolMessage({ content: '[2]', tool_call_id: 'b', name: 'list_alerts' }),
  new AIMessage(' pronto '),
];

test('toTrace gera eventos tipados na ordem, com chamadas paralelas', () => {
  assert.deepEqual(toTrace(messages), [
    { type: 'thought', content: 'vou listar' },
    { type: 'action', tool: 'list_alerts', args: { status: 'firing' } },
    { type: 'action', tool: 'list_alerts', args: { status: 'resolved' } },
    { type: 'observation', tool: 'list_alerts', content: '[1]' },
    { type: 'observation', tool: 'list_alerts', content: '[2]' },
    { type: 'answer', content: 'pronto' },
  ]);
  assert.equal(lastText(messages), 'pronto');
  assert.equal(hitCallLimit(messages, 2), false);
  assert.equal(hitCallLimit(messages, 1), true);
});

test('formatTrace imprime uma linha por evento, nos seis tipos', () => {
  const text = formatTrace([
    { type: 'plan', steps: ['listar', 'abrir'] },
    { type: 'thought', content: 'pensando' },
    { type: 'action', tool: 'resolve_incident', args: { id: 1 } },
    { type: 'observation', tool: 'resolve_incident', content: 'ok' },
    { type: 'critique', content: 'falta abrir' },
    { type: 'answer', content: 'feito' },
  ]);
  assert.equal(
    text,
    [
      '[plan] 1. listar | 2. abrir',
      '[thought] pensando',
      '[action] resolve_incident {"id":1}',
      '[observation] resolve_incident: ok',
      '[critique] falta abrir',
      '[answer] feito',
    ].join('\n'),
  );
});
