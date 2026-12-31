import { z } from 'zod';
import { logger } from '@workspace/db';
import { checkSentences, parsePage, sentencesOf, type Check, type CriticFinding, type Passage } from '@workspace/page';
import { askModel, readJson } from './base.js';
import { describePassages } from './researcher.js';

export const PASS_SCORE = 7;
const MAX_SCORE_WITH_UNSUPPORTED = 5;

const SYSTEM_PROMPT = `You are a strict fact checker. You get numbered passages from a company's documents and the numbered sentences of a page. Return valid JSON only.

For every sentence:
- "yes": the passages state it. Give the passage number and copy the exact words that prove it, letter by letter, as short as possible but complete. Use two proofs when it needs two passages
- "no": a detail is not in the passages: a number, an offer, a condition, a channel, a promise or a tip. Say in one short sentence what is missing
- "plain": it states no fact, for example "Follow these steps."

Then judge the page as a whole. "missing" lists what the task or the request asks for and the passages hold, but the page leaves out. "score" is 0 to 10: 9 or 10 is ready, 7 or 8 is good with small gaps, below 7 must be rewritten. "feedback" is one or two short sentences.

{"sentences":[{"n":1,"answer":"yes","proof":[{"passage":2,"words":"exact words"}]},{"n":2,"answer":"no","why":"..."}],"missing":["..."],"score":8,"feedback":"..."}`;

const FindingSchema = z.object({
  n: z.number().int(),
  answer: z.enum(['yes', 'no', 'plain']),
  proof: z.array(z.object({ passage: z.number().int(), words: z.string() })).default([]),
  why: z.string().default(''),
});

const AnswerSchema = z.object({
  sentences: z.array(z.unknown()).default([]),
  missing: z.array(z.string()).default([]),
  score: z.number().min(0).max(10),
  feedback: z.string().default(''),
});

const VERDICTS = { yes: 'proved', no: 'unsupported', plain: 'plain' } as const;

export type Review = { checks: Check[]; score: number | null; feedback: string; corrections: string[] };

type CriticInput = { task: string; markdown: string; passages: Passage[]; request: string | null };
type Judgement = { findings: CriticFinding[]; missing: string[]; score: number | null; feedback: string };

async function judge({ task, markdown, passages, request }: CriticInput): Promise<Judgement> {
  const sentences = sentencesOf(parsePage(markdown));
  const answer = await askModel({
    tier: 'strong',
    maxTokens: 3500,
    system: SYSTEM_PROMPT,
    user: [
      `Task: ${task}`,
      request ? `The person also asked: ${request}` : '',
      `Passages:\n${describePassages(passages)}`,
      `Sentences:\n${sentences.map(({ id, text }) => `${id}. ${text}`).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  });

  const parsed = AnswerSchema.parse(readJson(answer));
  const findings = parsed.sentences.flatMap((entry) => {
    const finding = FindingSchema.safeParse(entry);
    if (!finding.success) return [];
    const { n, answer: verdict, proof, why } = finding.data;
    return [
      {
        sentence: n,
        verdict: VERDICTS[verdict],
        proofs: proof.map(({ passage, words }) => ({ passage, quote: words })),
        note: why,
      },
    ];
  });
  return { findings, missing: parsed.missing, score: parsed.score, feedback: parsed.feedback };
}

export async function review(input: CriticInput): Promise<Review> {
  const judgement = await judge(input).catch((error: unknown): Judgement => {
    logger.warn({ err: error }, 'The critic did not answer, comparing the words only');
    return {
      findings: [],
      missing: [],
      score: null,
      feedback: 'The critic was not available. Every sentence was only compared with the words of the documents.',
    };
  });

  const sentences = sentencesOf(parsePage(input.markdown));
  const task = `${input.task} ${input.request ?? ''}`;
  const checks = checkSentences(sentences, judgement.findings, input.passages, task);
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
