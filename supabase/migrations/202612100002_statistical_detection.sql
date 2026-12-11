-- Harlequins (pgSIEM) Step 2: Pure SQL Window Function statistical anomaly detection & BEFORE INSERT trigger

-- 1. Rolling 10-second bucket metrics over the last 15 minutes using SQL Window Functions
create or replace view public.log_metrics_window
with (security_invoker = true)
as
with time_bounds as (
  select
    date_bin('10 seconds', now() - interval '15 minutes', timestamptz '1970-01-01 00:00:00+00') as start_bucket,
    date_bin('10 seconds', now(), timestamptz '1970-01-01 00:00:00+00') as end_bucket
),
buckets as (
  select generate_series(start_bucket, end_bucket, interval '10 seconds') as bucket
  from time_bounds
),
bucket_counts as (
  select
    date_bin('10 seconds', l.created_at, timestamptz '1970-01-01 00:00:00+00') as bucket,
    count(*)::integer as total_logs,
    count(*) filter (
      where l.status_code >= 500 or l.severity in ('error', 'critical')
    )::integer as error_logs
  from public.logs l
  where l.created_at >= (select start_bucket from time_bounds)
    and l.created_at <= now()
  group by 1
),
joined as (
  select
    b.bucket,
    coalesce(bc.total_logs, 0)::integer as total_logs,
    coalesce(bc.error_logs, 0)::integer as error_logs,
    case
      when coalesce(bc.total_logs, 0) > 0
        then bc.error_logs::double precision / bc.total_logs::double precision
      else 0.0::double precision
    end as error_rate,
    case
      when coalesce(bc.total_logs, 0) > 0
        then bc.error_logs::double precision / bc.total_logs::double precision
      else null::double precision
    end as active_error_rate
  from buckets b
  left join bucket_counts bc on bc.bucket = b.bucket
),
windowed as (
  select
    bucket,
    total_logs,
    error_logs,
    error_rate,
    coalesce(
      avg(active_error_rate) over (
        order by bucket
        rows between unbounded preceding and 1 preceding
      ),
      0.0::double precision
    )::double precision as rolling_avg_error_rate,
    coalesce(
      stddev_pop(active_error_rate) over (
        order by bucket
        rows between unbounded preceding and 1 preceding
      ),
      0.0::double precision
    )::double precision as rolling_stddev_error_rate
  from joined
),
scored as (
  select
    bucket,
    total_logs,
    error_logs,
    error_rate,
    rolling_avg_error_rate,
    rolling_stddev_error_rate,
    case
      when total_logs = 0 then 0.0::double precision
      else (error_rate - rolling_avg_error_rate)
        / greatest(rolling_stddev_error_rate, 0.05::double precision)
    end as z_score
  from windowed
)
select
  bucket,
  total_logs,
  error_logs,
  error_rate,
  rolling_avg_error_rate,
  rolling_stddev_error_rate,
  z_score,
  (total_logs > 0 and z_score >= 2.0::double precision) as is_spike
from scored
order by bucket asc;

grant select on public.log_metrics_window to anon, authenticated, service_role;

-- 2. SQL Injection pattern detector (PostgreSQL POSIX regex with \y word boundaries)
create or replace function public.detect_sql_injection(input_text text)
returns boolean
language plpgsql
immutable
as $$
declare
  normalized text;
begin
  if input_text is null or btrim(input_text) = '' then
    return false;
  end if;

  normalized := replace(
    replace(
      replace(
        replace(lower(input_text), '%27', ''''),
        '%22', '"'
      ),
      '%3b', ';'
    ),
    '%20', ' '
  );

  return (
    normalized ~ '\yunion\s+(all\s+)?select\y'
    or normalized ~ '([''"])\s*(or|and)\s+([''"]?[a-z0-9_]+[''"]?\s*=\s*[''"]?[a-z0-9_]+[''"]?|''[^'']*''\s*=\s*''[^'']*''|"[^"]*"\s*=\s*"[^"]*"|true\y|\d+\s*[<>!=]+\s*\d+)'
    or normalized ~ '\y(or|and)\s+1\s*=\s*1\y'
    or normalized ~ '\y(or|and)\s+''1''\s*=\s*''1'''
    or normalized ~ ';\s*(drop|delete|truncate|alter|create|grant|revoke)\s+(table|database|schema|user|role|from|into)\y'
    or normalized ~ ';\s*(insert\s+into|update\s+[a-z0-9_.]+\s+set)\y'
    or normalized ~ '([''"])\s*(--|#|/\*)'
    or normalized ~ '/\*![0-9]*'
    or normalized ~ '\y(information_schema|pg_catalog|pg_shadow|pg_sleep|xp_cmdshell|sysobjects)\y'
    or normalized ~ '\yselect\y.{1,80}\yfrom\y.{1,40}\y(users|accounts|credentials|pg_tables|pg_user)\y'
    or normalized ~ '\y(sleep|benchmark)\s*\(\s*\d+'
    or normalized ~ '\ywaitfor\s+delay\y'
    or normalized ~ '\yinto\s+(outfile|dumpfile)\y'
    or normalized ~ '\yload_file\s*\('
  );
end;
$$;

-- 3. Standalone SQL Window Function Z-score computation over 10-second buckets
create or replace function public.compute_current_error_zscore()
returns double precision
language sql
stable
set search_path = public, extensions
as $$
  with time_bounds as (
    select
      date_bin('10 seconds', now() - interval '15 minutes', timestamptz '1970-01-01 00:00:00+00') as start_bucket,
      date_bin('10 seconds', now(), timestamptz '1970-01-01 00:00:00+00') as end_bucket
  ),
  buckets as (
    select generate_series(start_bucket, end_bucket, interval '10 seconds') as bucket
    from time_bounds
  ),
  bucket_counts as (
    select
      date_bin('10 seconds', l.created_at, timestamptz '1970-01-01 00:00:00+00') as bucket,
      count(*)::integer as total_logs,
      count(*) filter (
        where l.status_code >= 500 or l.severity in ('error', 'critical')
      )::integer as error_logs
    from public.logs l
    where l.created_at >= (select start_bucket from time_bounds)
      and l.created_at <= now()
    group by 1
  ),
  joined as (
    select
      b.bucket,
      coalesce(bc.total_logs, 0)::integer as total_logs,
      case
        when coalesce(bc.total_logs, 0) > 0
          then bc.error_logs::double precision / bc.total_logs::double precision
        else 0.0::double precision
      end as error_rate,
      case
        when coalesce(bc.total_logs, 0) > 0
          then bc.error_logs::double precision / bc.total_logs::double precision
        else null::double precision
      end as active_error_rate
    from buckets b
    left join bucket_counts bc on bc.bucket = b.bucket
  ),
  windowed as (
    select
      bucket,
      total_logs,
      error_rate,
      coalesce(
        avg(active_error_rate) over (
          order by bucket
          rows between unbounded preceding and 1 preceding
        ),
        0.0::double precision
      )::double precision as rolling_avg_error_rate,
      coalesce(
        stddev_pop(active_error_rate) over (
          order by bucket
          rows between unbounded preceding and 1 preceding
        ),
        0.0::double precision
      )::double precision as rolling_stddev_error_rate
    from joined
  )
  select
    case
      when total_logs = 0 then 0.0::double precision
      else (error_rate - rolling_avg_error_rate)
        / greatest(rolling_stddev_error_rate, 0.05::double precision)
    end as z_score
  from windowed
  order by bucket desc
  limit 1;
$$;

-- 4. BEFORE INSERT real-time log analyzer trigger function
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

  if v_is_error_event and v_z_score >= 2.0::double precision then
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

  return NEW;
end;
$$;

drop trigger if exists trg_harlequins_analyze_log on public.logs;
create trigger trg_harlequins_analyze_log
  before insert on public.logs
  for each row
  execute function public.analyze_log_before_insert();

-- Batch safety-net for multi-row INSERT statements (PostgreSQL MVCC hides sibling rows in BEFORE INSERT)
create or replace function public.analyze_batch_brute_force_after_insert()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_batch_count integer;
begin
  select count(*)::integer into v_batch_count from new_rows;
  if v_batch_count <= 1 then
    return null;
  end if;

  with candidate_ips as (
    select distinct ip_address, min(created_at) as min_ts, max(created_at) as max_ts
    from new_rows
    where status_code in (401, 403)
    group by ip_address
  ),
  window_counts as (
    select
      l.id,
      l.ip_address,
      l.threat_category,
      l.severity,
      l.anomaly_score,
      l.anomaly_reason,
      count(*) over (
        partition by l.ip_address
        order by l.created_at asc
        range between interval '30 seconds' preceding and current row
      ) as failures_in_30s
    from public.logs l
    join candidate_ips c on c.ip_address = l.ip_address
    where l.status_code in (401, 403)
      and l.created_at >= c.min_ts - interval '30 seconds'
      and l.created_at <= c.max_ts
  ),
  to_flag as (
    select wc.id, wc.failures_in_30s
    from window_counts wc
    join new_rows nr on nr.id = wc.id
    where wc.failures_in_30s >= 5
      and wc.threat_category <> 'sqli'
      and wc.threat_category <> 'brute_force'
  )
  update public.logs l
  set
    is_anomaly = true,
    threat_category = 'brute_force',
    anomaly_score = greatest(coalesce(l.anomaly_score, 0.0), least(1.0, 0.80 + ((tf.failures_in_30s - 5) * 0.04))),
    anomaly_reason = coalesce(
      l.anomaly_reason,
      format('Brute force detected: %s failed auth responses (401/403) from %s within 30s', tf.failures_in_30s, l.ip_address)
    ),
    severity = case when l.severity = 'info' then 'error' else l.severity end
  from to_flag tf
  where l.id = tf.id;

  return null;
end;
$$;

drop trigger if exists trg_harlequins_batch_brute_force on public.logs;
create trigger trg_harlequins_batch_brute_force
  after insert on public.logs
  referencing new table as new_rows
  for each statement
  execute function public.analyze_batch_brute_force_after_insert();
