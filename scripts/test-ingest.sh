#!/usr/bin/env bash
set -euo pipefail

# Harlequins (pgSIEM) — cURL test harness for Supabase Edge Function `ingest-logs`
# Subcommands: normal | bruteforce | sqli | spike | all

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Safely load non-secret client config keys from .env if present and unset in environment
load_env_defaults() {
  local env_file="${REPO_ROOT}/.env"
  [[ -f "${env_file}" ]] || return 0

  while IFS= read -r line || [[ -n "${line}" ]]; do
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "${line}" || "${line}" == \#* ]] && continue
    [[ "${line}" == *=* ]] || continue

    local key="${line%%=*}"
    local val="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"
    val="${val#"${val%%[![:space:]]*}"}"
    val="${val%"${val##*[![:space:]]}"}"

    # Strip matching surrounding quotes
    if [[ "${val}" == \"*\" && "${val}" == *\" ]]; then
      val="${val:1:${#val}-2}"
    elif [[ "${val}" == \'*\' && "${val}" == *\' ]]; then
      val="${val:1:${#val}-2}"
    fi

    case "${key}" in
      SUPABASE_URL|VITE_SUPABASE_URL|SUPABASE_ANON_KEY|VITE_SUPABASE_ANON_KEY|INGEST_URL|VITE_INGEST_URL)
        if [[ -z "${!key:-}" ]]; then
          export "${key}=${val}"
        fi
        ;;
    esac
  done < "${env_file}"
}

load_env_defaults

resolve_ingest_url() {
  local explicit="${INGEST_URL:-${VITE_INGEST_URL:-}}"
  local base_url="${SUPABASE_URL:-${VITE_SUPABASE_URL:-}}"

  if [[ -n "${explicit}" && "${explicit}" != *"YOUR_PROJECT_REF"* ]]; then
    echo "${explicit%/}"
    return
  fi

  if [[ -n "${base_url}" && "${base_url}" != *"YOUR_PROJECT_REF"* ]]; then
    echo "${base_url%/}/functions/v1/ingest-logs"
    return
  fi

  echo "http://127.0.0.1:54321/functions/v1/ingest-logs"
}

TARGET_URL="$(resolve_ingest_url)"
ANON_KEY="${SUPABASE_ANON_KEY:-${VITE_SUPABASE_ANON_KEY:-}}"
if [[ "${ANON_KEY}" == *"YOUR_SUPABASE_ANON_KEY"* ]]; then
  ANON_KEY=""
fi

usage() {
  cat <<EOF
Usage: $(basename "$0") <subcommand>

Subcommands:
  normal      Send baseline normal HTTP/application logs
  bruteforce  Send repeated 401 authentication failure logs (brute-force burst)
  sqli        Send SQL injection probe payloads (403/500 critical logs)
  spike       Send a burst of HTTP 500/502/503 errors to trigger Z-score spike detection
  all         Run healthcheck + normal + bruteforce + sqli + spike

Environment variables:
  INGEST_URL or VITE_INGEST_URL         Override full Edge Function endpoint URL
  SUPABASE_URL or VITE_SUPABASE_URL     Base Supabase URL (defaults to http://127.0.0.1:54321)
  SUPABASE_ANON_KEY / VITE_SUPABASE_ANON_KEY  Supabase anon JWT for hosted Edge Function auth

Current target: ${TARGET_URL}
EOF
}

format_json() {
  if command -v jq >/dev/null 2>&1; then
    jq .
  elif command -v python3 >/dev/null 2>&1; then
    python3 -m json.tool
  else
    cat
  fi
}

build_auth_headers() {
  AUTH_ARGS=()
  if [[ -n "${ANON_KEY}" ]]; then
    AUTH_ARGS+=(-H "Authorization: Bearer ${ANON_KEY}" -H "apikey: ${ANON_KEY}")
  elif [[ "${TARGET_URL}" == https://* ]]; then
    echo "[warn] Targeting HTTPS endpoint without SUPABASE_ANON_KEY/VITE_SUPABASE_ANON_KEY; gateway may return 401." >&2
  fi
}

run_healthcheck() {
  echo "=== [health] GET ${TARGET_URL} ==="
  build_auth_headers

  local raw status body
  raw="$(curl -sS -w "\n%{http_code}" "${AUTH_ARGS[@]}" "${TARGET_URL}")"
  status="${raw##*$'\n'}"
  body="${raw%$'\n'*}"

  echo "HTTP ${status}"
  printf '%s\n' "${body}" | format_json

  if (( status < 200 || status >= 300 )); then
    echo "[error] Healthcheck failed with HTTP ${status}" >&2
    return 1
  fi
}

post_batch() {
  local label="$1"
  local payload="$2"

  echo "=== [${label}] POST ${TARGET_URL} ==="
  build_auth_headers

  local raw status body
  raw="$(curl -sS -w "\n%{http_code}" \
    -X POST "${TARGET_URL}" \
    -H "Content-Type: application/json" \
    "${AUTH_ARGS[@]}" \
    -d "${payload}")"

  status="${raw##*$'\n'}"
  body="${raw%$'\n'*}"

  echo "HTTP ${status}"
  printf '%s\n' "${body}" | format_json

  if (( status < 200 || status >= 300 )); then
    echo "[error] Scenario '${label}' failed with HTTP ${status}" >&2
    return 1
  fi
}

send_normal() {
  local payload
  payload=$(cat <<'JSON'
{
  "logs": [
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/users/me",
      "status_code": 200,
      "ip_address": "10.24.12.8",
      "latency_ms": 18,
      "severity": "info",
      "message": "Authenticated user profile fetched",
      "payload": { "user_id": "usr_9281", "cache": "HIT" }
    },
    {
      "source": "catalog-service",
      "method": "GET",
      "path": "/api/v1/products?limit=20&offset=0",
      "status_code": 200,
      "ip_address": "10.24.18.42",
      "latency_ms": 24,
      "severity": "info",
      "message": "Product catalog query executed cleanly",
      "payload": { "rows": 20, "query_ms": 8 }
    },
    {
      "source": "checkout-api",
      "method": "POST",
      "path": "/api/v1/orders",
      "status_code": 201,
      "ip_address": "172.16.4.19",
      "latency_ms": 42,
      "severity": "info",
      "message": "Order persisted and queued for fulfillment",
      "payload": { "order_id": "ord_44109", "currency": "USD", "items": 2 }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/sessions/refresh",
      "status_code": 200,
      "ip_address": "192.0.2.14",
      "latency_ms": 15,
      "severity": "info",
      "message": "JWT refresh token rotated successfully",
      "payload": { "token_ttl_s": 3600, "mfa_verified": true }
    },
    {
      "source": "billing-worker",
      "method": "GET",
      "path": "/api/v1/invoices/inv_8812/pdf",
      "status_code": 200,
      "ip_address": "198.51.100.77",
      "latency_ms": 33,
      "severity": "info",
      "message": "Invoice PDF streamed to client",
      "payload": { "bytes": 48210, "storage": "s3" }
    },
    {
      "source": "edge-health",
      "method": "GET",
      "path": "/healthz",
      "status_code": 200,
      "ip_address": "10.24.12.8",
      "latency_ms": 4,
      "severity": "info",
      "message": "Upstream health probe passed",
      "payload": { "region": "iad", "ok": true }
    },
    {
      "source": "catalog-service",
      "method": "GET",
      "path": "/api/v1/categories",
      "status_code": 200,
      "ip_address": "172.16.4.19",
      "latency_ms": 12,
      "severity": "info",
      "message": "Category tree returned from read replica",
      "payload": { "count": 14, "cache": "HIT" }
    },
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/notifications/unread",
      "status_code": 200,
      "ip_address": "192.0.2.14",
      "latency_ms": 19,
      "severity": "info",
      "message": "Unread notification count fetched",
      "payload": { "unread": 3 }
    }
  ]
}
JSON
)
  post_batch "normal" "${payload}"
}

send_bruteforce() {
  local payload
  payload=$(cat <<'JSON'
{
  "logs": [
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 28,
      "severity": "warn",
      "message": "Failed login attempt for user admin: invalid password (attempt 1/7)",
      "payload": { "username": "admin", "attempt": 1, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 25,
      "severity": "warn",
      "message": "Failed login attempt for user admin: invalid password (attempt 2/7)",
      "payload": { "username": "admin", "attempt": 2, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 27,
      "severity": "warn",
      "message": "Failed login attempt for user root: invalid password (attempt 3/7)",
      "payload": { "username": "root", "attempt": 3, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 31,
      "severity": "error",
      "message": "Failed login attempt for user admin: credential stuffing burst detected (attempt 4/7)",
      "payload": { "username": "admin", "attempt": 4, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 24,
      "severity": "error",
      "message": "Failed login attempt for user postgres: invalid password (attempt 5/7)",
      "payload": { "username": "postgres", "attempt": 5, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 401,
      "ip_address": "185.220.101.47",
      "latency_ms": 29,
      "severity": "error",
      "message": "Invalid credentials for admin (attempt 6/7)",
      "payload": { "username": "admin", "attempt": 6, "user_agent": "python-requests/2.31.0" }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/auth/login",
      "status_code": 429,
      "ip_address": "185.220.101.47",
      "latency_ms": 11,
      "severity": "critical",
      "message": "Brute force lockout triggered on /api/v1/auth/login after repeated 401 failures",
      "payload": { "username": "admin", "attempt": 7, "lockout_seconds": 900 }
    }
  ]
}
JSON
)
  post_batch "bruteforce" "${payload}"
}

send_sqli() {
  local payload
  payload=$(cat <<'JSON'
{
  "logs": [
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/users?id=1%27%20OR%201%3D1%20--",
      "status_code": 403,
      "ip_address": "45.155.205.91",
      "latency_ms": 38,
      "severity": "critical",
      "message": "SQLi payload detected in query parameter: ' OR 1=1 --",
      "payload": { "query": "admin' OR 1=1 --", "vector": "tautology_auth_bypass" }
    },
    {
      "source": "catalog-service",
      "method": "GET",
      "path": "/api/v1/products?search=%27%20UNION%20SELECT%20id%2Cemail%2Cencrypted_password%20FROM%20auth.users--",
      "status_code": 403,
      "ip_address": "45.155.205.91",
      "latency_ms": 44,
      "severity": "critical",
      "message": "WAF blocked SQL injection UNION SELECT enumeration against auth.users",
      "payload": { "search": "' UNION SELECT id, email, encrypted_password FROM auth.users--", "vector": "union_select" }
    },
    {
      "source": "checkout-api",
      "method": "POST",
      "path": "/api/v1/orders/lookup",
      "status_code": 400,
      "ip_address": "91.240.118.172",
      "latency_ms": 52,
      "severity": "critical",
      "message": "Stacked query SQL injection attempt blocked: '; DROP TABLE logs; --",
      "payload": { "order_ref": "1001'; DROP TABLE logs; --", "vector": "stacked_query" }
    },
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/accounts?filter=1%20AND%20pg_sleep(5)--",
      "status_code": 500,
      "ip_address": "45.155.205.91",
      "latency_ms": 5021,
      "severity": "critical",
      "message": "Time-based blind SQLi probe detected using pg_sleep(5)",
      "payload": { "filter": "1 AND pg_sleep(5)--", "vector": "time_based_blind" }
    }
  ]
}
JSON
)
  post_batch "sqli" "${payload}"
}

send_spike() {
  local payload
  payload=$(cat <<'JSON'
{
  "logs": [
    {
      "source": "billing-worker",
      "method": "POST",
      "path": "/api/v1/payments/charge",
      "status_code": 500,
      "ip_address": "10.24.18.42",
      "latency_ms": 2840,
      "severity": "critical",
      "message": "PostgreSQL connection pool exhausted on primary shard",
      "payload": { "sqlstate": "53300", "waiting_clients": 128 }
    },
    {
      "source": "billing-worker",
      "method": "POST",
      "path": "/api/v1/payments/charge",
      "status_code": 500,
      "ip_address": "10.24.18.43",
      "latency_ms": 3010,
      "severity": "error",
      "message": "Internal server error: database pool timeout acquiring connection",
      "payload": { "sqlstate": "53300", "waiting_clients": 134 }
    },
    {
      "source": "checkout-api",
      "method": "POST",
      "path": "/api/v1/orders",
      "status_code": 503,
      "ip_address": "10.24.12.8",
      "latency_ms": 5004,
      "severity": "critical",
      "message": "Service unavailable: downstream payment gateway circuit breaker open",
      "payload": { "upstream": "payments-svc", "failures": 42 }
    },
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/users/me",
      "status_code": 502,
      "ip_address": "10.24.12.8",
      "latency_ms": 4120,
      "severity": "error",
      "message": "Bad gateway: upstream auth-service closed connection unexpectedly",
      "payload": { "upstream": "auth-service", "errno": "ECONNRESET" }
    },
    {
      "source": "checkout-api",
      "method": "POST",
      "path": "/api/v1/orders",
      "status_code": 500,
      "ip_address": "172.16.4.19",
      "latency_ms": 2915,
      "severity": "error",
      "message": "Unhandled exception committing order transaction to Postgres",
      "payload": { "sqlstate": "40001", "retries_exhausted": true }
    },
    {
      "source": "catalog-service",
      "method": "GET",
      "path": "/api/v1/products",
      "status_code": 500,
      "ip_address": "198.51.100.77",
      "latency_ms": 3400,
      "severity": "error",
      "message": "Internal server error querying product inventory replica",
      "payload": { "sqlstate": "57014", "reason": "statement timeout" }
    },
    {
      "source": "billing-worker",
      "method": "POST",
      "path": "/api/v1/invoices/generate",
      "status_code": 500,
      "ip_address": "10.24.18.42",
      "latency_ms": 4890,
      "severity": "critical",
      "message": "PostgreSQL connection pool exhausted during invoice batch run",
      "payload": { "sqlstate": "53300", "waiting_clients": 149 }
    },
    {
      "source": "auth-service",
      "method": "POST",
      "path": "/api/v1/sessions/refresh",
      "status_code": 503,
      "ip_address": "192.0.2.14",
      "latency_ms": 5012,
      "severity": "error",
      "message": "Session store Redis primary unreachable; returning 503",
      "payload": { "cluster": "redis-auth-01", "timeout_ms": 5000 }
    },
    {
      "source": "api-gateway",
      "method": "POST",
      "path": "/api/v1/webhooks/stripe",
      "status_code": 500,
      "ip_address": "10.24.12.8",
      "latency_ms": 2650,
      "severity": "error",
      "message": "Webhook processor crashed with out-of-memory error",
      "payload": { "worker_id": "wk_19", "heap_mb": 512 }
    },
    {
      "source": "checkout-api",
      "method": "POST",
      "path": "/api/v1/payments/capture",
      "status_code": 502,
      "ip_address": "172.16.4.19",
      "latency_ms": 3880,
      "severity": "error",
      "message": "Bad gateway from PSP settlement endpoint",
      "payload": { "psp": "stripe", "http_status": 502 }
    },
    {
      "source": "billing-worker",
      "method": "POST",
      "path": "/api/v1/payments/charge",
      "status_code": 500,
      "ip_address": "10.24.18.42",
      "latency_ms": 3102,
      "severity": "critical",
      "message": "PostgreSQL connection pool exhausted; shedding load",
      "payload": { "sqlstate": "53300", "waiting_clients": 162 }
    },
    {
      "source": "api-gateway",
      "method": "GET",
      "path": "/api/v1/orders/ord_44109",
      "status_code": 500,
      "ip_address": "10.24.12.8",
      "latency_ms": 2990,
      "severity": "error",
      "message": "Upstream service timeout after 3000ms deadline exceeded",
      "payload": { "deadline_ms": 3000 }
    }
  ]
}
JSON
)
  post_batch "spike" "${payload}"
}

main() {
  local cmd="${1:-}"
  case "${cmd}" in
    normal)
      send_normal
      ;;
    bruteforce)
      send_bruteforce
      ;;
    sqli)
      send_sqli
      ;;
    spike)
      send_spike
      ;;
    all)
      run_healthcheck
      echo
      send_normal
      echo
      send_bruteforce
      echo
      send_sqli
      echo
      send_spike
      ;;
    -h|--help|"")
      usage
      [[ -n "${cmd}" ]] || exit 1
      ;;
    *)
      echo "[error] Unknown subcommand: ${cmd}" >&2
      usage >&2
      exit 1
      ;;
  esac
}

main "$@"
