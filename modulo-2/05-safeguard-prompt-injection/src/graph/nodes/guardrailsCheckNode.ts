import { OpenRouterService } from '../../services/openrouterService.ts';
import type { GraphState } from '../state.ts';

export const createGuardrailsCheckNode = (openRouterService: OpenRouterService) => {
    return async (state: GraphState): Promise<Partial<GraphState>> => {
        try {
            // Only the user's message is untrusted input; the system prompt must not be
            // sent to the safeguard, or its rules/role info look like an injection attempt.
            const userPrompt = state.messages.at(-1)?.text ?? ""

            const result = await openRouterService.checkGuardRails(userPrompt, state.guardrailsEnabled)

            return {
                guardrailCheck: result
            };
        } catch (error) {
           console.error('Guardrails check failed:', error);

            return {
                guardrailCheck: {
                    reason: 'Guardrails service unavailable - request blocked for safety',
                    safe: false,
                }
            };
        }
    }
}
