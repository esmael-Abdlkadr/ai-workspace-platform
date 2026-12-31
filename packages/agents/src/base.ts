import { complete, type CompletionOptions } from '@workspace/rag';

const MAX_OUTPUT_TOKENS = 2500;

export function askModel(system: string, user: string, tier: CompletionOptions['tier']): Promise<string> {
  return complete({
    tier,
    temperature: 0.3,
    maxTokens: MAX_OUTPUT_TOKENS,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
}
