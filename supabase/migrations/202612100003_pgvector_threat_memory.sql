-- Harlequins (pgSIEM) Step 3: pgvector threat memory RPC & real-time novelty detection

-- 1. Cosine similarity search RPC using HNSW index (logs_embedding_hnsw_idx)
create or replace function public.match_similar_logs(
  query_embedding vector(1536),
  match_threshold double precision default 0.78,
  match_count integer default 5,
  exclude_id uuid default null
)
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
  is_anomaly boolean,
  anomaly_score double precision,
  threat_category text,
  cluster_label text,
  similarity double precision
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
    l.is_anomaly,
    l.anomaly_score,
    l.threat_category,
    l.cluster_label,
    (1.0::double precision - (l.embedding <=> query_embedding))::double precision as similarity
  from public.logs l
  where query_embedding is not null
    and l.embedding is not null
    and (exclude_id is null or l.id <> exclude_id)
    and (1.0::double precision - (l.embedding <=> query_embedding)) >= coalesce(match_threshold, 0.78::double precision)
  order by l.embedding <=> query_embedding asc
  limit greatest(coalesce(match_count, 5), 1);
$$;

-- 2. Upgrade BEFORE INSERT trigger to add pgvector cosine threat memory & novelty detection
create or replace function public.analyze_log_before_insert()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_now timestamptz;
  v_bucket timestamptz;
  v_combined_text text;
  v_is_sqli boolean := false;
  v_recent_auth_failures integer := 0;
  v_is_brute_force boolean := false;
  v_is_error_event boolean := false;
  v_bucket_total integer := 0;
  v_bucket_errors integer := 0;
  v_rolling_avg double precision := 0.0;
  v_rolling_stddev double precision := 0.0;
  v_z_score double precision := 0.0;
  v_is_error_spike boolean := false;
  v_caller_flagged boolean := false;
  v_match_threshold constant double precision := 0.78;
  v_similar_count integer := 0;
  v_max_similarity double precision := null;
  v_top_cluster_label text := null;
  v_top_threat_category text := null;
  v_top_is_anomaly boolean := false;
begin
  v_now := coalesce(NEW.created_at, now());
  NEW.created_at := v_now;

  v_caller_flagged := coalesce(NEW.is_anomaly, false)
    or coalesce(NEW.threat_category, 'normal') <> 'normal';

  -- Detect SQL injection across path, message, and payload
  v_combined_text := concat_ws(' ', NEW.path, NEW.message, coalesce(NEW.payload::text, ''));
  v_is_sqli := public.detect_sql_injection(v_combined_text);

  -- Detect Brute Force: >= 5 failed 401/403 responses from the same IP in last 30s
  if NEW.status_code in (401, 403) then
    select count(*)::integer
    into v_recent_auth_failures
    from public.logs l
    where l.ip_address = NEW.ip_address
      and l.status_code in (401, 403)
      and l.created_at >= v_now - interval '30 seconds'
      and l.created_at <= v_now;

    if (v_recent_auth_failures + 1) >= 5 then
      v_is_brute_force := true;
    end if;
  end if;

  -- Evaluate statistical 5xx/error spike via rolling 10s bucket Window Functions
  v_is_error_event := (NEW.status_code >= 500 or NEW.severity in ('error', 'critical'));
  v_bucket := date_bin('10 seconds', v_now, timestamptz '1970-01-01 00:00:00+00');

  if v_now >= now() - interval '15 minutes' then
    select
      m.total_logs,
      m.error_logs,
      m.rolling_avg_error_rate,
      m.rolling_stddev_error_rate
    into
      v_bucket_total,
      v_bucket_errors,
      v_rolling_avg,
      v_rolling_stddev
    from public.log_metrics_window m
    where m.bucket = v_bucket;
  end if;

  if found then
    v_z_score := (
      ((v_bucket_errors + case when v_is_error_event then 1 else 0 end)::double precision
        / (v_bucket_total + 1)::double precision)
      - coalesce(v_rolling_avg, 0.0::double precision)
    ) / greatest(coalesce(v_rolling_stddev, 0.0::double precision), 0.05::double precision);
  else
    v_z_score := public.compute_current_error_zscore();
  end if;

  NEW.z_score := v_z_score;

  if v_is_error_event
     and v_z_score >= 2.0::double precision
     and (NEW.status_code >= 500 or (v_bucket_errors + 1) >= 2) then
    v_is_error_spike := true;
  end if;

  if v_is_sqli then
    NEW.is_anomaly := true;
    NEW.threat_category := 'sqli';
    NEW.anomaly_score := greatest(coalesce(NEW.anomaly_score, 0.0), 0.96);
    NEW.anomaly_reason := coalesce(
      NEW.anomaly_reason,
      format('SQL injection pattern detected in %s %s', NEW.method, NEW.path)
    );
    if NEW.severity in ('info', 'warn') then
      NEW.severity := 'critical';
    end if;
  elsif v_is_brute_force then
    NEW.is_anomaly := true;
    NEW.threat_category := 'brute_force';
    NEW.anomaly_score := greatest(
      coalesce(NEW.anomaly_score, 0.0),
      least(1.0, 0.80 + ((v_recent_auth_failures + 1 - 5) * 0.04))
    );
    NEW.anomaly_reason := coalesce(
      NEW.anomaly_reason,
      format(
        'Brute force detected: %s failed auth responses (401/403) from %s within 30s',
        v_recent_auth_failures + 1,
        NEW.ip_address
      )
    );
    if NEW.severity = 'info' then
      NEW.severity := 'error';
    end if;
  elsif v_is_error_spike then
    NEW.is_anomaly := true;
    NEW.threat_category := 'error_spike';
    NEW.anomaly_score := greatest(
      coalesce(NEW.anomaly_score, 0.0),
      least(1.0, 0.65 + ((v_z_score - 2.0) * 0.05))
    );
    NEW.anomaly_reason := coalesce(
      NEW.anomaly_reason,
      format(
        'Statistical error spike detected via SQL window Z-score (z=%s >= 2.0)',
        round(v_z_score::numeric, 2)
      )
    );
    if NEW.severity in ('info', 'warn') and NEW.status_code >= 500 then
      NEW.severity := 'error';
    end if;
  elsif not v_caller_flagged then
    NEW.is_anomaly := false;
    NEW.threat_category := 'normal';
    NEW.anomaly_score := coalesce(NEW.anomaly_score, 0.0);
  end if;

  -- pgvector semantic threat memory & novelty detection
  if NEW.embedding is not null
     and (coalesce(NEW.is_anomaly, false) or NEW.severity in ('warn', 'error', 'critical')) then
    with scored_incidents as (
      select
        l.is_anomaly,
        l.threat_category,
        l.cluster_label,
        least(
          1.0::double precision,
          greatest(-1.0::double precision, (1.0::double precision - (l.embedding <=> NEW.embedding))::double precision)
        ) as similarity
      from public.logs l
      where l.embedding is not null
        and (NEW.id is null or l.id <> NEW.id)
        and (l.is_anomaly = true or l.severity in ('warn', 'error', 'critical'))
    )
    select
      count(*) filter (where similarity >= v_match_threshold)::integer,
      max(similarity)
    into
      v_similar_count,
      v_max_similarity
    from scored_incidents;

    if v_max_similarity is not null then
      select
        l.cluster_label,
        l.threat_category,
        l.is_anomaly
      into
        v_top_cluster_label,
        v_top_threat_category,
        v_top_is_anomaly
      from public.logs l
      where l.embedding is not null
        and (NEW.id is null or l.id <> NEW.id)
        and (l.is_anomaly = true or l.severity in ('warn', 'error', 'critical'))
      order by l.embedding <=> NEW.embedding asc
      limit 1;
    end if;

    NEW.similar_incident_count := coalesce(v_similar_count, 0);
    NEW.max_similarity := v_max_similarity;

    if coalesce(v_similar_count, 0) = 0 then
      NEW.is_novel_threat := true;

      if not coalesce(NEW.is_anomaly, false) then
        if NEW.severity in ('error', 'critical') then
          NEW.is_anomaly := true;
          NEW.threat_category := 'novel_anomaly';
          NEW.anomaly_score := greatest(coalesce(NEW.anomaly_score, 0.0), 0.82);
          NEW.anomaly_reason := coalesce(
            NEW.anomaly_reason,
            case
              when v_max_similarity is not null then
                format(
                  'Novel threat pattern detected via pgvector cosine memory (max similarity %s < %s)',
                  round(v_max_similarity::numeric, 3),
                  v_match_threshold
                )
              else
                'Novel threat pattern detected via pgvector cosine memory (no prior matching incidents)'
            end
          );
        elsif NEW.severity = 'warn' then
          NEW.is_anomaly := true;
          NEW.threat_category := 'suspicious';
          NEW.anomaly_score := greatest(coalesce(NEW.anomaly_score, 0.0), 0.65);
          NEW.anomaly_reason := coalesce(
            NEW.anomaly_reason,
            case
              when v_max_similarity is not null then
                format(
                  'Unseen warning pattern flagged by pgvector threat memory (max similarity %s < %s)',
                  round(v_max_similarity::numeric, 3),
                  v_match_threshold
                )
              else
                'Unseen warning pattern flagged by pgvector threat memory (no prior matching incidents)'
            end
          );
        end if;
      end if;

      if NEW.cluster_label is null and coalesce(NEW.is_anomaly, false) then
        NEW.cluster_label := case NEW.threat_category
          when 'sqli' then 'sqli-injection'
          when 'brute_force' then 'credential-brute-force'
          when 'error_spike' then 'service-error-spike'
          when 'novel_anomaly' then 'novel-' || left(md5(coalesce(NEW.path, '') || '|' || coalesce(NEW.message, '')), 6)
          when 'suspicious' then 'suspicious-' || left(md5(coalesce(NEW.path, '') || '|' || coalesce(NEW.message, '')), 6)
          else 'anomaly-' || left(md5(coalesce(NEW.path, '') || '|' || coalesce(NEW.message, '')), 6)
        end;
      end if;
    else
      NEW.is_novel_threat := false;

      if not coalesce(NEW.is_anomaly, false) and coalesce(v_top_is_anomaly, false) then
        NEW.is_anomaly := true;
        if coalesce(NEW.threat_category, 'normal') = 'normal' then
          NEW.threat_category := case
            when coalesce(v_top_threat_category, 'normal') <> 'normal' then v_top_threat_category
            else 'suspicious'
          end;
        end if;
        NEW.anomaly_score := greatest(
          coalesce(NEW.anomaly_score, 0.0),
          least(0.95, coalesce(v_max_similarity, v_match_threshold))
        );
        NEW.anomaly_reason := coalesce(
          NEW.anomaly_reason,
          format(
            'Matched %s similar historical incident(s) in pgvector threat memory (max similarity: %s)',
            v_similar_count,
            round(v_max_similarity::numeric, 3)
          )
        );
      end if;

      if NEW.cluster_label is null then
        NEW.cluster_label := coalesce(
          v_top_cluster_label,
          case NEW.threat_category
            when 'sqli' then 'sqli-injection'
            when 'brute_force' then 'credential-brute-force'
            when 'error_spike' then 'service-error-spike'
            when 'normal' then null
            else 'recurring-' || replace(NEW.threat_category, '_', '-')
          end
        );
      end if;
    end if;
  end if;

  return NEW;
end;
$$;

-- 3. Grant execute permissions on all SIEM SQL RPCs
grant execute on function public.detect_sql_injection(text) to anon, authenticated, service_role;
grant execute on function public.compute_current_error_zscore() to anon, authenticated, service_role;
grant execute on function public.match_similar_logs(vector(1536), double precision, integer, uuid) to anon, authenticated, service_role;
