import { createClient } from '@supabase/supabase-js';
import {
  buildLogSemanticText,
  EMBEDDING_DIMENSIONS,
  generateEmbeddings,
  type EmbeddingProvider,
  type IngestLogInput,
  type Severity,
} from './embeddings.ts';

export type ThreatCategory =
  | 'normal'
  | 'sqli'
  | 'brute_force'
  | 'error_spike'
  | 'novel_anomaly'
  | 'suspicious';

export interface LogEntry {
  id: string;
  created_at: string;
  source: string;
  method: string;
  path: string;
  status_code: number;
  ip_address: string;
  latency_ms: number;
  severity: Severity;
  message: string;
  payload: Record<string, unknown> | null;
  is_anomaly: boolean;
  anomaly_score: number;
  z_score: number | null;
  anomaly_reason: string | null;
  threat_category: ThreatCategory;
  similar_incident_count: number;
  max_similarity: number | null;
  is_novel_threat: boolean;
  cluster_label: string | null;
  trace_id: string | null;
}

export interface IngestResponse {
  ingested: number;
  anomalies_detected: number;
  embedding_provider: EmbeddingProvider;
  logs: LogEntry[];
}

interface NormalizedLogRow {
  source: string;
  method: string;
  path: string;
  status_code: number;
  ip_address: string;
  latency_ms: number;
  severity: Severity;
  message: string;
  payload: Record<string, unknown> | null;
  trace_id: string;
}

const MAX_BATCH_SIZE = 50;
const VALID_SEVERITIES = new Set<Severity>(['info', 'warn', 'error', 'critical']);

const LOG_ENTRY_COLUMNS = [
  'id',
  'created_at',
  'source',
  'method',
  'path',
  'status_code',
  'ip_address',
  'latency_ms',
  'severity',
  'message',
  'payload',
  'is_anomaly',
  'anomaly_score',
  'z_score',
  'anomaly_reason',
  'threat_category',
  'similar_incident_count',
  'max_similarity',
  'is_novel_threat',
  'cluster_label',
  'trace_id',
].join(',');

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function getEnv(name: string): string | undefined {
  const globalObj = globalThis as {
    Deno?: {
      env?: { get?: (key: string) => string | undefined };
      serve?: (handler: (req: Request) => Response | Promise<Response>) => unknown;
    };
    process?: { env?: Record<string, string | undefined> };
  };

  if (typeof globalObj.Deno?.env?.get === 'function') {
    return globalObj.Deno.env.get(name);
  }
  return globalObj.process?.env?.[name];
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function inferSeverity(statusCode: number): Severity {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'warn';
  return 'info';
}

function extractRawLogs(body: unknown): { logs: unknown[] } | { error: string } {
  if (Array.isArray(body)) {
    return { logs: body };
  }

  if (!isPlainObject(body)) {
    return {
      error:
        'Invalid request body: expected a log object, an array of logs, or { logs: [...] }',
    };
  }

  if ('logs' in body) {
    if (!Array.isArray(body.logs)) {
      return { error: "Invalid request body: 'logs' must be an array" };
    }
    return { logs: body.logs };
  }

  if ('message' in body) {
    return { logs: [body] };
  }

  return {
    error:
      "Invalid request body: expected a log object with 'message', an array of logs, or { logs: [...] }",
  };
}

function generateTraceId(): string {
  return `trc_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
}

function validateAndNormalizeLog(
  raw: unknown,
  index: number,
): { log: NormalizedLogRow } | { error: string } {
  if (!isPlainObject(raw)) {
    return { error: `Validation error at logs[${index}]: expected an object` };
  }

  const label = `logs[${index}]`;
  const input = raw as Partial<IngestLogInput>;

  if (typeof input.message !== 'string' || input.message.trim().length === 0) {
    return {
      error: `Validation error at ${label}: 'message' must be a non-empty string`,
    };
  }

  if (input.source !== undefined && typeof input.source !== 'string') {
    return { error: `Validation error at ${label}: 'source' must be a string` };
  }
  if (input.method !== undefined && typeof input.method !== 'string') {
    return { error: `Validation error at ${label}: 'method' must be a string` };
  }
  if (input.path !== undefined && typeof input.path !== 'string') {
    return { error: `Validation error at ${label}: 'path' must be a string` };
  }
  if (input.ip_address !== undefined && typeof input.ip_address !== 'string') {
    return { error: `Validation error at ${label}: 'ip_address' must be a string` };
  }
  if (
    input.trace_id !== undefined &&
    input.trace_id !== null &&
    typeof input.trace_id !== 'string'
  ) {
    return { error: `Validation error at ${label}: 'trace_id' must be a string` };
  }

  if (input.status_code !== undefined) {
    if (
      typeof input.status_code !== 'number' ||
      !Number.isFinite(input.status_code) ||
      input.status_code < 0 ||
      input.status_code > 599
    ) {
      return {
        error: `Validation error at ${label}: 'status_code' must be a number between 0 and 599`,
      };
    }
  }

  if (input.latency_ms !== undefined) {
    if (
      typeof input.latency_ms !== 'number' ||
      !Number.isFinite(input.latency_ms) ||
      input.latency_ms < 0
    ) {
      return {
        error: `Validation error at ${label}: 'latency_ms' must be a non-negative number`,
      };
    }
  }

  if (input.severity !== undefined && !VALID_SEVERITIES.has(input.severity)) {
    return {
      error: `Validation error at ${label}: 'severity' must be one of info, warn, error, critical`,
    };
  }

  if (
    input.payload !== undefined &&
    input.payload !== null &&
    !isPlainObject(input.payload)
  ) {
    return {
      error: `Validation error at ${label}: 'payload' must be a JSON object or null`,
    };
  }

  const statusCode =
    typeof input.status_code === 'number' ? Math.trunc(input.status_code) : 200;

  return {
    log: {
      source: input.source?.trim() || 'api-gateway',
      method: input.method?.trim().toUpperCase() || 'GET',
      path: input.path?.trim() || '/',
      status_code: statusCode,
      ip_address: input.ip_address?.trim() || '0.0.0.0',
      latency_ms:
        typeof input.latency_ms === 'number' ? Math.round(input.latency_ms) : 0,
      severity: input.severity ?? inferSeverity(statusCode),
      message: input.message.trim(),
      payload: input.payload ?? null,
      trace_id:
        typeof input.trace_id === 'string' && input.trace_id.trim().length > 0
          ? input.trace_id.trim()
          : generateTraceId(),
    },
  };
}

function toPgVectorLiteral(vector: number[]): string {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional vector, got ${vector.length}`,
    );
  }
  const sanitized = vector.map((v) =>
    Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : 0,
  );
  return `[${sanitized.join(',')}]`;
}

export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method === 'GET') {
    return jsonResponse(
      {
        status: 'ok',
        service: 'harlequins-ingest-logs',
      },
      200,
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { error: `Method ${req.method} not allowed` },
      405,
      { Allow: 'GET, POST, OPTIONS' },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const extracted = extractRawLogs(body);
  if ('error' in extracted) {
    return jsonResponse({ error: extracted.error }, 400);
  }

  if (extracted.logs.length === 0) {
    return jsonResponse({ error: 'At least one log entry is required' }, 400);
  }

  if (extracted.logs.length > MAX_BATCH_SIZE) {
    return jsonResponse(
      {
        error: `Batch size exceeds maximum of ${MAX_BATCH_SIZE} logs per request`,
        max_batch_size: MAX_BATCH_SIZE,
        received: extracted.logs.length,
      },
      400,
    );
  }

  const normalizedLogs: NormalizedLogRow[] = [];
  for (let i = 0; i < extracted.logs.length; i++) {
    const validated = validateAndNormalizeLog(extracted.logs[i], i);
    if ('error' in validated) {
      return jsonResponse({ error: validated.error }, 400);
    }
    normalizedLogs.push(validated.log);
  }

  const supabaseUrl = getEnv('SUPABASE_URL')?.trim();
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[ingest-logs] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    return jsonResponse(
      { error: 'Server configuration error: Supabase credentials not configured' },
      500,
    );
  }

  const semanticTexts = normalizedLogs.map((log) =>
    buildLogSemanticText({
      ...log,
      payload: log.payload ?? undefined,
    }),
  );

  const { vectors, provider } = await generateEmbeddings(semanticTexts);

  const rowsToInsert = normalizedLogs.map((log, index) => ({
    ...log,
    embedding: toPgVectorLiteral(vectors[index]),
  }));

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    db: {
      schema: 'public',
    },
  });

  const { data, error } = await supabase
    .from('logs')
    .insert(rowsToInsert)
    .select(LOG_ENTRY_COLUMNS);

  if (error) {
    console.error('[ingest-logs] Database insert error:', error.code, error.message);
    return jsonResponse(
      {
        error: 'Failed to insert logs into database',
        code: error.code,
        details: error.message,
      },
      500,
    );
  }

  const insertedLogs = (data ?? []) as unknown as LogEntry[];
  const anomaliesDetected = insertedLogs.filter((entry) =>
    Boolean(entry.is_anomaly),
  ).length;

  const responsePayload: IngestResponse = {
    ingested: insertedLogs.length,
    anomalies_detected: anomaliesDetected,
    embedding_provider: provider,
    logs: insertedLogs,
  };

  return jsonResponse(responsePayload, 201);
}

const denoRuntime = (globalThis as {
  Deno?: {
    serve?: (handler: (req: Request) => Response | Promise<Response>) => unknown;
  };
}).Deno;

if (typeof denoRuntime?.serve === 'function') {
  denoRuntime.serve(handleRequest);
}
