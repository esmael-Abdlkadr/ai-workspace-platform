import { z } from 'zod';
import { logger } from '@workspace/db';
import {
  CELL_SEPARATOR,
  checkSentences,
  linesOf,
  parsePage,
  sentencesOf,
  type Check,
  type CriticFinding,
  type Passage,
  type Proof,
  type Sentence,
} from '@workspace/page';
import { ModelsBusyError } from '@workspace/rag';
import { askModel, readJson } from './base.js';

export const PASS_SCORE = 7;
const MAX_SCORE_WITH_UNSUPPORTED = 5;
const MAX_TRIES = 2;
const MAX_ANSWER_TOKENS = 3500;
const ANSWER_TOKENS = 1200;
const ANSWER_TOKENS_PER_SENTENCE = 60;

const SYSTEM_PROMPT = `You are a strict fact checker. You get the numbered lines of a company's documents and the numbered sentences of a page. Return valid JSON only.

Give one entry for every sentence:
- {"n":1,"yes":["L4"]} when the lines state it. Name every line that is needed to prove it, and no other line
- {"n":2,"no":"..."} when a detail is not in the lines: a number, an offer, a condition, a channel, a promise or a tip. Say in a few words what is wrong
- {"n":3,"plain":true} when it states no fact, for example "Follow these steps."

A sentence with " | " is a table row, and the columns are given with it. Name a line for every cell. A cell must be true for its column. Answer "no" when one cell is not stated, or when a line gives a condition that the sentence leaves out.

Then judge the page as a whole. "missing" lists what the task or the request asks for and the lines hold, but the page leaves out. "score" is 0 to 10: 9 or 10 is ready, 7 or 8 is good with small gaps, below 7 must be rewritten. "feedback" is one short sentence. Never write line names like L4 in "no", "missing" or "feedback", because the reader does not see them.

{"sentences":[{"n":1,"yes":["L4","L5"]},{"n":2,"no":"..."}],"missing":["..."],"score":8,"feedback":"..."}`;

const FindingSchema = z.union([
  z.object({ n: z.number().int(), no: z.string().min(1) }),
  z.object({ n: z.number().int(), yes: z.array(z.coerce.string()).min(1) }),
  z.object({ n: z.number().int(), plain: z.literal(true) }),
]);

const AnswerSchema = z.object({
  sentences: z.array(z.unknown()),
  missing: z.array(z.string()).catch([]),
  score: z.number().min(0).max(10),
  feedback: z.string().catch(''),
});

export type Review = { checks: Check[]; score: number | null; feedback: string; corrections: string[] };

type CriticInput = { task: string; markdown: string; passages: Passage[]; request: string | null };
type Judgement = { findings: CriticFinding[]; missing: string[]; score: number | null; feedback: string };

function describeLines(lines: Proof[], passages: Passage[]): string {
  return passages
    .map(({ number, documentTitle }) => {
      const own = lines.flatMap(({ passage, quote }, index) => (passage === number ? [`L${index + 1} ${quote}`] : []));
      return `${documentTitle}\n${own.join('\n')}`;
    })
    .join('\n\n');
}

const withoutLineNames = (text: string): string => text.replace(/\bL\d+\b/g, 'the document');

function readFinding(finding: z.infer<typeof FindingSchema>, lines: Proof[]): CriticFinding {
  const base = { sentence: finding.n, proofs: [], note: '' };
  if ('no' in finding) return { ...base, verdict: 'unsupported', note: withoutLineNames(finding.no) };
  if ('plain' in finding) return { ...base, verdict: 'plain' };
  const proofs = finding.yes.flatMap((name) => lines[Number(name.replace(/\D/g, '')) - 1] ?? []);
  return { ...base, verdict: 'proved', proofs };
}

async function judge({ task, markdown, passages, request }: CriticInput): Promise<Judgement> {
  const page = parsePage(markdown);
  const sentences = sentencesOf(page);
  const columns = new Map(
    page.flatMap((block) => (block.kind === 'table' ? block.rows.map((row) => [row.id, block.head] as const) : [])),
  );
  const describe = ({ id, text }: Sentence): string => {
    const head = columns.get(id);
    return `${id}. ${text}${head ? ` (columns: ${head.join(CELL_SEPARATOR)})` : ''}`;
  };
  const lines = linesOf(passages);
  const answer = await askModel({
    tier: 'strong',
    maxTokens: Math.min(MAX_ANSWER_TOKENS, ANSWER_TOKENS + sentences.length * ANSWER_TOKENS_PER_SENTENCE),
    system: SYSTEM_PROMPT,
    user: [
      `Task: ${task}`,
      request ? `The person also asked: ${request}` : '',
      `Lines:\n${describeLines(lines, passages)}`,
      `Sentences:\n${sentences.map(describe).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  });

  const parsed = AnswerSchema.parse(readJson(answer));
  const findings = parsed.sentences.flatMap((entry) => {
    const finding = FindingSchema.safeParse(entry);
    return finding.success ? [readFinding(finding.data, lines)] : [];
  });
  return {
    findings,
    missing: parsed.missing.map(withoutLineNames),
    score: parsed.score,
    feedback: withoutLineNames(parsed.feedback),
  };
}

function countOpen(checks: Check[], { findings }: Judgement): number {
  const answered = new Set(findings.map(({ sentence }) => sentence));
  return checks.filter(({ sentence, verdict }) => verdict === 'unchecked' || !answered.has(sentence)).length;
}

const NO_JUDGEMENT: Judgement = {
  findings: [],
  missing: [],
  score: null,
  feedback: 'The critic did not answer. The app only looked for similar words.',
};

export async function review(input: CriticInput): Promise<Review> {
  const sentences = sentencesOf(parsePage(input.markdown));
  const task = `${input.task} ${input.request ?? ''}`;
  const checkWith = ({ findings }: Judgement): Check[] => checkSentences(sentences, findings, input.passages, task);

  let judgement = NO_JUDGEMENT;
  let checks = checkWith(judgement);
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      const next = await judge(input);
      const nextChecks = checkWith(next);
      if (judgement.score === null || countOpen(nextChecks, next) < countOpen(checks, judgement)) {
        judgement = next;
        checks = nextChecks;
      }
      if (countOpen(checks, judgement) === 0) break;
    } catch (error) {
      logger.warn({ err: error, attempt }, 'The critic gave no usable answer');
      if (error instanceof ModelsBusyError) break;
    }
  }

  const unsupported = checks.filter((check) => check.verdict === 'unsupported');
  const textOf = new Map(sentences.map((sentence) => [sentence.id, sentence.text]));

  return {
    checks,
    score:
      judgement.score !== null && unsupported.length > 0
        ? Math.min(judgement.score, MAX_SCORE_WITH_UNSUPPORTED)
        : judgement.score,
    feedback: judgement.feedback,
    corrections: [
      ...unsupported.map(({ sentence, note }) => `Take the wrong detail out of "${textOf.get(sentence) ?? ''}" and keep the rest. ${note}`),
      ...judgement.missing.map((item) => `Add what the passages say about: ${item}`),
      ...(unsupported.length + judgement.missing.length === 0 && judgement.feedback ? [judgement.feedback] : []),
    ],
  };
}
