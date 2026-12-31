import type { Draft, Run } from '@/lib/api';

export type Actor = 'Memory' | 'Researcher' | 'Writer' | 'Critic' | 'You';

export type Moment = {
  key: string;
  actor: Actor;
  title: string;
  details: string[];
  state: 'done' | 'working' | 'waiting' | 'problem';
  version?: number;
};

const MAX_NOTES = 4;

const count = (amount: number, one: string, many = `${one}s`): string => `${amount} ${amount === 1 ? one : many}`;

type Tally = { proven: number; total: number; unsupported: number; unchecked: number };

export function provenOf(draft: Draft): Tally {
  const checks = (draft.checks ?? []).filter(({ verdict }) => verdict !== 'plain');
  const unsupported = checks.filter(({ verdict }) => verdict === 'unsupported').length;
  const unchecked = checks.filter(({ verdict }) => verdict === 'unchecked').length;
  return { proven: checks.length - unsupported - unchecked, total: checks.length, unsupported, unchecked };
}

function memoryMoment({ task }: Run): Moment[] {
  if (task.currentStep === 'recall') {
    return [{ key: 'recall', actor: 'Memory', title: 'Looking for your style rules', details: [], state: 'working' }];
  }
  if (!task.recalled) return [];
  const { rules, pages } = task.recalled;
  const used = [rules.length > 0 && count(rules.length, 'style rule'), pages.length > 0 && count(pages.length, 'earlier page')];
  const title = used.some(Boolean) ? `Using ${used.filter(Boolean).join(' and ')}` : 'Nothing saved yet';
  return [{ key: 'recall', actor: 'Memory', title, details: rules, state: 'done' }];
}

function researchMoment({ task }: Run): Moment[] {
  if (task.currentStep === 'researcher' && !task.research) {
    return [{ key: 'research', actor: 'Researcher', title: 'Searching your documents', details: [], state: 'working' }];
  }
  if (!task.research) return [];
  const { queries, passages } = task.research;
  const documents = new Set(passages.map(({ documentId }) => documentId)).size;
  return [
    {
      key: 'research',
      actor: 'Researcher',
      title: `Found ${count(passages.length, 'passage')} in ${count(documents, 'document')}`,
      details: queries.slice(1),
      state: 'done',
    },
  ];
}

function draftMoments(draft: Draft, isLast: boolean, step: string | null): Moment[] {
  const { version, checks, score, feedback, request } = draft;
  const moments: Moment[] = [];
  if (request) {
    moments.push({ key: `ask-${version}`, actor: 'You', title: 'Asked for a change', details: [request], state: 'done' });
  }
  if (checks && score === null && feedback?.startsWith('The sentences without a source')) {
    return [
      ...moments,
      { key: `clean-${version}`, actor: 'You', title: 'Removed sentences without a source', details: [], state: 'done', version },
    ];
  }
  const writing = isLast && step === 'writer';
  moments.push({
    key: `write-${version}`,
    actor: 'Writer',
    title: writing ? `Writing version ${version}` : `Wrote version ${version}`,
    details: [],
    state: writing ? 'working' : 'done',
    version,
  });
  if (checks) {
    const { proven, total, unsupported, unchecked } = provenOf(draft);
    const notes = checks.filter(({ verdict }) => verdict === 'unsupported').map(({ note }) => note);
    const sentBack = !isLast && unsupported + Number((score ?? 10) < 7) > 0;
    moments.push({
      key: `check-${version}`,
      actor: 'Critic',
      title:
        proven === 0 && unchecked > 0
          ? 'Could not check the page'
          : `${proven} of ${total} sentences have a source${sentBack ? ', sent back' : ''}`,
      details: [
        ...(score === null ? [] : [`Score ${score} of 10.`]),
        ...(unchecked > 0 ? [`${count(unchecked, 'sentence')} not checked.`] : []),
        ...(unsupported > 0 ? notes.slice(0, MAX_NOTES) : feedback ? [feedback] : []),
      ],
      state: unsupported + unchecked > 0 ? 'problem' : 'done',
      version,
    });
  } else if (isLast && step === 'critic') {
    moments.push({
      key: `check-${version}`,
      actor: 'Critic',
      title: 'Checking every sentence',
      details: [],
      state: 'working',
      version,
    });
  }
  return moments;
}

function endMoments({ task }: Run): Moment[] {
  if (task.status === 'review') {
    return [{ key: 'review', actor: 'You', title: 'Your turn: approve it or ask for a change', details: [], state: 'waiting' }];
  }
  if (task.currentStep === 'memory') {
    return [{ key: 'memory', actor: 'Memory', title: 'Saving what it learned', details: [], state: 'working' }];
  }
  if (task.status !== 'complete') return [];
  return [
    { key: 'approved', actor: 'You', title: 'Approved the page', details: [], state: 'done' },
    {
      key: 'memory',
      actor: 'Memory',
      title: task.learned.length > 0 ? 'Learned for the next page' : 'Saved the page',
      details: task.learned,
      state: 'done',
    },
  ];
}

export function storyOf(run: Run): Moment[] {
  const step = run.task.currentStep;
  const moments = [
    ...memoryMoment(run),
    ...researchMoment(run),
    ...run.drafts.flatMap((draft, index) => draftMoments(draft, index === run.drafts.length - 1, step)),
    ...endMoments(run),
  ];
  if (moments.length === 0 && run.task.status !== 'error') {
    return [{ key: 'start', actor: 'Memory', title: 'Getting ready', details: [], state: 'working' }];
  }
  return moments;
}
