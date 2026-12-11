<div align="center">

# ◆ HARLEQUINS — pgSIEM ◇

**Real-Time Log Anomaly Detector powered by PostgreSQL, `pgvector`, Supabase Realtime, Edge Functions & OpenAI**

**[Live Demo → noosphere-group.github.io/harlequins](https://noosphere-group.github.io/harlequins/)**

`PostgreSQL 15+` · `pgvector (HNSW)` · `Supabase Edge Functions` · `Supabase Realtime` · `Storage Versioning` · `OpenAI` · `React 19` · `Vite 6` · `Tailwind CSS 4`

</div>

---

## ◇ Overview

**Harlequins (`pgSIEM`)** turns PostgreSQL itself into a lightweight, real-time Security Information and Event Management (SIEM) engine—combining **pure SQL statistical window functions** (`AVG`, `STDDEV_POP`), **`pgvector` semantic threat memory**, **Supabase Launch Week 16** features (*Connected Logs* & *Storage Versioning*), and a **pixel-art OpenAI companion** (**Mini Harlequin**) protected against prompt injection.

Designed to be understood in 3 seconds by anyone—not just SOC analysts—while keeping deep forensic telemetry one click away for engineers:

- **Minimalist Editorial Design** — Subtle **Harlequin colored diamond** geometry paired with a warm-paper Light theme (*Claro*) and deep-ink Dark theme (*Oscuro*), plus a compact preferences popover (**Sistema / Claro / Oscuro** & **Auto / EN / ES**).
- **Simple & Technical Modes** — Human-readable security status, plain-language alert cards with collapsible technical details, and a **Simple / Technical** toggle on the live activity stream.
- **Visual Attack Journey (`Connected Logs`)** — Click any correlated `trace_id` to inspect the full step-by-step chronological timeline across services via PostgreSQL RPC `get_correlated_trace`.
- **Pixel-Art Mini Harlequin AI** — Built-in 16×16 SVG pixel-art companion powered by OpenAI `gpt-4o-mini` that explains how the system works and summarizes live metrics behind a 3-layer prompt-injection firewall.

---

## ◆ Architecture

```mermaid
flowchart LR
    Client["Client Apps / Simulators / cURL"] -->|HTTPS POST JSON| Ingest["Edge Function (ingest-logs + OpenAI text-embedding-3-small)"]
    Ingest -->|Insert Log + 1536d Vector| PG[("PostgreSQL (logs table)")]
    PG -->|BEFORE INSERT Trigger| Stats["SQL Window Functions (AVG / STDDEV_POP Z-Score)"]
    PG -->|HNSW Cosine Index| Vec["pgvector Threat Memory (Similarity & Novelty)"]
    Stats -->|Anomaly Verdict + Score| PG
    Vec -->|Cluster + Novelty Flag| PG
    PG -->|WAL Change Stream| RT["Supabase Realtime (postgres_changes)"]
    PG -->|trace_id + get_correlated_trace RPC| Trace["Connected Logs Attack Journey"]
    Storage["Supabase Storage (siem-rules / rules.json)"] <-->|Version History + 1-Click Rollback| RulesFn["Edge Function (rules-versioning)"]
    Agent["Edge Function (harlequin-agent + gpt-4o-mini + Prompt-Injection Guard)"] <-->|Safe Telemetry Q&A| UI["Harlequins Dashboard (GitHub Pages / Vercel)"]
    RT -->|WebSocket Push| UI
    Trace -->|Step-by-Step Timeline| UI
    RulesFn -->|Rule Audit & Restore| UI
```

### How a Log Moves Through the Pipeline

1. **Ingest (`ingest-logs`)**: Clients, dashboard simulators, or `curl` send HTTP logs (`IngestLogInput`) to the Supabase Edge Function. It generates a 1536-dim embedding via OpenAI `text-embedding-3-small` (falling back to a deterministic 1536-dim feature-hashing vector if `OPENAI_API_KEY` is absent) and writes to `public.logs` with an optional `trace_id`.
2. **Statistical Scoring (Pure SQL)**: PostgreSQL evaluates rolling 10-second error-rate baselines (`public.log_metrics_window`) using `AVG()` and `STDDEV_POP()` window functions, plus SQLi regex and brute-force IP window detection inside `BEFORE INSERT` triggers.
3. **Semantic Threat Memory (`pgvector`)**: An HNSW cosine index compares suspicious embeddings against historical threats (`match_similar_logs`) to populate `similar_incident_count`, `max_similarity`, `is_novel_threat`, and `cluster_label`.
4. **Connected Logs & Rule Integrity (Launch Week 16)**: Multi-stage attacks sharing a `trace_id` are reconstructed across services via `get_correlated_trace`, while `siem-rules/rules.json` is protected by Storage Versioning and 1-click rollback via `rules-versioning`.
5. **Live Streaming (`Supabase Realtime`)**: Committed rows broadcast immediately over `postgres_changes` to the Harlequins dashboard.

---

## ◇ Key Features

### 1. Pure SQL Statistical Anomaly Detection
- Computes rolling error rates, moving averages (`rolling_avg_error_rate`), standard deviations (`rolling_stddev_error_rate`), and `z_score` directly inside PostgreSQL (`public.log_metrics_window`).
- Flags `sqli`, `brute_force`, `error_spike`, `novel_anomaly`, and `suspicious` events without an external stream processor.

### 2. `pgvector` Threat Memory & Novelty Detection
- Stores 1536-dim embeddings alongside HTTP metadata (`method`, `path`, `status_code`, `ip_address`, `latency_ms`, `severity`).
- Distinguishes **known recurring signatures** from **novel never-before-seen threats** (`is_novel_threat: true`) using HNSW cosine distance (`<=>`).

### 3. Mini Harlequin — Pixel-Art AI Companion (`harlequin-agent`)
- Custom 16×16 SVG pixel-art sentinel powered by OpenAI **`gpt-4o-mini`** via `supabase/functions/harlequin-agent`.
- Explains who it is, how Harlequins works, and summarizes live metrics using **read-only numeric telemetry only** (never passing untrusted raw log payloads into the LLM prompt).
- **3-Layer Prompt-Injection Defense**:
  1. **Pre-flight ES/EN Heuristic Firewall**: blocks instruction overrides, system-prompt extraction, secret/env probes, role hijacks (`DAN`/jailbreaks), and delimiter spoofing before calling OpenAI.
  2. **Hardened System Prompt**: wraps user input in `<user_question>` tags with strict scope boundaries and input length caps (`<= 400` chars).
  3. **Output Leakage Guard**: verifies responses never leak keys, tokens, or internal instructions.

### 4. Live Simulation Controls + Interactive Demo Mode
- **4 One-Click Scenarios** under *"Prueba el escudo en vivo / Test the shield live"*:
  - **Normal visits** — Baseline `2xx` API traffic.
  - **Password guessing (Brute Force)** — Multi-service burst of `401`/`403` failures sharing a `trace_id`.
  - **Data theft (SQL Injection)** — Malicious SQL payloads (`UNION SELECT`, `' OR 1=1 --`, `DROP TABLE`, `pg_sleep`).
  - **Overloaded server (500 Spike)** — Sudden `5xx` error burst tripping the PostgreSQL Z-score window.
- **Interactive Demo Mode Fallback**: When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not set, Harlequins runs locally with an in-browser simulation engine.

---

## ◆ Supabase Launch Week 16 Integrations

### Day 1 — Storage Versioning (`siem-rules` & 1-Click Rollback)
- Detection rules live in `siem-rules/rules.json` inside Supabase Storage with version tracking in `public.siem_rule_versions`.
- Operators can simulate malicious rule tampering (disabling SQLi/Brute Force/Z-Score protections) and restore a healthy backup in **1 click** through `rules-versioning`.

### Day 4 — Connected Logs (`trace_id` & Visual Attack Journey)
- Every log carries a `trace_id` linking multi-stage attacks across services (`edge-gateway` → `auth-service` → `admin-api` → `postgres-api`).
- Clicking **"Ver el recorrido completo de este ataque"** calls `public.get_correlated_trace(p_trace_id)` and renders a chronological step-by-step timeline (`AttackJourneyPanel`) with service flow, elapsed milliseconds, and click-to-inspect payloads.

---

## ◆ Send a Test Event (`curl`)

```bash
curl -i -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-logs" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "api-gateway",
    "method": "POST",
    "path": "/api/v1/auth/login",
    "status_code": 403,
    "ip_address": "185.220.101.42",
    "latency_ms": 148,
    "severity": "critical",
    "trace_id": "trc_demo_sqli_01",
    "message": "Blocked SQL injection attempt: email='\''admin'\'' OR 1=1 UNION SELECT username, password_hash FROM users--'\''",
    "payload": {
      "user_agent": "sqlmap/1.8",
      "vector": "boolean-union-sqli"
    }
  }'
```

You can also run the full test harness in [`scripts/test-ingest.sh`](./scripts/test-ingest.sh):

```bash
INGEST_URL="https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-logs" ./scripts/test-ingest.sh all
```

---

## ◇ Quickstart

### 1. Local Development (2 min)

```bash
npm install
cp .env.example .env   # optional: leave unset for Interactive Demo Mode
npm run dev
```

Open `http://localhost:5173`. Run `npm run typecheck && npm run build` to verify TypeScript and production bundling.

### 2. Supabase Setup & Deploy (5 min)

```bash
# 1. Link your Supabase project
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF

# 2. Push all 4 SQL migrations (pgvector, triggers, RPCs, storage bucket, Realtime)
npx supabase db push

# 3. Configure secrets (OPENAI_API_KEY powers embeddings + Mini Harlequin)
npx supabase secrets set OPENAI_API_KEY=sk-...

# 4. Deploy all 3 Edge Functions
npx supabase functions deploy ingest-logs --no-verify-jwt
npx supabase functions deploy rules-versioning --no-verify-jwt
npx supabase functions deploy harlequin-agent --no-verify-jwt
```

### 3. Deploy Frontend (GitHub Pages or Vercel)

- **GitHub Pages**: configured with `base: './'` in `vite.config.ts` and published from `dist/` to `gh-pages`.
- **Vercel**: preconfigured via [`vercel.json`](./vercel.json). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Environment Variables and deploy with `npx vercel --prod`.

---

## ◆ Project Structure

```text
.
├── .env.example
├── index.html
├── package.json
├── vercel.json
├── vite.config.ts
├── scripts/
│   └── test-ingest.sh                                    # Ready-to-run curl test harness
├── supabase/
│   ├── config.toml
│   ├── seed.sql                                          # Realistic baseline + historical threats
│   ├── migrations/
│   │   ├── 202612100001_init_harlequins_logs.sql         # logs table, vector(1536), HNSW, RLS, Realtime
│   │   ├── 202612100002_statistical_detection.sql        # log_metrics_window (AVG/STDDEV), triggers
│   │   ├── 202612100003_pgvector_threat_memory.sql       # match_similar_logs RPC & novelty detection
│   │   └── 202612100004_lw16_connected_logs_and_storage.sql # trace_id, get_correlated_trace, siem-rules
│   └── functions/
│       ├── ingest-logs/                                  # Log ingestion + OpenAI embeddings + fallback
│       ├── rules-versioning/                             # LW16 Storage Versioning & 1-click rollback
│       └── harlequin-agent/                              # Mini Harlequin gpt-4o-mini + prompt-injection guard
└── src/
    ├── App.tsx                                           # Realtime wiring, metrics, trace RPC, theme/i18n
    ├── index.css                                         # Warm-paper / deep-ink tokens & Harlequin patterns
    ├── lib/
    │   ├── i18n.ts                                       # ES / EN translations (Auto / EN / ES)
    │   ├── simulator.ts                                  # Attack generators & Demo Mode engine
    │   ├── supabase.ts                                   # Supabase client & Edge Function URLs
    │   └── ui.ts                                         # Plain-language formatters & visual tokens
    ├── types/
    │   └── siem.ts                                       # Shared TypeScript contracts
    └── components/
        ├── HeaderBar.tsx                                 # Minimalist navbar & API/cURL drawer
        ├── PreferencesPopover.tsx                        # Sistema/Claro/Oscuro & Auto/EN/ES popover
        ├── StatusHeroBanner.tsx                          # Editorial status hero & borderless counters
        ├── TryShieldPanel.tsx                            # 4-card live shield test strip
        ├── MetricsOverview.tsx                           # Live risk level chart (Low/Medium/High)
        ├── AlertsPanel.tsx                               # Plain-language alerts + technical accordion
        ├── LogStreamTable.tsx                            # Simple / Technical activity feed + inspector
        ├── AttackJourneyPanel.tsx                        # Connected Logs chronological attack timeline
        ├── RulesVersioningPanel.tsx                      # Storage Versioning backups & 1-click restore
        └── MiniHarlequinAgent.tsx                        # 16x16 pixel-art OpenAI companion
```
