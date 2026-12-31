import { Play } from 'lucide-react';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CaughtByCritic } from '@/components/landing/CaughtByCritic';
import { Film } from '@/components/landing/Film';
import { ProofDemo } from '@/components/landing/ProofDemo';
import { Story } from '@/components/landing/Story';
import { TryDemoButton } from '@/components/landing/TryDemoButton';
import { Logo } from '@/components/layout/Logo';
import { auth } from '@/lib/auth';
import { examplePage, exampleTexts, sectionOf } from '@/lib/example';

const REPO_URL = 'https://github.com/esmael-Abdlkadr/ai-workspace-platform';
const FRAME = 'mx-auto max-w-[88rem] px-4 sm:px-8 studio:max-w-[112rem]';
const HEADING = 'text-balance text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl';
const OPENED_SENTENCE = 3;

const STACK = [
  ['Agents', 'LangGraph, with open models served by Groq and Gemini as a backup'],
  ['Search', 'PostgreSQL with pgvector, by meaning and by exact words'],
  ['Proof', 'The critic must give exact quotes, and code checks that each one is really in the document'],
  ['Web', 'Next.js 16, React 19 and TypeScript'],
];

export default async function LandingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect('/agents');

  const { page, first, last } = examplePage();
  const texts = exampleTexts();
  const { passages } = page.research;

  return (
    <main>
      <header className={`${FRAME} flex h-16 items-center justify-between`}>
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-medium">
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="rounded-lg px-3 py-2.5 hover:bg-rail">
            Code
          </a>
          <Link href="/login" className="rounded-lg px-3 py-2.5 hover:bg-rail">
            Sign in
          </Link>
        </nav>
      </header>

      <section className={`${FRAME} pb-20 pt-8 sm:pt-12 lg:pb-28`}>
        <h1 className="text-[clamp(2.75rem,7.2vw,6rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
          Every sentence. <br className="sm:hidden" />
          Its source.
        </h1>
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[36rem] text-lg leading-relaxed text-soft sm:text-xl sm:leading-relaxed">
            AI agents turn your documents into a page. Click a sentence and see the words it came from.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-row-reverse">
            <TryDemoButton />
            <a href="#video" className="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 font-semibold hover:bg-rail">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Watch the video
            </a>
          </div>
        </div>
        <div className="mt-10 lg:mt-12">
          <ProofDemo markdown={last.markdown} checks={last.checks} passages={passages} texts={texts} opened={OPENED_SENTENCE} />
        </div>
        <p className="mt-4 text-sm text-soft">
          A real run of the agents. Harbor Coffee and its documents are made up.
        </p>
      </section>

      <section id="video" className="border-t border-line bg-paper">
        <div className={`${FRAME} py-20 lg:py-28`}>
          <h2 className={HEADING}>See it step by step.</h2>
          <p className="mb-10 mt-5 max-w-[34rem] text-lg leading-relaxed text-soft">
            Six minutes, with a voice and text on the screen. Filmed in the real app: the agents work live, then once more in slow motion.
          </p>
          <Film />
        </div>
      </section>

      <section className="border-t border-line bg-rail/60">
        <div className={`${FRAME} grid items-center gap-10 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-20 lg:py-28`}>
          <div>
            <h2 className={HEADING}>Nobody wrote “standard delivery”.</h2>
            <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-soft">
              The writer added it to the first draft of this page. The critic checked every line against the documents,
              marked the one it could not find, and sent the draft back.
            </p>
          </div>
          <CaughtByCritic {...sectionOf(first, 'Pricing and Discounts', passages)} texts={texts} />
        </div>
      </section>

      <section className={`${FRAME} grid gap-12 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-20 lg:py-28`}>
        <div className="lg:sticky lg:top-16 lg:self-start">
          <h2 className={HEADING}>You have the last word.</h2>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-soft">
            The agents stop and wait for you. Ask for a change in your own words, compare the versions, and approve the
            page when it is right. What you asked for becomes a rule for the next page.
          </p>
          <p className="mt-8 max-w-[30rem] font-page text-2xl leading-snug">
            “{page.learned[0]}”
          </p>
          <p className="mt-2 text-sm text-soft">Learned in this run. You can read and delete every rule.</p>
        </div>
        <Story page={page} />
      </section>

      <section className="border-t border-line bg-paper">
        <div className={`${FRAME} grid gap-12 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-20`}>
          <div>
            <h2 className={HEADING}>Try it on your own documents.</h2>
            <p className="mb-7 mt-5 max-w-[32rem] text-lg leading-relaxed text-soft">
              Free, with a small daily limit. No account needed. Please add nothing private: this is a public demo.
            </p>
            <TryDemoButton />
          </div>
          <dl className="border-t border-line">
            {STACK.map(([name, detail]) => (
              <div key={name} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[8rem_1fr]">
                <dt className="font-semibold">{name}</dt>
                <dd className="leading-relaxed text-soft">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}
