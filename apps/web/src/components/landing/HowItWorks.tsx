const DETAILS = [
  {
    title: 'It works from your documents',
    text: 'Add text, a public web page or a PDF. Every answer shows the passages it came from, and says so when the documents do not hold the answer.',
  },
  {
    title: 'Weak drafts go back',
    text: 'The critic returns a draft with its reasons. The writer gets at most three rewrites, so a run always ends.',
  },
  {
    title: 'You can watch each step',
    text: 'The page shows which agent is working and every score the critic gave, not only the final text.',
  },
];

export function HowItWorks() {
  return (
    <section style={{ background: 'var(--surface)', borderTop: '1px solid var(--border-subtle)' }}>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
        {DETAILS.map((detail) => (
          <div key={detail.title}>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              {detail.title}
            </h2>
            <p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {detail.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
