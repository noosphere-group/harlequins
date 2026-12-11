import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
const rawIngestUrl = (import.meta.env.VITE_INGEST_URL as string | undefined)?.trim() ?? '';

const hasValidUrl =
  rawUrl.length > 0 &&
  !rawUrl.includes('YOUR_PROJECT_REF') &&
  (rawUrl.startsWith('https://') || rawUrl.startsWith('http://'));

const hasValidKey =
  rawAnonKey.length > 0 &&
  !rawAnonKey.includes('YOUR_SUPABASE_ANON_KEY');

export const isSupabaseConfigured: boolean = hasValidUrl && hasValidKey;

export const supabaseUrl: string = hasValidUrl ? rawUrl.replace(/\/$/, '') : '';
export const supabaseAnonKey: string = hasValidKey ? rawAnonKey : '';

export const ingestEndpointUrl: string =
  rawIngestUrl.length > 0 && !rawIngestUrl.includes('YOUR_PROJECT_REF')
    ? rawIngestUrl
    : supabaseUrl
      ? `${supabaseUrl}/functions/v1/ingest-logs`
      : 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/ingest-logs';

export const rulesVersioningEndpointUrl: string = supabaseUrl
  ? `${supabaseUrl}/functions/v1/rules-versioning`
  : 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/rules-versioning';

export const harlequinAgentEndpointUrl: string = supabaseUrl
  ? `${supabaseUrl}/functions/v1/harlequin-agent`
  : 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/harlequin-agent';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    })
  : null;
