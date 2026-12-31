import OpenAI from 'openai';
import { logger } from '@workspace/db';

const REQUEST_TIMEOUT_MS = 45_000;
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type CompletionOptions = {
  messages: ChatMessage[];
  tier: 'strong' | 'fast' | 'review';
  temperature: number;
  maxTokens: number;
};

type Candidate = { baseURL: string; apiKey: string; model: string };

export class ModelsBusyError extends Error {
  readonly status = 429;

  constructor(cause: unknown) {
    super('Every AI model is busy or unavailable', { cause });
    this.name = 'ModelsBusyError';
  }
}

function candidates(tier: CompletionOptions['tier']): Candidate[] {
  const groqKey = process.env['GROQ_API_KEY'];
  const geminiKey = process.env['GEMINI_API_KEY'];
  const strong = process.env['GROQ_MODEL'] ?? 'openai/gpt-oss-120b';
  const fast = process.env['GROQ_FAST_MODEL'] ?? 'openai/gpt-oss-20b';
  const review = process.env['GROQ_REVIEW_MODEL'] ?? 'qwen/qwen3.8-27b';
  const order = { strong: [strong, review], fast: [fast, review], review: [review, strong] };

  const groq = groqKey
    ? order[tier].map((model) => ({ baseURL: GROQ_BASE_URL, apiKey: groqKey, model }))
    : [];
  const gemini = geminiKey
    ? [
        {
          baseURL: GEMINI_BASE_URL,
          apiKey: geminiKey,
          model: process.env['GEMINI_CHAT_MODEL'] ?? 'gemini-3.5-flash-lite',
        },
      ]
    : [];

  return [...groq, ...gemini];
}

async function request(candidate: Candidate, options: CompletionOptions): Promise<string> {
  const client = new OpenAI({
    apiKey: candidate.apiKey,
    baseURL: candidate.baseURL,
    maxRetries: 0,
    timeout: REQUEST_TIMEOUT_MS,
  });

  const response = await client.chat.completions.create({
    model: candidate.model,
    messages: options.messages,
    temperature: options.temperature,
    max_completion_tokens: options.maxTokens,
    ...(candidate.model.includes('gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
  });

  const content = response.choices[0]?.message?.content?.trim();
  if (!content) throw new Error(`${candidate.model} returned an empty answer`);

  logger.info({ model: candidate.model, tokens: response.usage?.total_tokens }, 'Model answered');
  return content;
}

export async function complete(options: CompletionOptions): Promise<string> {
  const available = candidates(options.tier);
  if (available.length === 0) throw new Error('Set GROQ_API_KEY or GEMINI_API_KEY');

  let lastError: unknown;
  for (const candidate of available) {
    try {
      return await request(candidate, options);
    } catch (error) {
      lastError = error;
      logger.warn(
        { model: candidate.model, error: error instanceof Error ? error.message : String(error) },
        'Model failed, trying the next one',
      );
    }
  }
  throw new ModelsBusyError(lastError);
}
