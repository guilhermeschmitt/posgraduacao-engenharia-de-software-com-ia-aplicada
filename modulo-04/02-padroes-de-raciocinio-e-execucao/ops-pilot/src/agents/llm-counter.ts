import { BaseCallbackHandler } from '@langchain/core/callbacks/base';

/** Conta chamadas ao modelo, inclusive as feitas em subgrafos. Use um por execução. */
export class LlmCounter extends BaseCallbackHandler {
  name = 'llm-counter';
  override awaitHandlers = true;
  count = 0;

  override handleChatModelStart(): void {
    this.count += 1;
  }
}
