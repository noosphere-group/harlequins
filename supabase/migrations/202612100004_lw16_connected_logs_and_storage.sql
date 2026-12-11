-- Harlequins (pgSIEM) Step 5: Supabase Launch Week 16 — Connected Logs (trace_id) & Storage Versioning (siem-rules)

-- 1. Day 4 — Connected Logs: distributed trace correlation column, partial B-tree index, and RPC
alter table public.logs
  add column if not exists trace_id text;

create index if not exists logs_trace_id_idx
  on public.logs (trace_id, created_at asc)
  where trace_id is not null;

create or replace function public.get_correlated_trace(p_trace_id text)
returns table (
  id uuid,
  created_at timestamptz,
  source text,
  method text,
  path text,
  status_code integer,
  ip_address text,
  latency_ms integer,
  severity text,
  message text,
  payload jsonb,
  is_anomaly boolean,
  anomaly_score double precision,
  z_score double precision,
  anomaly_reason text,
  threat_category text,
  similar_incident_count integer,
  max_similarity double precision,
  is_novel_threat boolean,
  cluster_label text,
  trace_id text
)
language sql
stable
set search_path = public, extensions
as $$
  select
    l.id,
    l.created_at,
    l.source,
    l.method,
    l.path,
    l.status_code,
    l.ip_address,
    l.latency_ms,
    l.severity,
    l.message,
    l.payload,
    l.is_anomaly,
    l.anomaly_score,
    l.z_score,
    l.anomaly_reason,
    l.threat_category,
    l.similar_incident_count,
    l.max_similarity,
    l.is_novel_threat,
    l.cluster_label,
    l.trace_id
  from public.logs l
  where p_trace_id is not null
    and l.trace_id = p_trace_id
  order by l.created_at asc;
$$;

grant execute on function public.get_correlated_trace(text) to anon, authenticated, service_role;

-- 2. Day 1 — Storage Versioning: siem-rules bucket and versioned rule ledger
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('siem-rules', 'siem-rules', false)
    on conflict (id) do nothing;
  end if;
end
$$;

create table if not exists public.siem_rule_versions (
  id uuid primary key default gen_random_uuid(),
  version_label text not null,
  storage_object_path text not null default 'rules.json',
  storage_version_id text,
  rules jsonb not null,
  is_active boolean not null default false,
  is_tampered boolean not null default false,
  author text not null default 'system',
  created_at timestamptz not null default now()
);

create index if not exists siem_rule_versions_created_at_idx
  on public.siem_rule_versions (created_at desc);

alter table public.siem_rule_versions enable row level security;

drop policy if exists "siem_rule_versions_select_public" on public.siem_rule_versions;
create policy "siem_rule_versions_select_public"
  on public.siem_rule_versions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "siem_rule_versions_all_service_role" on public.siem_rule_versions;
create policy "siem_rule_versions_all_service_role"
  on public.siem_rule_versions
  for all
  to service_role
  using (true)
  with check (true);

grant select on table public.siem_rule_versions to anon, authenticated;
grant all on table public.siem_rule_versions to service_role;

-- Seed initial healthy v1.0.0 rules.json baseline idempotently
insert into public.siem_rule_versions (
  id,
  version_label,
  storage_object_path,
  storage_version_id,
  rules,
  is_active,
  is_tampered,
  author
)
select
  'c0000000-0000-4000-8000-000000000001'::uuid,
  'v1.0.0',
  'rules.json',
  null,
  '{
    "sqli_detection": true,
    "brute_force_threshold": 5,
    "zscore_threshold": 2.0,
    "pgvector_novelty_threshold": 0.80
  }'::jsonb,
  true,
  false,
  'system'
where not exists (
  select 1
  from public.siem_rule_versions
  where version_label = 'v1.0.0'
)
on conflict (id) do nothing;
