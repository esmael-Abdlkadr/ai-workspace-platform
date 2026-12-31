import { logger } from '@workspace/db';
import { askModel } from './base.js';
import { AgentOutputSchema } from './types.js';
import type { AgentInput, AgentOutput } from './types.js';

const SYSTEM_PROMPT = `You are a professional writer. Turn research findings into a clear markdown document that answers the task.

Requirements:
- Start with a # title, use ## sections, and keep it under 450 words
- Use only facts that are in the findings. Never add tips, options, channels or promises that are not there
- Write short, plain sentences. Leave out filler and sales language
- Answer the task directly and leave out findings that do not matter for it
- When a previous draft and reviewer feedback are given, fix every point and keep the good parts`;

export async function writerAgent(input: AgentInput): Promise<AgentOutput> {
  logger.info({ task: input.task }, 'WriterAgent started');

  if (!input.context) throw new Error('WriterAgent requires context (research findings)');

  const output = await askModel(
    SYSTEM_PROMPT,
    `Task: ${input.task}\n\nResearch Findings:\n${input.context}\n\nWrite the markdown document now:`,
    'strong',
  );

  const result = AgentOutputSchema.parse({
    agentName: 'writer',
    output,
    confidence: 7,
    metadata: { wordCount: output.split(/\s+/).length },
  });

  logger.info({ wordCount: result.metadata?.wordCount }, 'WriterAgent complete');
  return result;
}
