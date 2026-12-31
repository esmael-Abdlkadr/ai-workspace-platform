import { complete, type CompletionOptions } from '@workspace/rag';

type Question = Pick<CompletionOptions, 'tier' | 'maxTokens' | 'onText'> & { system: string; user: string };

export class RunProblem extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RunProblem';
  }
}

export function askModel({ system, user, ...options }: Question): Promise<string> {
  return complete({
    ...options,
    temperature: 0.3,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
}

export function readJson(answer: string): unknown {
  const start = answer.search(/[[{]/);
  const end = Math.max(answer.lastIndexOf(']'), answer.lastIndexOf('}'));
  if (start === -1 || end < start) throw new Error('The model did not answer with JSON');
  return JSON.parse(answer.slice(start, end + 1));
}
