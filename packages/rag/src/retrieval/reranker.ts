import type { RetrievedChunk } from './types.js';

const SEMANTIC_WEIGHT = 0.7;
const KEYWORD_WEIGHT = 0.2;
const RECENCY_WEIGHT = 0.05;
const QUALITY_WEIGHT = 0.05;
const RECENCY_HALF_LIFE_MS = 90 * 24 * 60 * 60 * 1000;
const QUALITY_MIN_LENGTH = 50;
const QUALITY_MAX_LENGTH = 200;
const QUALITY_MIN_SCORE = 0.2;

function recencyScore(createdAt: Date, now: number): number {
  const age = Math.max(0, now - createdAt.getTime());
  return Math.pow(0.5, age / RECENCY_HALF_LIFE_MS);
}

function qualityScore(content: string): number {
  const len = content.trim().length;
  if (len >= QUALITY_MAX_LENGTH) return 1;
  if (len <= QUALITY_MIN_LENGTH) return QUALITY_MIN_SCORE;
  return (
    QUALITY_MIN_SCORE +
    ((len - QUALITY_MIN_LENGTH) / (QUALITY_MAX_LENGTH - QUALITY_MIN_LENGTH)) *
      (1 - QUALITY_MIN_SCORE)
  );
}

export function rerank(chunks: RetrievedChunk[], topK = 5): RetrievedChunk[] {
  if (chunks.length === 0) return [];

  const now = Date.now();

  const scored = chunks.map((chunk) => ({
    ...chunk,
    finalScore:
      SEMANTIC_WEIGHT * chunk.semanticScore +
      KEYWORD_WEIGHT * chunk.keywordScore +
      RECENCY_WEIGHT * recencyScore(chunk.createdAt, now) +
      QUALITY_WEIGHT * qualityScore(chunk.content),
  }));

  return scored.sort((a, b) => b.finalScore - a.finalScore).slice(0, topK);
}
