const STACK = [
  ['Agents', 'LangGraph, with models served by Groq'],
  ['Search', 'PostgreSQL with pgvector, plus keyword search'],
  ['Embeddings', 'Gemini online, Ollama on your own machine'],
  ['Web', 'Next.js 16, React 19 and TypeScript'],
  ['Publishing', 'Markdown download, and Notion when you connect it'],
];

export function TechStack() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h2 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
        What it is built with
      </h2>
      <dl className="mt-6">
        {STACK.map(([name, detail]) => (
          <div
            key={name}
            className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr]"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <dt className="font-medium" style={{ color: 'var(--text-primary)' }}>
              {name}
            </dt>
            <dd style={{ color: 'var(--text-secondary)' }}>{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
