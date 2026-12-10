import { useCallback, useEffect, useState } from 'react';
import { fetchRecentAlertas, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AlertaRecord, TelemetryTag } from '../types/vericam';

interface UseRealtimeAlertsOptions {
  onLog: (
    tag: TelemetryTag,
    message: string,
    tone?: 'info' | 'ok' | 'warn' | 'error',
  ) => void;
  onNewAlert?: (alerta: AlertaRecord) => void;
}

export function useRealtimeAlerts({ onLog, onNewAlert }: UseRealtimeAlertsOptions) {
  const [alertas, setAlertas] = useState<AlertaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [onlineMonitors, setOnlineMonitors] = useState(1);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      setSupabaseConnected(false);
      return;
    }
    try {
      const rows = await fetchRecentAlertas(40);
      setAlertas(rows);
      setSupabaseConnected(true);
      onLog(
        'SUPABASE',
        `Conectado a DB: ${rows.length} evidencia(s) recuperada(s) del historial.`,
        'ok',
      );
    } catch (err) {
      setSupabaseConnected(false);
      onLog(
        'SUPABASE',
        `Error leyendo historial: ${err instanceof Error ? err.message : String(err)}`,
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [onLog]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const clientId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `soc-${Math.random().toString(36).slice(2, 10)}`;

    // 1. Canal Realtime Postgres Changes (INSERT en public.alertas)
    const alertsChannel = client
      .channel('vericam-alertas-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'alertas',
        },
        (payload) => {
          const incoming = payload.new as AlertaRecord;
          setAlertas((prev) => {
            if (prev.some((item) => item.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 60);
          });
          onLog(
            'REALTIME',
            `Nueva evidencia recibida en vivo: ${incoming.etiqueta.toUpperCase()} (${Math.round(
              incoming.confianza * 100,
            )}%) ✓`,
            'ok',
          );
          onNewAlert?.(incoming);
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setSupabaseConnected(true);
        }
      });

    // 2. Canal Realtime Presence (contador en vivo de operadores monitoreando)
    const presenceChannel = client.channel('vericam-soc-presence', {
      config: { presence: { key: clientId } },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        const total = Object.keys(state).length;
        setOnlineMonitors(Math.max(1, total));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            role: 'soc-operator',
            joined_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      void client.removeChannel(alertsChannel);
      void client.removeChannel(presenceChannel);
    };
  }, [onLog, onNewAlert]);

  const prependAlerta = useCallback((alerta: AlertaRecord) => {
    setAlertas((prev) => {
      if (prev.some((item) => item.id === alerta.id)) return prev;
      return [alerta, ...prev];
    });
  }, []);

  return {
    alertas,
    loading,
    supabaseConnected,
    onlineMonitors,
    refresh,
    prependAlerta,
  };
}
