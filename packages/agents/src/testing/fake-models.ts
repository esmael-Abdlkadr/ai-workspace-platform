type Role = 'researcher' | 'writer' | 'critic' | 'memory';
type Request = { model: string; stream?: boolean; messages: { role: string; content: string }[] };
type Answer = (question: string) => string;

export type FakeModels = {
  answers: Record<Role, Answer>;
  questions: { role: Role; text: string }[];
  restore: () => void;
};

const EMBEDDING_SIZE = 768;

function roleOf(system: string): Role {
  if (system.startsWith('You plan the research')) return 'researcher';
  if (system.startsWith('You write clear pages')) return 'writer';
  if (system.startsWith('You are a strict fact checker')) return 'critic';
  return 'memory';
}

function embed(text: string): number[] {
  const values = new Array<number>(EMBEDDING_SIZE).fill(0);
  for (const word of text.toLowerCase().match(/\p{L}{3,}|\d+/gu) ?? []) {
    let hash = 7;
    for (const character of word.slice(0, 5)) hash = (hash * 31 + character.charCodeAt(0)) % EMBEDDING_SIZE;
    values[hash] = (values[hash] ?? 0) + 1;
  }
  const length = Math.hypot(...values) || 1;
  return values.map((value) => value / length);
}

function streamed(text: string): Response {
  const pieces = text.match(/[\s\S]{1,40}/g) ?? [];
  const events = pieces.map((content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  return new Response([...events, 'data: [DONE]\n\n'].join(''), {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

export function useFakeModels(answers: Record<Role, Answer>): FakeModels {
  const realFetch = globalThis.fetch;
  const questions: FakeModels['questions'] = [];
  const fake: FakeModels = {
    answers,
    questions,
    restore: () => {
      globalThis.fetch = realFetch;
    },
  };

  globalThis.fetch = (input, init): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    const body = JSON.parse(String(init?.body)) as Request & {
      requests?: { content: { parts: { text: string }[] } }[];
    };
    if (url.includes(':batchEmbedContents')) {
      const embeddings = (body.requests ?? []).map(({ content }) => ({ values: embed(content.parts[0]?.text ?? '') }));
      return Promise.resolve(Response.json({ embeddings }));
    }
    if (!url.endsWith('/chat/completions')) return Promise.reject(new Error(`Unexpected request to ${url}`));

    const role = roleOf(body.messages[0]?.content ?? '');
    const text = body.messages[1]?.content ?? '';
    questions.push({ role, text });
    try {
      const content = fake.answers[role](text);
      return Promise.resolve(body.stream ? streamed(content) : Response.json({ choices: [{ message: { content } }] }));
    } catch {
      return Promise.resolve(Response.json({ error: { message: 'busy' } }, { status: 429 }));
    }
  };
  return fake;
}
