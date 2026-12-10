import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AlertaRecord } from '../types/vericam';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export async function fetchRecentAlertas(limit = 30): Promise<AlertaRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('alertas')
    .select('id, created_at, etiqueta, confianza, imagen_url, hash_sha256, tx_signature')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Supabase query error: ${error.message}`);
  }
  return (data ?? []) as AlertaRecord[];
}

export interface SealEvidenceResponse {
  alerta: AlertaRecord;
  tx_signature: string;
  memo_payload: string;
}

/**
 * Envía el JPEG forense (con HUD quemado) y su SHA-256 pre-calculado
 * a la Supabase Edge Function 'seal-evidence', la cual verifica el hash,
 * sube a Storage, firma el Memo en Solana Devnet e inserta en public.alertas.
 */
export async function sealEvidenceViaEdgeFunction(params: {
  blob: Blob;
  hashSha256: string;
  etiqueta: string;
  confianza: number;
}): Promise<SealEvidenceResponse> {
  if (!supabase) {
    throw new Error('Supabase no configurado en .env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)');
  }

  const formData = new FormData();
  formData.append('file', params.blob, `evidencia-${Date.now()}.jpg`);
  formData.append('hash_sha256', params.hashSha256);
  formData.append('etiqueta', params.etiqueta);
  formData.append('confianza', String(params.confianza));

  const { data, error } = await supabase.functions.invoke<SealEvidenceResponse>(
    'seal-evidence',
    {
      body: formData,
    },
  );

  if (error) {
    throw new Error(error.message || 'Error invocando Edge Function seal-evidence');
  }
  if (!data?.alerta) {
    throw new Error('Respuesta incompleta de seal-evidence');
  }

  return data;
}

export interface EdgeHealthStatus {
  status: string;
  configured: boolean;
  walletPubkey: string | null;
  balanceSol: number | null;
}

export async function fetchEdgeHealth(): Promise<EdgeHealthStatus | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke<EdgeHealthStatus>(
      'seal-evidence',
      { method: 'GET' },
    );
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}
