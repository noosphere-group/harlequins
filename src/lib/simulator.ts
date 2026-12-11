import type {
  IngestLogInput,
  IngestResponse,
  LogEntry,
  LogWindowMetric,
  Severity,
  ThreatCategory,
} from '../types/siem';

export type SimulationScenario = 'normal' | 'brute_force' | 'sqli' | 'error_spike';

export interface RulesConfig {
  sqli_enabled: boolean;
  brute_force_enabled: boolean;
  zscore_enabled: boolean;
  zscore_threshold: number;
}

export const DEFAULT_HEALTHY_RULES: RulesConfig = {
  sqli_enabled: true,
  brute_force_enabled: true,
  zscore_enabled: true,
  zscore_threshold: 2.0,
};

const ATTACKER_IPS = ['185.220.101.47', '91.240.118.172', '45.155.205.91', '193.32.162.88'];
const NORMAL_IPS = ['10.24.12.8', '10.24.18.42', '172.16.4.19', '192.0.2.14', '198.51.100.77'];

let bruteForceBurstCounter = 0;

function makeTraceId(prefix: string): string {
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  return `${prefix}_${rand}`;
}

function pick<T>(items: T[], index: number): T {
  return items[index % items.length];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ============================================================================
// Scenario Generators (3 primary scenarios + 500 Spike)
// ============================================================================

export function generateNormalTraffic(): IngestLogInput[] {
  const templates: Array<Omit<IngestLogInput, 'ip_address' | 'latency_ms'>> = [
    {
      source: 'api-gateway',
      method: 'GET',
      path: '/api/v1/users/me',
      status_code: 200,
      severity: 'info',
      message: 'Authenticated session profile fetched',
      payload: { user_id: 'usr_9281', region: 'us-east-1', cache: 'HIT' },
    },
    {
      source: 'catalog-service',
      method: 'GET',
      path: '/api/v1/products?limit=20&offset=0',
      status_code: 200,
      severity: 'info',
      message: 'Product catalog query executed cleanly',
      payload: { rows: 20, query_ms: 8 },
    },
    {
      source: 'checkout-api',
      method: 'POST',
      path: '/api/v1/orders',
      status_code: 201,
      severity: 'info',
      message: 'Order persisted and queued for fulfillment',
      payload: { order_id: 'ord_44109', currency: 'USD', items: 2 },
    },
    {
      source: 'auth-service',
      method: 'POST',
      path: '/api/v1/sessions/refresh',
      status_code: 200,
      severity: 'info',
      message: 'JWT refresh token rotated successfully',
      payload: { token_ttl_s: 3600, mfa_verified: true },
    },
    {
      source: 'billing-worker',
      method: 'GET',
      path: '/api/v1/invoices/inv_8812/pdf',
      status_code: 200,
      severity: 'info',
      message: 'Invoice PDF streamed to client',
      payload: { bytes: 48210, storage: 's3' },
    },
    {
      source: 'edge-health',
      method: 'GET',
      path: '/healthz',
      status_code: 200,
      severity: 'info',
      message: 'Readiness probe OK (pg pool healthy)',
      payload: { active_conns: 6, idle_conns: 14 },
    },
  ];

  const baseTrace = makeTraceId('trc_req');
  return templates.map((tpl, idx) => ({
    ...tpl,
    ip_address: pick(NORMAL_IPS, idx + randomInt(0, 4)),
    latency_ms: randomInt(11, 88),
    trace_id: `${baseTrace}_${Math.floor(idx / 2) + 1}`,
  }));
}

export function generateBruteForceTraffic(): IngestLogInput[] {
  const attackerIp = pick(ATTACKER_IPS, bruteForceBurstCounter++);
  const targetUsers = ['admin', 'root', 'postgres', 'ops_lead', 'finance_admin', 'secops', 'deploy'];
  const traceId = makeTraceId('trc_atk_bf');
  const services = ['edge-gateway', 'auth-service', 'auth-service', 'auth-service', 'admin-api', 'auth-service', 'postgres-api'];

  return targetUsers.map((username, idx) => {
    const isForbidden = idx >= 5;
    return {
      source: services[idx] ?? 'auth-service',
      method: 'POST',
      path: idx % 2 === 0 ? '/api/v1/auth/login' : '/api/v1/admin/token',
      status_code: isForbidden ? 403 : 401,
      ip_address: attackerIp,
      latency_ms: randomInt(18, 52),
      severity: idx >= 3 ? 'error' : 'warn',
      trace_id: traceId,
      message: isForbidden
        ? `Account locked / forbidden login attempt for "${username}" from ${attackerIp}`
        : `Invalid credentials for "${username}" (attempt ${idx + 1}/7 from ${attackerIp})`,
      payload: {
        username,
        attempt: idx + 1,
        user_agent: 'python-requests/2.31.0',
        reason: isForbidden ? 'rate_limit_lockout' : 'bad_password_hash',
      },
    };
  });
}

export function generateSqlInjectionTraffic(): IngestLogInput[] {
  const traceId = makeTraceId('trc_atk_sqli');

  return [
    {
      source: 'edge-gateway',
      method: 'GET',
      path: "/api/v1/users?id=1' OR 1=1 --",
      status_code: 403,
      ip_address: '45.155.205.91',
      latency_ms: randomInt(25, 60),
      severity: 'critical',
      trace_id: traceId,
      message: "SQLi tautology payload detected in query parameter: ' OR 1=1 --",
      payload: {
        param: 'id',
        raw_input: "1' OR 1=1 --",
        vector: 'tautology_auth_bypass',
      },
    },
    {
      source: 'catalog-service',
      method: 'GET',
      path: "/api/v1/products?search=' UNION SELECT usename,passwd FROM pg_shadow --",
      status_code: 500,
      ip_address: '45.155.205.91',
      latency_ms: randomInt(44, 110),
      severity: 'critical',
      trace_id: traceId,
      message: 'SQLi UNION SELECT credential exfiltration attempt against pg_shadow',
      payload: {
        param: 'search',
        raw_input: "' UNION SELECT usename,passwd FROM pg_shadow --",
        vector: 'union_exfiltration',
      },
    },
    {
      source: 'checkout-api',
      method: 'POST',
      path: '/api/v1/orders/filter',
      status_code: 400,
      ip_address: '45.155.205.91',
      latency_ms: randomInt(19, 45),
      severity: 'critical',
      trace_id: traceId,
      message: 'Destructive SQLi DDL payload blocked: DROP TABLE audit_logs',
      payload: {
        filter: "status='paid'; DROP TABLE audit_logs; --",
        vector: 'destructive_ddl',
      },
    },
    {
      source: 'postgres-api',
      method: 'GET',
      path: "/api/v1/search?q=1';SELECT pg_sleep(5)--",
      status_code: 504,
      ip_address: '45.155.205.91',
      latency_ms: randomInt(5012, 5180),
      severity: 'critical',
      trace_id: traceId,
      message: 'Time-based blind SQLi detected: pg_sleep(5) delayed response >5s',
      payload: {
        q: "1';SELECT pg_sleep(5)--",
        vector: 'time_based_blind_sqli',
        observed_delay_ms: 5040,
      },
    },
  ];
}

export function generateErrorSpikeTraffic(): IngestLogInput[] {
  const errors: Array<Omit<IngestLogInput, 'latency_ms'>> = [
    {
      source: 'billing-worker',
      method: 'POST',
      path: '/api/v1/payments/charge',
      status_code: 500,
      ip_address: '10.24.18.42',
      severity: 'error',
      message: 'PostgreSQL connection pool exhausted on primary shard (timeout 3000ms)',
      payload: { pool_max: 50, waiting_clients: 128, sqlstate: '53300' },
    },
    {
      source: 'checkout-api',
      method: 'POST',
      path: '/api/v1/orders/confirm',
      status_code: 500,
      ip_address: '10.24.12.8',
      severity: 'error',
      message: 'Unhandled transaction deadlock on table public.inventory_locks',
      payload: { sqlstate: '40P01', retry_count: 3 },
    },
    {
      source: 'reports-service',
      method: 'GET',
      path: '/api/v1/reports/export',
      status_code: 500,
      ip_address: '172.16.4.19',
      severity: 'critical',
      message: 'Worker OOM panic while streaming ledger export (exit code 137)',
      payload: { rss_mb: 2048, worker: 'pdf-renderer-04' },
    },
    {
      source: 'webhook-dispatcher',
      method: 'POST',
      path: '/api/v1/webhooks/dispatch',
      status_code: 502,
      ip_address: '10.24.18.42',
      severity: 'error',
      message: 'Upstream settlement gateway returned malformed 502 Bad Gateway',
      payload: { upstream: 'stripe-relay', attempt: 2 },
    },
    {
      source: 'billing-worker',
      method: 'POST',
      path: '/api/v1/payments/capture',
      status_code: 500,
      ip_address: '10.24.12.8',
      severity: 'error',
      message: 'PostgreSQL connection pool exhausted: remaining connection slots reserved',
      payload: { pool_max: 50, waiting_clients: 144, sqlstate: '53300' },
    },
    {
      source: 'api-gateway',
      method: 'GET',
      path: '/api/v1/orders/summary',
      status_code: 503,
      ip_address: '172.16.4.19',
      severity: 'critical',
      message: 'Circuit breaker OPEN for upstream checkout-api after consecutive 500s',
      payload: { circuit: 'open', failure_rate: 0.89 },
    },
  ];

  const spikeTraceId = makeTraceId('trc_err_spike');
  return errors.map((item) => ({
    ...item,
    latency_ms: randomInt(1150, 3900),
    trace_id: spikeTraceId,
  }));
}

export function generateScenarioInputs(scenario: SimulationScenario): IngestLogInput[] {
  switch (scenario) {
    case 'normal':
      return generateNormalTraffic();
    case 'brute_force':
      return generateBruteForceTraffic();
    case 'sqli':
      return generateSqlInjectionTraffic();
    case 'error_spike':
      return generateErrorSpikeTraffic();
  }
}

// ============================================================================
// Deterministic Vector Embedding & Cosine Similarity (Local pgvector twin)
// ============================================================================

const EMBEDDING_DIM = 64;

function tokenizeForEmbedding(input: {
  source: string;
  method: string;
  path: string;
  status_code: number;
  message: string;
  payload: Record<string, unknown> | null;
  threat_category: ThreatCategory;
}): string[] {
  const normalizedPath = input.path.toLowerCase().replace(/\d+/g, '#');
  const statusBucket = `${Math.floor(input.status_code / 100)}xx`;
  const raw = [
    input.threat_category,
    input.source,
    input.method,
    normalizedPath,
    statusBucket,
    input.message,
    input.payload ? JSON.stringify(input.payload) : '',
  ]
    .join(' ')
    .toLowerCase();

  const words = raw
    .replace(/[^a-z0-9_=#]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  // Emphasize high-signal security tokens and category
  const weighted: string[] = [];
  for (const word of words) {
    weighted.push(word);
    if (
      word === input.threat_category ||
      word.includes('union') ||
      word.includes('drop') ||
      word.includes('sleep') ||
      word.includes('login') ||
      word.includes('credentials') ||
      word.includes('pool') ||
      word.includes('deadlock') ||
      word.includes('sqli')
    ) {
      weighted.push(word, word);
    }
  }
  return weighted;
}

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function embedLogEntry(entry: {
  source: string;
  method: string;
  path: string;
  status_code: number;
  message: string;
  payload: Record<string, unknown> | null;
  threat_category: ThreatCategory;
}): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = tokenizeForEmbedding(entry);

  for (const token of tokens) {
    const h1 = fnv1aHash(token);
    const h2 = fnv1aHash(`sign:${token}`);
    const idx = h1 % EMBEDDING_DIM;
    const sign = h2 % 2 === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;

  for (let i = 0; i < EMBEDDING_DIM; i++) {
    vec[i] = vec[i] / norm;
  }
  return vec;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(1, dot));
}

// ============================================================================
// SQL Window Function Telemetry Engine (Rolling AVG / STDDEV / Z-Score)
// ============================================================================

export function computeWindowMetrics(logs: LogEntry[]): LogWindowMetric[] {
  if (logs.length === 0) return [];

  const timestamps = logs.map((l) => new Date(l.created_at).getTime()).filter((t) => !Number.isNaN(t));
  if (timestamps.length === 0) return [];

  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);
  const spanMs = maxTs - minTs;

  // Adaptive bucket granularity: 10s for real-time bursts, 60s for medium windows, 300s for longer history
  const bucketMs =
    spanMs <= 10 * 60 * 1000 ? 10_000 : spanMs <= 2 * 60 * 60 * 1000 ? 60_000 : 300_000;

  const endBucket = Math.floor(maxTs / bucketMs) * bucketMs;
  const maxBuckets = 18;
  const startBucket = Math.max(
    Math.floor(minTs / bucketMs) * bucketMs,
    endBucket - (maxBuckets - 1) * bucketMs
  );

  const grouped = new Map<number, { total: number; errors: number }>();
  for (let b = startBucket; b <= endBucket; b += bucketMs) {
    grouped.set(b, { total: 0, errors: 0 });
  }

  for (const log of logs) {
    const ts = new Date(log.created_at).getTime();
    if (Number.isNaN(ts)) continue;
    const b = Math.floor(ts / bucketMs) * bucketMs;
    if (b < startBucket) continue;
    const bucketData = grouped.get(b) ?? { total: 0, errors: 0 };
    bucketData.total += 1;
    const isErr =
      log.status_code >= 400 ||
      log.severity === 'error' ||
      log.severity === 'critical' ||
      log.is_anomaly;
    if (isErr) {
      bucketData.errors += 1;
    }
    grouped.set(b, bucketData);
  }

  const orderedBuckets = Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  const rawRates = orderedBuckets.map(([, val]) => (val.total > 0 ? val.errors / val.total : 0));

  const windowSize = 6;
  const metrics: LogWindowMetric[] = [];

  for (let i = 0; i < orderedBuckets.length; i++) {
    const [bucketTs, counts] = orderedBuckets[i];
    const currentRate = rawRates[i];

    // SQL equivalent: AVG(error_rate) OVER (ORDER BY bucket ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING)
    const preceding = rawRates.slice(Math.max(0, i - windowSize), i);
    const baseline = preceding.length > 0 ? preceding : [currentRate];

    const avg = baseline.reduce((sum, r) => sum + r, 0) / baseline.length;
    const variance =
      baseline.reduce((sum, r) => sum + Math.pow(r - avg, 2), 0) / baseline.length;
    const stddev = Math.sqrt(variance);

    // Minimum floor prevents division by zero on clean 0%-error baselines
    const effectiveStddev = Math.max(stddev, 0.12);
    const rawZ = counts.total === 0 ? 0 : (currentRate - avg) / effectiveStddev;
    const zScore = Number(Math.max(-3, Math.min(9.99, rawZ)).toFixed(2));
    const isSpike = zScore >= 2.0 && counts.errors > 0;

    metrics.push({
      bucket: new Date(bucketTs).toISOString(),
      total_logs: counts.total,
      error_logs: counts.errors,
      error_rate: Number(currentRate.toFixed(4)),
      rolling_avg_error_rate: Number(avg.toFixed(4)),
      rolling_stddev_error_rate: Number(stddev.toFixed(4)),
      z_score: zScore,
      is_spike: isSpike,
    });
  }

  return metrics;
}

// ============================================================================
// Local SQL + pgvector Rule & Clustering Simulation Engine
// ============================================================================

const SQLI_REGEX =
  /(?:%27|')\s*(?:or|and)\s+\d+=\d+|\bunion\s+(?:all\s+)?select\b|\bdrop\s+table\b|\bpg_sleep\s*\(|;\s*--/i;

function deriveClusterLabel(category: ThreatCategory, rawText: string): string {
  const lower = rawText.toLowerCase();
  if (category === 'sqli') {
    if (lower.includes('union')) return 'sqli-union-exfiltration';
    if (lower.includes('drop table')) return 'sqli-destructive-ddl';
    if (lower.includes('pg_sleep')) return 'sqli-time-blind';
    return 'sqli-tautology-bypass';
  }
  if (category === 'brute_force') return 'auth-credential-stuffing';
  if (category === 'error_spike') {
    if (lower.includes('pool') || lower.includes('53300')) return 'pg-connection-pool-exhaustion';
    if (lower.includes('deadlock')) return 'pg-tx-deadlock-spike';
    return 'http-5xx-cascade';
  }
  if (category === 'novel_anomaly') return 'novel-behavior-drift';
  return 'suspicious-probe';
}

export function processSimulatedLogs(
  inputs: IngestLogInput[],
  existingLogs: LogEntry[],
  rulesConfig: RulesConfig = DEFAULT_HEALTHY_RULES
): IngestResponse {
  const now = Date.now();
  const workingHistory = [...existingLogs];
  const createdLogs: LogEntry[] = [];

  for (let idx = 0; idx < inputs.length; idx++) {
    const input = inputs[idx];
    // Spread timestamps slightly inside the current 2s window for realistic ordering
    const createdAt = new Date(now - (inputs.length - 1 - idx) * 180).toISOString();
    const source = input.source ?? 'api-gateway';
    const method = input.method ?? 'GET';
    const path = input.path ?? '/';
    const statusCode = input.status_code ?? 200;
    const ipAddress = input.ip_address ?? '127.0.0.1';
    const latencyMs = input.latency_ms ?? 24;
    const payload = input.payload ?? null;
    const traceId = input.trace_id ?? null;
    const combinedText = `${path} ${input.message} ${payload ? JSON.stringify(payload) : ''}`;

    let threatCategory: ThreatCategory = 'normal';
    let isAnomaly = false;
    let anomalyScore = 0.06;
    let severity: Severity = input.severity ?? 'info';
    let anomalyReason: string | null = null;

    // 1. SQL Injection Pattern Rule (respects active rules.json sqli_enabled flag)
    if (rulesConfig.sqli_enabled && SQLI_REGEX.test(combinedText)) {
      threatCategory = 'sqli';
      isAnomaly = true;
      anomalyScore = 0.97;
      severity = 'critical';
      anomalyReason = `SQLi signature matched in ${method} ${path.split('?')[0]} from ${ipAddress}`;
    } else {
      // 2. Brute Force IP Window Rule (>=4 auth failures from same IP within 120s)
      const isAuthFailure = statusCode === 401 || statusCode === 403;
      if (rulesConfig.brute_force_enabled && isAuthFailure) {
        const windowStart = new Date(createdAt).getTime() - 120_000;
        const recentFailures = workingHistory.filter(
          (l) =>
            l.ip_address === ipAddress &&
            (l.status_code === 401 || l.status_code === 403) &&
            new Date(l.created_at).getTime() >= windowStart
        ).length;

        const totalFailures = recentFailures + 1;
        if (totalFailures >= 4) {
          threatCategory = 'brute_force';
          isAnomaly = true;
          anomalyScore = Math.min(0.96, 0.78 + totalFailures * 0.03);
          severity = totalFailures >= 6 ? 'critical' : 'error';
          anomalyReason = `Brute force burst: ${totalFailures} auth failures from ${ipAddress} within 2m window`;
        }
      }

      // 3. 5xx Error Spike / High Latency Rule (respects zscore_enabled)
      if (!isAnomaly && rulesConfig.zscore_enabled && statusCode >= 500) {
        threatCategory = 'error_spike';
        isAnomaly = true;
        anomalyScore = statusCode === 503 || latencyMs > 2500 ? 0.91 : 0.84;
        severity = statusCode >= 502 ? 'critical' : 'error';
        anomalyReason = `HTTP ${statusCode} surge on ${source} (${latencyMs}ms latency)`;
      }
    }

    // 4. pgvector Cosine Similarity Threat Memory lookup against prior anomalies
    let similarIncidentCount = 0;
    let maxSimilarity: number | null = null;
    let isNovelThreat = false;
    let clusterLabel: string | null = null;

    if (isAnomaly) {
      const candidateVec = embedLogEntry({
        source,
        method,
        path,
        status_code: statusCode,
        message: input.message,
        payload,
        threat_category: threatCategory,
      });

      const priorAnomalies = workingHistory.filter((l) => l.is_anomaly);
      const SIMILARITY_THRESHOLD = 0.74;

      let bestMatchScore = 0;
      let bestMatchCluster: string | null = null;
      let matchCount = 0;

      for (const prior of priorAnomalies) {
        const priorVec = embedLogEntry({
          source: prior.source,
          method: prior.method,
          path: prior.path,
          status_code: prior.status_code,
          message: prior.message,
          payload: prior.payload,
          threat_category: prior.threat_category,
        });
        const sim = cosineSimilarity(candidateVec, priorVec);
        if (sim > bestMatchScore) {
          bestMatchScore = sim;
          bestMatchCluster = prior.cluster_label;
        }
        if (sim >= SIMILARITY_THRESHOLD) {
          matchCount += 1;
        }
      }

      maxSimilarity = priorAnomalies.length > 0 ? Number(bestMatchScore.toFixed(3)) : null;
      similarIncidentCount = matchCount;
      isNovelThreat = matchCount === 0;
      clusterLabel =
        !isNovelThreat && bestMatchCluster
          ? bestMatchCluster
          : deriveClusterLabel(threatCategory, combinedText);
    }

    const entry: LogEntry = {
      id: makeUuid(),
      created_at: createdAt,
      source,
      method,
      path,
      status_code: statusCode,
      ip_address: ipAddress,
      latency_ms: latencyMs,
      severity,
      message: input.message,
      payload,
      is_anomaly: isAnomaly,
      anomaly_score: anomalyScore,
      z_score: null,
      anomaly_reason: anomalyReason,
      threat_category: threatCategory,
      similar_incident_count: similarIncidentCount,
      max_similarity: maxSimilarity,
      is_novel_threat: isNovelThreat,
      cluster_label: clusterLabel,
      trace_id: traceId,
    };

    createdLogs.push(entry);
    workingHistory.push(entry);
  }

  // Recompute rolling window Z-Score across the updated history
  const metrics = computeWindowMetrics(workingHistory);
  const latestMetric = metrics[metrics.length - 1];
  const latestZ = latestMetric ? latestMetric.z_score : 0;

  const enrichedLogs = createdLogs.map((log) => {
    if (!log.is_anomaly) {
      return { ...log, z_score: Number(Math.max(-0.5, Math.min(1.2, latestZ)).toFixed(2)) };
    }
    const baseZ = log.threat_category === 'sqli' ? 3.4 : log.threat_category === 'brute_force' ? 2.9 : 3.1;
    const computedZ = Number(Math.max(latestZ, baseZ).toFixed(2));
    return { ...log, z_score: computedZ };
  });

  return {
    ingested: enrichedLogs.length,
    anomalies_detected: enrichedLogs.filter((l) => l.is_anomaly).length,
    embedding_provider: 'deterministic-fallback',
    logs: enrichedLogs,
  };
}

// ============================================================================
// Initial Baseline Logs (14 normal logs + 1 historical alert)
// ============================================================================

export function createInitialDemoLogs(): LogEntry[] {
  const now = Date.now();
  const baseNormal: Array<Omit<LogEntry, 'id' | 'created_at'>> = [
    {
      source: 'api-gateway',
      method: 'GET',
      path: '/api/v1/users/me',
      status_code: 200,
      ip_address: '10.24.12.8',
      latency_ms: 19,
      severity: 'info',
      message: 'User profile fetched from edge cache',
      payload: { cache: 'HIT', user_id: 'usr_104' },
      is_anomaly: false,
      anomaly_score: 0.04,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'catalog-service',
      method: 'GET',
      path: '/api/v1/products?category=observability',
      status_code: 200,
      ip_address: '172.16.4.19',
      latency_ms: 34,
      severity: 'info',
      message: 'Catalog search completed',
      payload: { results: 18 },
      is_anomaly: false,
      anomaly_score: 0.05,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'auth-service',
      method: 'POST',
      path: '/api/v1/sessions/refresh',
      status_code: 200,
      ip_address: '10.24.18.42',
      latency_ms: 27,
      severity: 'info',
      message: 'Session JWT refreshed cleanly',
      payload: { provider: 'supabase-auth' },
      is_anomaly: false,
      anomaly_score: 0.03,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'checkout-api',
      method: 'POST',
      path: '/api/v1/orders',
      status_code: 201,
      ip_address: '192.0.2.14',
      latency_ms: 62,
      severity: 'info',
      message: 'Order created and committed to PostgreSQL',
      payload: { order_id: 'ord_90211', total_usd: 149.0 },
      is_anomaly: false,
      anomaly_score: 0.07,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'edge-health',
      method: 'GET',
      path: '/healthz',
      status_code: 200,
      ip_address: '10.24.12.8',
      latency_ms: 9,
      severity: 'info',
      message: 'Healthcheck probe OK',
      payload: { pgvector: 'ready', uptime_s: 84210 },
      is_anomaly: false,
      anomaly_score: 0.02,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'billing-worker',
      method: 'GET',
      path: '/api/v1/invoices/inv_7721',
      status_code: 200,
      ip_address: '198.51.100.77',
      latency_ms: 41,
      severity: 'info',
      message: 'Invoice metadata retrieved',
      payload: { status: 'paid' },
      is_anomaly: false,
      anomaly_score: 0.05,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
    {
      source: 'api-gateway',
      method: 'GET',
      path: '/api/v1/notifications',
      status_code: 200,
      ip_address: '172.16.4.19',
      latency_ms: 23,
      severity: 'info',
      message: 'Notifications stream polled',
      payload: { unread: 2 },
      is_anomaly: false,
      anomaly_score: 0.04,
      z_score: 0.0,
      anomaly_reason: null,
      threat_category: 'normal',
      similar_incident_count: 0,
      max_similarity: null,
      is_novel_threat: false,
      cluster_label: null,
    },
  ];

  // Build 14 normal logs + 1 historical alert across the past 145 seconds
  const timelineOffsetsSec = [145, 134, 122, 111, 100, 91, 80, 70, 61, 52, 41, 31, 21, 12, 5];
  const logs: LogEntry[] = [];

  for (let i = 0; i < 15; i++) {
    const createdAt = new Date(now - timelineOffsetsSec[i] * 1000).toISOString();
    // Place 1 historical alert at index 7 (~70s ago) so chart + AlertsPanel are immediately alive
    if (i === 7) {
      logs.push({
        id: makeUuid(),
        created_at: createdAt,
        source: 'api-gateway',
        method: 'GET',
        path: "/api/v1/accounts?id=42' OR 1=1 --",
        status_code: 403,
        ip_address: '103.149.28.14',
        latency_ms: 47,
        severity: 'critical',
        message: "Historical SQLi reconnaissance probe blocked on /api/v1/accounts (' OR 1=1 --)",
        payload: {
          param: 'id',
          raw_input: "42' OR 1=1 --",
          vector: 'tautology_recon',
        },
        is_anomaly: true,
        anomaly_score: 0.94,
        z_score: 4.17,
        anomaly_reason: 'SQLi tautology signature matched in GET /api/v1/accounts from 103.149.28.14',
        threat_category: 'sqli',
        similar_incident_count: 0,
        max_similarity: null,
        is_novel_threat: true,
        cluster_label: 'sqli-tautology-bypass',
        trace_id: 'trc_atk_hist01',
      });
    } else {
      const tpl = baseNormal[i % baseNormal.length];
      logs.push({
        ...tpl,
        id: makeUuid(),
        created_at: createdAt,
        latency_ms: tpl.latency_ms + (i % 5) * 4,
        trace_id: i === 6 ? 'trc_atk_hist01' : `trc_base_${Math.floor(i / 3) + 1}`,
      });
    }
  }

  // Return newest-first order matching `ORDER BY created_at DESC`
  return logs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

// ============================================================================
// Copyable cURL Snippet Builder
// ============================================================================

export function buildCurlCommand(
  endpointUrl: string,
  anonKey: string,
  scenario: SimulationScenario
): string {
  const sampleMap: Record<SimulationScenario, IngestLogInput> = {
    normal: {
      source: 'api-gateway',
      method: 'GET',
      path: '/api/v1/users/me',
      status_code: 200,
      ip_address: '10.24.12.8',
      latency_ms: 21,
      severity: 'info',
      message: 'Authenticated user profile fetched',
      payload: { user_id: 'usr_9281', cache: 'HIT' },
    },
    sqli: {
      source: 'api-gateway',
      method: 'GET',
      path: "/api/v1/users?id=1' OR 1=1 --",
      status_code: 403,
      ip_address: '45.155.205.91',
      latency_ms: 38,
      severity: 'critical',
      message: "SQLi payload detected: ' OR 1=1 --",
      payload: { query: "admin' OR 1=1 --", vector: 'tautology_auth_bypass' },
    },
    brute_force: {
      source: 'auth-service',
      method: 'POST',
      path: '/api/v1/auth/login',
      status_code: 401,
      ip_address: '185.220.101.47',
      latency_ms: 29,
      severity: 'error',
      message: 'Invalid credentials for admin (attempt 6/7)',
      payload: { username: 'admin', attempt: 6, user_agent: 'python-requests/2.31.0' },
    },
    error_spike: {
      source: 'billing-worker',
      method: 'POST',
      path: '/api/v1/payments/charge',
      status_code: 500,
      ip_address: '10.24.18.42',
      latency_ms: 2840,
      severity: 'critical',
      message: 'PostgreSQL connection pool exhausted on primary shard',
      payload: { sqlstate: '53300', waiting_clients: 128 },
    },
  };

  const token = anonKey || 'YOUR_SUPABASE_ANON_KEY';
  const bodyJson = JSON.stringify({ logs: [sampleMap[scenario]] }, null, 2);

  return `curl -X POST '${endpointUrl}' \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer ${token}' \\
  -H 'apikey: ${token}' \\
  -d '${bodyJson}'`;
}
