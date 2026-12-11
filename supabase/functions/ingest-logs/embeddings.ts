export type Severity = 'info' | 'warn' | 'error' | 'critical';

export interface IngestLogInput {
  source?: string;
  method?: string;
  path?: string;
  status_code?: number;
  ip_address?: string;
  latency_ms?: number;
  severity?: Severity;
  message: string;
  payload?: Record<string, unknown>;
  trace_id?: string;
}

export type EmbeddingProvider = 'openai' | 'deterministic-fallback';

export interface EmbeddingResult {
  vectors: number[][];
  provider: EmbeddingProvider;
}

export const EMBEDDING_DIMENSIONS = 1536;

const OPENAI_EMBEDDINGS_URL = 'https://api.openai.com/v1/embeddings';
const OPENAI_EMBEDDING_MODEL = 'text-embedding-3-small';
const OPENAI_TIMEOUT_MS = 12_000;
const MAX_SEMANTIC_TEXT_CHARS = 8000;
const MAX_NGRAM_CHARS = 2000;

interface OpenAIEmbeddingItem {
  index: number;
  embedding: number[];
}

interface OpenAIEmbeddingResponse {
  data?: OpenAIEmbeddingItem[];
  error?: { message?: string };
}

function getEnv(name: string): string | undefined {
  const globalObj = globalThis as {
    Deno?: { env?: { get?: (key: string) => string | undefined } };
    process?: { env?: Record<string, string | undefined> };
  };

  if (typeof globalObj.Deno?.env?.get === 'function') {
    return globalObj.Deno.env.get(name);
  }
  return globalObj.process?.env?.[name];
}

function stableStringify(value: unknown, seen = new WeakSet<object>()): string {
  if (value === null || value === undefined) {
    return String(value);
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (seen.has(value)) {
    return '"[Circular]"';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    const items = value.map((item) => stableStringify(item, seen));
    return `[${items.join(',')}]`;
  }

  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys.map(
    (key) => `${JSON.stringify(key)}:${stableStringify(record[key], seen)}`,
  );
  return `{${entries.join(',')}}`;
}

/**
 * Builds a canonical semantic representation of a log entry for vector embedding.
 */
export function buildLogSemanticText(log: IngestLogInput): string {
  const parts: string[] = [];

  if (log.severity) {
    parts.push(`severity=${log.severity}`);
  }
  if (log.source) {
    parts.push(`source=${log.source}`);
  }
  if (log.method || log.path) {
    const method = (log.method ?? 'GET').toUpperCase();
    const path = log.path ?? '/';
    parts.push(`http=${method} ${path}`);
  }
  if (typeof log.status_code === 'number' && Number.isFinite(log.status_code)) {
    const status = Math.trunc(log.status_code);
    const statusClass = `${Math.floor(status / 100)}xx`;
    parts.push(`status=${status} class=${statusClass}`);
  }
  if (log.ip_address) {
    parts.push(`ip=${log.ip_address}`);
  }
  if (typeof log.latency_ms === 'number' && Number.isFinite(log.latency_ms)) {
    parts.push(`latency=${Math.round(log.latency_ms)}ms`);
  }

  const message = typeof log.message === 'string' ? log.message.trim() : '';
  parts.push(`message=${message || 'empty'}`);

  if (
    log.payload &&
    typeof log.payload === 'object' &&
    !Array.isArray(log.payload) &&
    Object.keys(log.payload).length > 0
  ) {
    const serialized = stableStringify(log.payload);
    parts.push(`payload=${serialized.slice(0, 2000)}`);
  }

  return parts.join(' | ').slice(0, MAX_SEMANTIC_TEXT_CHARS);
}

function hash32(input: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  // Murmur3 32-bit finalizer for full bit avalanche (independent low/high bits)
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Generates a deterministic, L2-normalized 1536-dim vector using signed feature hashing.
 */
export function deterministicEmbedding(text: string): number[] {
  const vector = new Float64Array(EMBEDDING_DIMENSIONS);
  const normalized = text.trim() || 'empty';
  const lower = normalized.toLowerCase();

  const addFeature = (feature: string, weight: number): void => {
    const h1 = hash32(feature, 0x811c9dc5);
    const h2 = hash32(feature, 0x9e3779b9);
    const index = h1 % EMBEDDING_DIMENSIONS;
    const sign = (h2 >>> 31) === 0 ? 1 : -1;
    vector[index] += sign * weight;
  };

  // Word-level and structured tokens
  const rawTokens = lower.split(/[\s|]+/).filter(Boolean);
  const subTokens: string[] = [];
  const ngramTokens: string[] = [];

  for (const token of rawTokens) {
    const isVolatileField = token.startsWith('ip=') || token.startsWith('latency=');
    addFeature(`tok:${token}`, isVolatileField ? 0.2 : 1.5);

    const eqIdx = token.indexOf('=');
    const hasFieldPrefix =
      eqIdx > 0 &&
      /^(severity|source|http|status|class|ip|latency|message|payload)$/.test(
        token.slice(0, eqIdx),
      );
    const valuePart = hasFieldPrefix ? token.slice(eqIdx + 1) : token;

    if (!isVolatileField) {
      if (valuePart.length >= 3) {
        ngramTokens.push(valuePart);
      }

      // Security-relevant punctuation & operator patterns (SQLi, XSS, path traversal)
      const symbolMatches = valuePart.match(/--|\/\*|\*\/|\.\.\/|['";=<>()]+/g);
      if (symbolMatches) {
        for (const sym of symbolMatches) {
          addFeature(`sym:${sym}`, 1.6);
        }
      }
    }

    const splits = valuePart.split(/[/?&=:,;'"()[\]{}]+/).filter(Boolean);
    for (const part of splits) {
      if (part !== token) {
        addFeature(`sub:${part}`, isVolatileField ? 0.1 : 1.0);
      }
      if (!isVolatileField) {
        subTokens.push(part);
      }
    }
  }

  // Adjacent sub-token bigrams preserve phrase order (e.g. "union select", "failed login")
  for (let i = 0; i < subTokens.length - 1; i++) {
    addFeature(`bi:${subTokens[i]}_${subTokens[i + 1]}`, 1.2);
  }

  // Character 3-grams over semantic values (excluding boilerplate field labels)
  const ngramSource = ngramTokens.join(' ').slice(0, MAX_NGRAM_CHARS);
  for (let i = 0; i <= ngramSource.length - 3; i++) {
    const trigram = ngramSource.slice(i, i + 3);
    if (!trigram.includes(' ')) {
      addFeature(`ng3:${trigram}`, 0.45);
    }
  }

  // Full-string anchor ensures short inputs never collapse to a zero vector
  addFeature(`raw:${lower.slice(0, 512)}`, 0.25);

  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    normSq += vector[i] * vector[i];
  }
  if (normSq === 0) {
    vector[0] = 1;
    normSq = 1;
  }

  const invNorm = 1 / Math.sqrt(normSq);
  const result = new Array<number>(EMBEDDING_DIMENSIONS);
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    result[i] = vector[i] * invNorm;
  }
  return result;
}

function normalizeTexts(texts: string[]): string[] {
  return texts.map((text) => {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    return trimmed.length > 0 ? trimmed.slice(0, MAX_SEMANTIC_TEXT_CHARS) : 'empty';
  });
}

async function fetchOpenAIEmbeddings(
  texts: string[],
  apiKey: string,
): Promise<number[][]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);

  try {
    const response = await fetch(OPENAI_EMBEDDINGS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: OPENAI_EMBEDDING_MODEL,
        input: texts,
        dimensions: EMBEDDING_DIMENSIONS,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(`OpenAI API HTTP ${response.status}: ${errorBody.slice(0, 300)}`);
    }

    const parsed = (await response.json()) as OpenAIEmbeddingResponse;
    if (!Array.isArray(parsed.data) || parsed.data.length !== texts.length) {
      throw new Error('OpenAI API returned unexpected embedding count');
    }

    const sorted = [...parsed.data].sort((a, b) => a.index - b.index);
    return sorted.map((item) => {
      if (
        !Array.isArray(item.embedding) ||
        item.embedding.length !== EMBEDDING_DIMENSIONS ||
        item.embedding.some((v) => typeof v !== 'number' || !Number.isFinite(v))
      ) {
        throw new Error('OpenAI API returned invalid embedding vector');
      }
      return item.embedding;
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Generates 1536-dim semantic vectors via OpenAI text-embedding-3-small when OPENAI_API_KEY
 * is configured, falling back to deterministic L2-normalized feature hashing otherwise.
 */
export async function generateEmbeddings(texts: string[]): Promise<EmbeddingResult> {
  const apiKey = getEnv('OPENAI_API_KEY')?.trim();

  if (texts.length === 0) {
    return {
      vectors: [],
      provider: apiKey ? 'openai' : 'deterministic-fallback',
    };
  }

  const sanitized = normalizeTexts(texts);

  if (apiKey) {
    try {
      const vectors = await fetchOpenAIEmbeddings(sanitized, apiKey);
      return { vectors, provider: 'openai' };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(
        `[embeddings] OpenAI embedding failed (${reason}); using deterministic-fallback`,
      );
    }
  }

  return {
    vectors: sanitized.map((text) => deterministicEmbedding(text)),
    provider: 'deterministic-fallback',
  };
}
