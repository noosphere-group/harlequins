<div align="center">

# ◆ HARLEQUINS — pgSIEM ◇

**Real-Time Log Anomaly Detector powered by PostgreSQL, `pgvector`, Supabase Realtime, and Edge Functions**

`PostgreSQL 15+` · `pgvector (HNSW)` · `Supabase Edge Functions` · `Supabase Realtime` · `React 19` · `Vite 6` · `Tailwind CSS 4`

</div>

---

## ◇ Overview

**Harlequins (`pgSIEM`)** is a PostgreSQL-native Security Information and Event Management (SIEM) engine and real-time telemetry console. Instead of shipping logs into an external analytics cluster, Harlequins turns PostgreSQL itself into the detection pipeline—combining **pure SQL statistical window functions** with **`pgvector` semantic threat memory** and streaming live incidents to the browser over **Supabase Realtime**.

Designed with a sharp **Harlequin geometric diamond** aesthetic, the dashboard offers:

- **Blanco / Negro Dual Theme** — High-contrast monochrome light (*Blanco*) and dark (*Negro*) modes tuned for incident triage.
- **Minimalist `ES / EN` Switcher** — Instant bilingual interface switching between Spanish and English.
- **Zero-Backend-Bloat SIEM Engine** — Ingestion, embedding generation, Z-score anomaly scoring, and vector similarity search execute directly across Edge Functions and PostgreSQL triggers.

---

## ◆ Architecture

```mermaid
flowchart LR
    Client["Client Apps / Simulators / cURL"] -->|HTTPS POST JSON| Edge["Supabase Edge Function (ingest-logs + OpenAI Embeddings)"]
    Edge -->|Insert Log + 1536d Vector| PG[("PostgreSQL (logs table)")]
    PG -->|BEFORE/AFTER Trigger| Stats["SQL Window Functions (AVG / STDDEV Z-Score)"]
    PG -->|HNSW Cosine Index| Vec["pgvector Similarity Search (Threat Memory)"]
    Stats -->|Anomaly Verdict + Score| PG
    Vec -->|Similarity + Novelty Flag| PG
    PG -->|WAL Change Stream| RT["Supabase Realtime (postgres_changes)"]
    PG -->|trace_id + get_correlated_trace| Trace["Connected Logs Correlation"]
    Storage["Supabase Storage (siem-rules / rules.json)"] <-->|Version History + 1-Click Rollback| RulesFn["Edge Function (rules-versioning)"]
    RT -->|WebSocket Push| UI["Harlequins Dashboard (Vercel / React)"]
    Trace -->|Multi-Stage Attack Timeline| UI
    RulesFn -->|Rule Audit & Restore| UI
```

### How a Log Moves Through the Pipeline

1. **Ingest (`ingest-logs`)**: Clients, traffic simulators, or `curl` send HTTP request logs (`IngestLogInput`) to the Supabase Edge Function. It requests an embedding from OpenAI (or falls back to a deterministic vector when `OPENAI_API_KEY` is absent) and writes to `public.logs` (including optional `trace_id` for cross-service correlation).
2. **Statistical Scoring (Pure SQL)**: PostgreSQL evaluates rolling error-rate baselines using `AVG()` and `STDDEV()` window functions (`LogWindowMetric`), flagging Z-score spikes and volumetric anomalies automatically inside the database.
3. **Semantic Threat Memory (`pgvector`)**: An HNSW vector index compares the incoming log's embedding against historical incidents to populate `similar_incident_count`, `max_similarity`, `is_novel_threat`, and `cluster_label`.
4. **Connected Logs & Rule Integrity (Launch Week 16)**: Multi-stage attacks sharing a `trace_id` are stitched across services via `get_correlated_trace`, while detection rules in `siem-rules/rules.json` are protected by Storage Versioning and 1-click rollback via `rules-versioning`.
5. **Live Streaming (`Supabase Realtime`)**: Committed rows broadcast immediately over `postgres_changes` to the **Harlequins Dashboard** on Vercel.

---

## ◇ Key Features

### 1. Pure SQL Statistical Anomaly Detection
- Computes rolling error rates, moving averages (`rolling_avg_error_rate`), standard deviations (`rolling_stddev_error_rate`), and `z_score` directly in PostgreSQL via SQL window functions and triggers.
- Detects `error_spike`, `brute_force`, `sqli`, `novel_anomaly`, and `suspicious` patterns with deterministic `anomaly_score` and human-readable `anomaly_reason` annotations—no external stream processor required.

### 2. `pgvector` Threat Memory & Novelty Detection
- Stores log message embeddings alongside structured HTTP telemetry (`method`, `path`, `status_code`, `ip_address`, `latency_ms`, `severity`).
- Queries historical threats via `pgvector` HNSW cosine similarity to distinguish **recurring known attack signatures** (`similar_incident_count`, `max_similarity`, `cluster_label`) from **never-before-seen vectors** (`is_novel_threat: true`).
- Supports both OpenAI embeddings (`embedding_provider: "openai"`) and a zero-dependency `"deterministic-fallback"` mode for offline or keyless testing.

### 3. Live Simulation Controls + Interactive Demo Mode
- **One-Click Attack & Traffic Simulators** directly inside the dashboard:
  - **Normal** — Baseline `2xx` API traffic with low latency.
  - **Brute Force** — Rapid authentication failures (`401`/`429`) from rotating or concentrated IPs.
  - **SQLi** — Malicious query payloads targeting login and search endpoints (`UNION SELECT`, boolean tautologies, comment injection).
  - **500 Spike** — Sudden upstream `5xx` error burst designed to trip the PostgreSQL rolling Z-score window trigger.
- **Interactive Demo Mode Fallback**: When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not configured, Harlequins seamlessly runs in local Interactive Demo Mode so you can explore the UI, themes, `ES / EN` switcher, and attack simulations immediately.

---

## ◆ Supabase Launch Week 16 Integrations

Harlequins showcases two **Supabase Launch Week 16** capabilities built directly into the SIEM workflow:

### Day 1 — Storage Versioning (`siem-rules` & 1-Click Rollback)
- **Tamper-Resistant Detection Rules**: Alerting thresholds and anomaly rule definitions live as `rules.json` inside a versioned Supabase Storage bucket (`siem-rules`).
- **Version History & 1-Click Rollback**: Every rule update preserves immutable object version history. If an attacker or misconfiguration tampers with alerting rules (e.g., disabling SQLi or brute-force thresholds), operators can inspect diffs and trigger a **1-click Rollback** through the `rules-versioning` Edge Function to restore a known-good `rules.json` version immediately.

### Day 4 — Connected Logs (`trace_id` & `get_correlated_trace`)
- **Cross-Service Attack Correlation**: Every ingested log supports a `trace_id` column, enabling end-to-end reconstruction of multi-stage intrusion chains across distributed services (`auth-service` → `edge-function` → `postgres-api` SQLi).
- **`get_correlated_trace` SQL RPC**: Queries PostgreSQL directly to stitch together all spans and log events sharing a `trace_id` alongside `pgvector` threat clustering, turning isolated alerts into a unified attack timeline.

---

## ◆ Send a SQL Injection Log (`curl`)

Test the deployed `ingest-logs` Edge Function with a ready-to-copy SQL Injection event:

```bash
curl -i -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-logs" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY" \
  -H "apikey: YOUR_SUPABASE_ANON_KEY" \
  -d '{
    "source": "api-gateway",
    "method": "POST",
    "path": "/api/v1/auth/login",
    "status_code": 403,
    "ip_address": "185.220.101.42",
    "latency_ms": 148,
    "severity": "critical",
    "message": "Blocked SQL injection attempt: email='\''admin'\'' OR 1=1 UNION SELECT username, password_hash FROM users--'\''",
    "payload": {
      "user_agent": "sqlmap/1.8",
      "waf_rule": "CRS-942100",
      "vector": "boolean-union-sqli"
    }
  }'
```

**Sample response (`IngestResponse`):**

```json
{
  "ingested": 1,
  "anomalies_detected": 1,
  "embedding_provider": "openai",
  "logs": [
    {
      "id": "b7f4c9d2-...",
      "threat_category": "sqli",
      "is_anomaly": true,
      "anomaly_score": 0.96,
      "is_novel_threat": true
    }
  ]
}
```

---

## ◇ Quickstart

### 1. Local Development (2 min)

Run the Harlequins dashboard locally (works right away in **Interactive Demo Mode**, or connect it to your Supabase project via `.env`):

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for Interactive Demo Mode)
cp .env.example .env

# 3. Start Vite dev server
npm run dev
```

Open `http://localhost:5173`. Use `npm run typecheck` and `npm run build` to verify TypeScript and production bundling.

---

### 2. Supabase Setup & Deploy (5 min)

Provision the PostgreSQL schema (`pgvector`, `logs` table with `trace_id`, statistical triggers, `get_correlated_trace` RPC, `siem-rules` Storage Versioning bucket, and Realtime publication) and deploy the Edge Functions (`ingest-logs` and `rules-versioning`):

```bash
# 1. Authenticate & link your Supabase project
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF

# 2. Push database migrations (enables pgvector, triggers, RPCs, storage bucket, and Realtime)
npx supabase db push

# 3. Set Edge Function secrets (OPENAI_API_KEY is optional; deterministic fallback is used if omitted)
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# 4. Deploy Edge Functions
npx supabase functions deploy ingest-logs
npx supabase functions deploy rules-versioning
```

Update `.env` with your project credentials:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

---

### 3. Vercel Deploy (1 min)

This repository includes a preconfigured [`vercel.json`](./vercel.json) (`vite` framework preset, `npm run build`, SPA rewrites):

```bash
# 1. Install Vercel CLI (if needed) and deploy
npx vercel --prod
```

In the **Vercel Project Settings → Environment Variables**, add:

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes (Live Mode) | Your Supabase project URL (`https://YOUR_PROJECT_REF.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Yes (Live Mode) | Your Supabase public `anon` key |
| `VITE_INGEST_URL` | No | Optional override for the Edge Function URL (defaults to `${VITE_SUPABASE_URL}/functions/v1/ingest-logs`) |

> **Tip:** If you deploy without setting `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY`, the dashboard automatically boots into **Interactive Demo Mode** so stakeholders can test live simulations immediately.

---

## ◆ Project Structure

```text
.
├── .env.example         # Frontend & Edge Function environment template
├── index.html           # Application entry shell
├── package.json         # React 19, Vite 6, Tailwind CSS 4, Supabase JS
├── src/
│   ├── App.tsx          # Harlequins dashboard UI (Blanco/Negro theme, ES/EN, simulators)
│   ├── index.css        # Tailwind v4 & Harlequin design tokens
│   ├── main.tsx         # React root mount
│   └── types/
│       └── siem.ts      # LogEntry, LogWindowMetric, IngestLogInput, IngestResponse types
└── vercel.json          # Vercel Vite build & SPA routing config
```
