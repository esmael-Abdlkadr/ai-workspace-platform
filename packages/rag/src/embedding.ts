import { OllamaEmbeddings } from '@langchain/ollama';
import { logger } from '@workspace/db';

const DIMENSIONS = 768;
const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

type Purpose = 'document' | 'query';

type EmbeddingProvider = {
  batchSize: number;
  embed: (texts: string[], purpose: Purpose) => Promise<number[][]>;
};

function geminiProvider(apiKey: string): EmbeddingProvider {
  const model = process.env['GEMINI_EMBEDDING_MODEL'] ?? 'gemini-embedding-001';

  return {
    batchSize: 50,
    async embed(texts, purpose): Promise<number[][]> {
      const response = await fetch(`${GEMINI_URL}/${model}:batchEmbedContents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          requests: texts.map((text) => ({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            taskType: purpose === 'document' ? 'RETRIEVAL_DOCUMENT' : 'RETRIEVAL_QUERY',
            outputDimensionality: DIMENSIONS,
          })),
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) throw new Error(`Gemini embeddings returned HTTP ${response.status}`);

      const body = (await response.json()) as { embeddings: { values: number[] }[] };
      return body.embeddings.map((embedding) => embedding.values);
    },
  };
}

function ollamaProvider(): EmbeddingProvider {
  const client = new OllamaEmbeddings({
    baseUrl: process.env['OLLAMA_BASE_URL'] ?? 'http://localhost:11434',
    model: process.env['OLLAMA_EMBEDDING_MODEL'] ?? 'nomic-embed-text',
  });

  return {
    batchSize: 10,
    embed: (texts, purpose) => client.embedDocuments(texts.map((text) => `search_${purpose}: ${text}`)),
  };
}

function getProvider(): EmbeddingProvider {
  const geminiKey = process.env['GEMINI_API_KEY'];
  return geminiKey ? geminiProvider(geminiKey) : ollamaProvider();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function embedWithRetry(
  provider: EmbeddingProvider,
  texts: string[],
  purpose: Purpose,
  attempt = 0,
): Promise<number[][]> {
  try {
    return await provider.embed(texts, purpose);
  } catch (error) {
    if (attempt >= MAX_RETRIES) {
      logger.error({ err: error, attempt }, 'Embedding failed after max retries');
      throw error;
    }
    const backoffMs = BASE_BACKOFF_MS * Math.pow(2, attempt);
    logger.warn({ attempt, backoffMs }, 'Embedding failed, retrying');
    await sleep(backoffMs);
    return embedWithRetry(provider, texts, purpose, attempt + 1);
  }
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const provider = getProvider();
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += provider.batchSize) {
    const batch = texts.slice(i, i + provider.batchSize);
    results.push(...(await embedWithRetry(provider, batch, 'document')));
  }

  return results;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [embedding] = await embedWithRetry(getProvider(), [text], 'query');
  if (!embedding) throw new Error('Embedding the query returned nothing');
  return embedding;
}
