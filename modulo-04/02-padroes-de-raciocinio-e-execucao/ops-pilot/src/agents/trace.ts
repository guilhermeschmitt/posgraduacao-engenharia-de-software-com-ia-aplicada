import { AIMessage, ToolMessage, type BaseMessage } from '@langchain/core/messages';
import type { TraceEvent } from './types.js';

/** Converte o histórico de mensagens do agente em eventos tipados. */
export function toTrace(messages: readonly BaseMessage[]): TraceEvent[] {
  const toolNames = new Map<string, string>();

  return messages.flatMap((message): TraceEvent[] => {
    if (AIMessage.isInstance(message)) {
      const calls = message.tool_calls ?? [];
      const text = message.text.trim();
      if (calls.length === 0) return text ? [{ type: 'answer', content: text }] : [];

      for (const call of calls) toolNames.set(call.id ?? '', call.name);
      const actions = calls.map((call): TraceEvent => ({ type: 'action', tool: call.name, args: call.args }));
      return text ? [{ type: 'thought', content: text }, ...actions] : actions;
    }
    if (ToolMessage.isInstance(message)) {
      const tool = message.name ?? toolNames.get(message.tool_call_id) ?? 'desconhecida';
      return [{ type: 'observation', tool, content: message.text }];
    }
    return [];
  });
}

/** Texto da última mensagem do modelo. */
export function lastText(messages: readonly BaseMessage[]): string {
  return messages.findLast((message) => AIMessage.isInstance(message))?.text.trim() ?? '';
}

/**
 * O middleware de limite acrescenta uma AIMessage própria ao interromper,
 * então mais mensagens do modelo do que o limite indica interrupção.
 */
export function hitCallLimit(messages: readonly BaseMessage[], limit: number): boolean {
  return messages.filter((message) => AIMessage.isInstance(message)).length > limit;
}

export function formatEvent(event: TraceEvent): string {
  switch (event.type) {
    case 'plan':
      return `[plan] ${event.steps.map((step, index) => `${index + 1}. ${step}`).join(' | ')}`;
    case 'action':
      return `[action] ${event.tool} ${JSON.stringify(event.args)}`;
    case 'observation':
      return `[observation] ${event.tool}: ${event.content}`;
    default:
      return `[${event.type}] ${event.content}`;
  }
}

export function formatTrace(events: readonly TraceEvent[]): string {
  return events.map(formatEvent).join('\n');
}
