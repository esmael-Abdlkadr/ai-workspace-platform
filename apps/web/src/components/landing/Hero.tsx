import { TryDemoButton } from './TryDemoButton';

export function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-20">
      <div>
        <h1
          className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl"
          style={{ color: 'var(--text-primary)' }}
        >
          Four agents turn your documents into a finished page.
        </h1>
        <p className="mt-5 max-w-lg text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          One finds the facts, one writes, one reviews the draft and sends weak work back, and one remembers what
          matters for next time.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <TryDemoButton
            className="flex items-center gap-2 rounded-full px-6 py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
            style={{ background: 'var(--accent)' }}
          />
          <p className="max-w-60 text-sm" style={{ color: 'var(--text-muted)' }}>
            Free, with a small daily limit. The sample documents are made up.
          </p>
        </div>
      </div>

      <ol className="flex flex-col gap-2">
        {[
          { name: 'Researcher', job: 'Searches your documents by meaning and by exact words.' },
          { name: 'Writer', job: 'Drafts the page from what the researcher found.' },
          { name: 'Critic', job: 'Scores the draft out of 10. Below 7, it goes back to the writer.' },
          { name: 'Memory', job: 'Saves the key facts so later runs can use them.' },
        ].map((agent, index) => (
          <li
            key={agent.name}
            className="flex items-start gap-4 rounded-2xl p-4"
            style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}
          >
            <span className="w-5 pt-0.5 text-sm font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
              {index + 1}
            </span>
            <div>
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {agent.name}
              </p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {agent.job}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
