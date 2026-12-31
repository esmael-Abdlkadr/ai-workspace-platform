import { z } from 'zod';
import { logger } from '@workspace/db';
import { askModel } from './base.js';
import { AgentOutputSchema } from './types.js';
import type { AgentInput, AgentOutput } from './types.js';

const MAX_SCORE_WITH_INVENTED_FACTS = 5;

const SYSTEM_PROMPT = `You are a strict fact checker and editor. You review a document against the research findings it was written from. Return valid JSON only, with no other text.

Work in this order:
1. Go through the document line by line. Look for every detail the findings do not state: a number, an offer, a condition, a channel, a way of doing something, a promise or a tip. A detail in brackets counts too. "Free training (on-site or online)" is unsupported when the findings only say "free training".
2. List what the task asks for that the findings hold but the document leaves out.
3. Score the document from 0 to 10. 9-10 is ready to publish, 7-8 is good with small gaps, below 7 must be rewritten.

Headings, short summaries and rewording of supported facts are fine and must not be listed.

Return exactly this structure:
{"unsupported": ["<exact words from the document>"], "missing": ["<short note>"], "score": <number>, "feedback": "<at most two short sentences saying what to change>"}`;

const ReviewSchema = z.object({
  unsupported: z.array(z.string()).default([]),
  missing: z.array(z.string()).default([]),
  score: z.number().min(0).max(10),
  feedback: z.string(),
});

function parseReview(raw: string): { score: number; feedback: string } {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error('CriticAgent: no JSON in the answer');

  const review = ReviewSchema.parse(JSON.parse(json));
  if (review.unsupported.length === 0) return { score: review.score, feedback: review.feedback };

  const invented = review.unsupported.map((claim) => `"${claim}"`).join(', ');
  return {
    score: Math.min(review.score, MAX_SCORE_WITH_INVENTED_FACTS),
    feedback: `Not in the documents: ${invented}. ${review.feedback}`,
  };
}

export async function criticAgent(input: AgentInput): Promise<AgentOutput> {
  logger.info({ task: input.task }, 'CriticAgent started');

  if (!input.context) throw new Error('CriticAgent requires context (findings and document)');

  const raw = await askModel(SYSTEM_PROMPT, `Task: ${input.task}\n\n${input.context}`, 'review');
  const { score, feedback } = parseReview(raw);

  const result = AgentOutputSchema.parse({
    agentName: 'critic',
    output: `Score: ${score}/10. ${feedback}`,
    confidence: score,
    metadata: { score, feedback },
  });

  logger.info({ score }, 'CriticAgent complete');
  return result;
}
