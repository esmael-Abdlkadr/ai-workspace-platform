import { setTimeout as sleep } from 'node:timers/promises';
import OpenAI from 'openai';
import { logger } from '@workspace/db';

const REQUEST_TIMEOUT_MS = 45_000;
const MAX_WAIT_MS = 45_000;
const BACKUP_MAX_TOKENS = 1000;
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type CompletionOptions = {
  messages: ChatMessage[];
  tier: 'strong' | 'fast';
  temperature: number;
  maxTokens: number;
  onText?: (textSoFar: string) => void;
};

type Candidate = { baseURL: string; apiKey: string; model: string; maxTokens?: number };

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
  const backup = process.env['GROQ_BACKUP_MODEL'] ?? 'qwen/qwen3.8-27b';
  const order = { strong: [strong, fast, backup], fast: [fast, backup] };

  const groq = groqKey
    ? order[tier].map((model) => ({
        baseURL: GROQ_BASE_URL,
        apiKey: groqKey,
        model,
        ...(model === backup ? { maxTokens: BACKUP_MAX_TOKENS } : {}),
      }))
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

async function readStream(
  stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
  onText: (textSoFar: string) => void,
): Promise<string> {
  let text = '';
  for await (const chunk of stream) {
    const piece = chunk.choices[0]?.delta?.content;
    if (!piece) continue;
    text += piece;
    onText(text);
  }
  return text.trim();
}

async function request(candidate: Candidate, options: CompletionOptions): Promise<string> {
  const client = new OpenAI({
    apiKey: candidate.apiKey,
    baseURL: candidate.baseURL,
    maxRetries: 0,
    timeout: REQUEST_TIMEOUT_MS,
  });

  const body = {
    model: candidate.model,
    messages: options.messages,
    temperature: options.temperature,
    max_completion_tokens: Math.min(options.maxTokens, candidate.maxTokens ?? options.maxTokens),
    ...(candidate.model.includes('gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
  };

  const content = options.onText
    ? await readStream(await client.chat.completions.create({ ...body, stream: true }), options.onText)
    : (await client.chat.completions.create(body)).choices[0]?.message?.content?.trim();
  if (!content) throw new Error(`${candidate.model} returned an empty answer`);

  logger.info({ model: candidate.model }, 'Model answered');
  return content;
}

function waitAskedBy(error: unknown): number {
  if (!(error instanceof OpenAI.RateLimitError)) return Infinity;
  const seconds = Number(error.headers.get('retry-after') ?? NaN);
  return Number.isFinite(seconds) ? seconds * 1000 + 500 : Infinity;
}

export async function complete(options: CompletionOptions): Promise<string> {
  const available = candidates(options.tier);
  if (available.length === 0) throw new Error('Set GROQ_API_KEY or GEMINI_API_KEY');

  let patience = MAX_WAIT_MS;
  for (;;) {
    let lastError: unknown;
    let wait = Infinity;
    for (const candidate of available) {
      try {
        return await request(candidate, options);
      } catch (error) {
        lastError = error;
        wait = Math.min(wait, waitAskedBy(error));
        logger.warn(
          { model: candidate.model, error: error instanceof Error ? error.message : String(error) },
          'Model failed, trying the next one',
        );
      }
    }
    if (wait > patience) throw new ModelsBusyError(lastError);
    patience -= wait;
    logger.info({ wait }, 'Every model is busy, waiting');
    await sleep(wait);
  }
}
