import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SiemRules {
  sqli_detection: boolean;
  brute_force_threshold: number;
  brute_force_window_seconds: number;
  z_score_threshold: number;
  vector_novelty_threshold: number;
  error_spike_min_status: number;
  [key: string]: unknown;
}

export interface SiemRuleVersionRow {
  id: string;
  created_at: string;
  author?: string;
  rules?: SiemRules;
  rules_json?: SiemRules;
  is_active: boolean;
  is_tampered: boolean;
  version_id?: string;
  version_number?: number;
  version_label?: string;
  version?: string | number;
  storage_version_id?: string | null;
  [key: string]: unknown;
}

export const RULES_BUCKET = 'siem-rules';
export const RULES_OBJECT_PATH = 'rules.json';

export const DEFAULT_RULES: SiemRules = {
  sqli_detection: true,
  brute_force_threshold: 5,
  brute_force_window_seconds: 60,
  z_score_threshold: 2.5,
  vector_novelty_threshold: 0.78,
  error_spike_min_status: 500,
};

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

function extractRulesFromRow(row: SiemRuleVersionRow | null | undefined): SiemRules | null {
  if (!row) return null;
  const candidate = row.rules ?? row.rules_json;
  if (!isPlainObject(candidate)) return null;
  return candidate as SiemRules;
}

function isRulesTampered(
  rules: SiemRules,
  versionRow?: SiemRuleVersionRow | null,
): boolean {
  if (versionRow?.is_tampered) return true;
  if (rules.sqli_detection === false) return true;
  if (typeof rules.brute_force_threshold === 'number' && rules.brute_force_threshold <= 0) {
    return true;
  }
  return false;
}

async function ensureRulesBucket(supabase: SupabaseClient): Promise<void> {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (!listError && Array.isArray(buckets)) {
    const exists = buckets.some(
      (bucket) => bucket.id === RULES_BUCKET || bucket.name === RULES_BUCKET,
    );
    if (exists) return;
  }

  const { error: createError } = await supabase.storage.createBucket(RULES_BUCKET, {
    public: false,
    allowedMimeTypes: ['application/json'],
  });

  if (createError && !createError.message.toLowerCase().includes('already exists')) {
    console.warn('[rules-versioning] createBucket warning:', createError.message);
  }
}

async function downloadActiveStorageRules(
  supabase: SupabaseClient,
): Promise<SiemRules | null> {
  const { data, error } = await supabase.storage
    .from(RULES_BUCKET)
    .download(RULES_OBJECT_PATH);

  if (error || !data) {
    return null;
  }

  try {
    const text = await data.text();
    const parsed: unknown = JSON.parse(text);
    return isPlainObject(parsed) ? (parsed as SiemRules) : null;
  } catch (err) {
    console.warn(
      '[rules-versioning] Failed to parse Storage rules.json:',
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

async function uploadStorageRules(
  supabase: SupabaseClient,
  rules: SiemRules,
): Promise<{ storageObjectId: string | null }> {
  await ensureRulesBucket(supabase);
  const payloadBytes = new TextEncoder().encode(JSON.stringify(rules, null, 2));

  const { data, error } = await supabase.storage
    .from(RULES_BUCKET)
    .upload(RULES_OBJECT_PATH, payloadBytes, {
      contentType: 'application/json',
      upsert: true,
      cacheControl: '0',
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const storageObj = data as { id?: string } | null;
  return {
    storageObjectId: storageObj?.id ?? null,
  };
}

async function fetchVersionHistory(
  supabase: SupabaseClient,
): Promise<SiemRuleVersionRow[]> {
  const { data, error } = await supabase
    .from('siem_rule_versions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(`Failed to query public.siem_rule_versions: ${error.message}`);
  }

  return (data ?? []) as SiemRuleVersionRow[];
}

function buildVersionInsertRow(
  existingRows: SiemRuleVersionRow[],
  options: {
    rules: SiemRules;
    author: string;
    isTampered: boolean;
    action: 'update' | 'tamper';
    storageObjectId: string | null;
  },
): Record<string, unknown> {
  const sample = existingRows[0];
  const row: Record<string, unknown> = {
    author: options.author,
    is_active: true,
    is_tampered: options.isTampered,
  };

  if (sample && 'rules_json' in sample && !('rules' in sample)) {
    row.rules_json = options.rules;
  } else {
    row.rules = options.rules;
  }

  if (sample) {
    const nextNum =
      existingRows.reduce((max, item) => {
        const n =
          typeof item.version_number === 'number'
            ? item.version_number
            : typeof item.version === 'number'
              ? item.version
              : 0;
        return Math.max(max, n);
      }, 0) + 1;

    if ('version_number' in sample) {
      row.version_number = nextNum;
    }
    if ('version_label' in sample) {
      row.version_label = `v${nextNum}`;
    }
    if ('version' in sample) {
      row.version = typeof sample.version === 'number' ? nextNum : `v${nextNum}`;
    }
    if ('storage_version_id' in sample) {
      row.storage_version_id = options.storageObjectId;
    }
    if ('storage_path' in sample) {
      row.storage_path = `${RULES_BUCKET}/${RULES_OBJECT_PATH}`;
    }
    if ('action' in sample) {
      row.action = options.action;
    }

    const summaryText =
      options.action === 'tamper'
        ? 'Tampered rules: disabled sqli_detection and brute_force_threshold'
        : 'Updated detection rules configuration';

    if ('change_summary' in sample) {
      row.change_summary = summaryText;
    } else if ('summary' in sample) {
      row.summary = summaryText;
    }
  }

  return row;
}

export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse(
      { error: `Method ${req.method} not allowed` },
      405,
      { Allow: 'GET, POST, OPTIONS' },
    );
  }

  const supabaseUrl = getEnv('SUPABASE_URL')?.trim();
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '[rules-versioning] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY',
    );
    return jsonResponse(
      { error: 'Server configuration error: Supabase credentials not configured' },
      500,
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    db: {
      schema: 'public',
    },
  });

  if (req.method === 'GET') {
    try {
      const [versions, storageRules] = await Promise.all([
        fetchVersionHistory(supabase),
        downloadActiveStorageRules(supabase),
      ]);

      const activeVersion =
        versions.find((row) => row.is_active === true) ?? versions[0] ?? null;
      const activeRules =
        storageRules ?? extractRulesFromRow(activeVersion) ?? DEFAULT_RULES;

      return jsonResponse(
        {
          bucket: RULES_BUCKET,
          object_path: RULES_OBJECT_PATH,
          active_rules: activeRules,
          active_version: activeVersion,
          is_tampered: isRulesTampered(activeRules, activeVersion),
          storage_synced: storageRules !== null,
          versions,
        },
        200,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[rules-versioning] GET failed:', message);
      return jsonResponse({ error: message }, 500);
    }
  }

  // POST handler
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  if (!isPlainObject(body) || typeof body.action !== 'string') {
    return jsonResponse(
      { error: "Invalid request body: 'action' must be 'update', 'tamper', or 'rollback'" },
      400,
    );
  }

  const action = body.action;
  if (action !== 'update' && action !== 'tamper' && action !== 'rollback') {
    return jsonResponse(
      { error: "Unsupported action: expected 'update', 'tamper', or 'rollback'" },
      400,
    );
  }

  try {
    const existingVersions = await fetchVersionHistory(supabase);
    const currentActiveVersion =
      existingVersions.find((row) => row.is_active === true) ??
      existingVersions[0] ??
      null;

    if (action === 'rollback') {
      if (typeof body.version_id !== 'string' || body.version_id.trim().length === 0) {
        return jsonResponse(
          { error: "Validation error: 'version_id' must be a non-empty string" },
          400,
        );
      }

      const requestedId = body.version_id.trim();
      let targetVersion =
        existingVersions.find(
          (row) =>
            row.id === requestedId ||
            row.version_id === requestedId ||
            row.storage_version_id === requestedId ||
            row.version_label === requestedId,
        ) ?? null;

      if (!targetVersion) {
        const { data: fallbackLookup, error: lookupError } = await supabase
          .from('siem_rule_versions')
          .select('*')
          .eq('id', requestedId)
          .maybeSingle();

        if (lookupError) {
          return jsonResponse({ error: lookupError.message }, 500);
        }
        targetVersion = (fallbackLookup as SiemRuleVersionRow | null) ?? null;
      }

      if (!targetVersion) {
        return jsonResponse(
          { error: `Rule version '${requestedId}' not found` },
          404,
        );
      }

      if (targetVersion.is_tampered) {
        return jsonResponse(
          {
            error:
              'Cannot roll back to a tampered rule version; select a healthy version',
          },
          400,
        );
      }

      const restoredRules = extractRulesFromRow(targetVersion) ?? DEFAULT_RULES;
      const { storageObjectId } = await uploadStorageRules(supabase, restoredRules);

      const { error: deactivateError } = await supabase
        .from('siem_rule_versions')
        .update({ is_active: false })
        .eq('is_active', true);

      if (deactivateError) {
        throw new Error(
          `Failed to deactivate previous active rule version: ${deactivateError.message}`,
        );
      }

      const pkColumn = 'id' in targetVersion ? 'id' : 'version_id';
      const pkValue = targetVersion[pkColumn];

      const { data: activatedRow, error: activateError } = await supabase
        .from('siem_rule_versions')
        .update({ is_active: true })
        .eq(pkColumn, pkValue)
        .select('*')
        .single();

      if (activateError) {
        throw new Error(
          `Failed to activate rolled-back rule version: ${activateError.message}`,
        );
      }

      const updatedVersions = await fetchVersionHistory(supabase);

      return jsonResponse(
        {
          action: 'rollback',
          restored_version_id: targetVersion.id,
          bucket: RULES_BUCKET,
          object_path: RULES_OBJECT_PATH,
          storage_object_id: storageObjectId,
          active_rules: restoredRules,
          active_version: activatedRow,
          is_tampered: false,
          versions: updatedVersions,
        },
        200,
      );
    }

    // action === 'update' | 'tamper'
    if (body.rules !== undefined && !isPlainObject(body.rules)) {
      return jsonResponse(
        { error: "Validation error: 'rules' must be a JSON object" },
        400,
      );
    }
    if (body.author !== undefined && typeof body.author !== 'string') {
      return jsonResponse(
        { error: "Validation error: 'author' must be a string" },
        400,
      );
    }

    const storageRules = await downloadActiveStorageRules(supabase);
    const latestHealthyRow = existingVersions.find((row) => !row.is_tampered) ?? null;
    const baseRules =
      action === 'update' && currentActiveVersion?.is_tampered
        ? (extractRulesFromRow(latestHealthyRow) ?? DEFAULT_RULES)
        : (storageRules ?? extractRulesFromRow(currentActiveVersion) ?? DEFAULT_RULES);

    const providedRules = isPlainObject(body.rules)
      ? (body.rules as Partial<SiemRules>)
      : {};

    const nextRules: SiemRules =
      action === 'tamper'
        ? {
            ...baseRules,
            ...providedRules,
            sqli_detection: false,
            brute_force_threshold: 0,
          }
        : {
            ...DEFAULT_RULES,
            ...baseRules,
            ...providedRules,
          };

    const isTampered = action === 'tamper';
    const author =
      typeof body.author === 'string' && body.author.trim().length > 0
        ? body.author.trim()
        : action === 'tamper'
          ? 'untrusted-actor'
          : 'security-admin';

    const { storageObjectId } = await uploadStorageRules(supabase, nextRules);

    const { error: deactivateError } = await supabase
      .from('siem_rule_versions')
      .update({ is_active: false })
      .eq('is_active', true);

    if (deactivateError) {
      throw new Error(
        `Failed to deactivate previous rule version: ${deactivateError.message}`,
      );
    }

    const insertPayload = buildVersionInsertRow(existingVersions, {
      rules: nextRules,
      author,
      isTampered,
      action,
      storageObjectId,
    });

    const { data: createdRow, error: insertError } = await supabase
      .from('siem_rule_versions')
      .insert(insertPayload)
      .select('*')
      .single();

    if (insertError) {
      throw new Error(
        `Failed to record version in public.siem_rule_versions: ${insertError.message}`,
      );
    }

    const updatedVersions = await fetchVersionHistory(supabase);

    return jsonResponse(
      {
        action,
        bucket: RULES_BUCKET,
        object_path: RULES_OBJECT_PATH,
        storage_object_id: storageObjectId,
        active_rules: nextRules,
        active_version: createdRow,
        is_tampered: isTampered,
        versions: updatedVersions,
      },
      201,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[rules-versioning] POST (${action}) failed:`, message);
    return jsonResponse({ error: message }, 500);
  }
}

const denoRuntime = (globalThis as {
  Deno?: {
    serve?: (handler: (req: Request) => Response | Promise<Response>) => unknown;
  };
}).Deno;

if (typeof denoRuntime?.serve === 'function') {
  denoRuntime.serve(handleRequest);
}
