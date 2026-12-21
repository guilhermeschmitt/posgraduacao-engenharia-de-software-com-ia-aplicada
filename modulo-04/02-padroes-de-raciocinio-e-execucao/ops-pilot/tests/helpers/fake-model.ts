import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { AIMessage, type BaseMessage } from '@langchain/core/messages';
import type { ChatResult } from '@langchain/core/outputs';
import { RunnableLambda } from '@langchain/core/runnables';

type Script = AIMessage[] | ((call: number) => AIMessage);

/**
 * Modelo roteirizado para testes sem rede. Saídas estruturadas são respostas
 * cujo conteúdo é o JSON esperado.
 */
export class FakeModel extends BaseChatModel {
  calls = 0;

  constructor(private readonly script: Script) {
    super({});
    this.withStructuredOutput = (() =>
      RunnableLambda.from(async (input: BaseMessage[] | string, config) => {
        const reply = await this.invoke(input, config);
        return JSON.parse(reply.text);
      })) as unknown as BaseChatModel['withStructuredOutput'];
  }

  _llmType(): string {
    return 'fake';
  }

  override bindTools(): this {
    return this;
  }

  async _generate(_messages?: BaseMessage[]): Promise<ChatResult> {
    const index = this.calls++;
    const message = typeof this.script === 'function' ? this.script(index) : this.script[index];
    if (!message) throw new Error(`Roteiro esgotado na chamada ${index + 1}`);
    return { generations: [{ text: message.text, message }] };
  }
}

export const callTool = (name: string, args: Record<string, unknown>, id = `${name}-call`) =>
  new AIMessage({ content: '', tool_calls: [{ id, name, args }] });

export const reply = (content: unknown) =>
  new AIMessage(typeof content === 'string' ? content : JSON.stringify(content));
