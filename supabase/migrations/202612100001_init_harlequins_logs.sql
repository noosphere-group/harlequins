-- Harlequins (pgSIEM) Step 1: Core schema, extensions, pgvector HNSW index, RLS, and Realtime

create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  source text not null default 'api-gateway',
  method text not null default 'GET',
  path text not null default '/',
  status_code integer not null default 200,
  ip_address text not null default '0.0.0.0',
  latency_ms integer not null default 0,
  severity text not null default 'info' check (severity in ('info','warn','error','critical')),
  message text not null,
  payload jsonb,
  embedding vector(1536),
  is_anomaly boolean not null default false,
  anomaly_score double precision not null default 0,
  z_score double precision,
  anomaly_reason text,
  threat_category text not null default 'normal' check (threat_category in ('normal','sqli','brute_force','error_spike','novel_anomaly','suspicious')),
  similar_incident_count integer not null default 0,
  max_similarity double precision,
  is_novel_threat boolean not null default false,
  cluster_label text
);

-- B-tree indexes for time-ordered SIEM feeds, IP windowing, and anomaly filtering
create index if not exists logs_created_at_idx
  on public.logs (created_at desc);

create index if not exists logs_ip_created_at_idx
  on public.logs (ip_address, created_at desc);

create index if not exists logs_is_anomaly_idx
  on public.logs (is_anomaly);

-- HNSW cosine distance index for pgvector threat memory
create index if not exists logs_embedding_hnsw_idx
  on public.logs using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- Row Level Security: public read for dashboard, full access for Edge Functions (service_role)
alter table public.logs enable row level security;

drop policy if exists "logs_select_public" on public.logs;
create policy "logs_select_public"
  on public.logs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "logs_all_service_role" on public.logs;
create policy "logs_all_service_role"
  on public.logs
  for all
  to service_role
  using (true)
  with check (true);

grant usage on schema public to anon, authenticated, service_role;
grant select on table public.logs to anon, authenticated;
grant all on table public.logs to service_role;

-- Safely add public.logs to supabase_realtime publication if present
do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'logs'
    ) then
      alter publication supabase_realtime add table public.logs;
    end if;
  end if;
end
$$;
