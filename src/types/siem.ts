export type Severity = 'info' | 'warn' | 'error' | 'critical';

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
  trace_id?: string | null;
}

export interface LogWindowMetric {
  bucket: string;
  total_logs: number;
  error_logs: number;
  error_rate: number;
  rolling_avg_error_rate: number;
  rolling_stddev_error_rate: number;
  z_score: number;
  is_spike: boolean;
}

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
  trace_id?: string | null;
}

export interface IngestResponse {
  ingested: number;
  anomalies_detected: number;
  embedding_provider: 'openai' | 'deterministic-fallback';
  logs: LogEntry[];
}
