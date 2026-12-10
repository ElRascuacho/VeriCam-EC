import { useCallback, useState } from 'react';
import type { TelemetryEntry, TelemetryTag } from '../types/vericam';

function formatShortTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function useTelemetry(maxItems = 80) {
  const [entries, setEntries] = useState<TelemetryEntry[]>(() => [
    {
      id: 'boot-1',
      timestamp: formatShortTime(new Date()),
      tag: 'EDGE-AI',
      message: 'Nodo VeriCam-EC iniciado en modo simulación CCTV (0ms fricción)',
      tone: 'info',
    },
  ]);

  const log = useCallback(
    (
      tag: TelemetryTag,
      message: string,
      tone: TelemetryEntry['tone'] = 'info',
    ) => {
      const entry: TelemetryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatShortTime(new Date()),
        tag,
        message,
        tone,
      };
      setEntries((prev) => {
        const next = [...prev, entry];
        return next.length > maxItems ? next.slice(next.length - maxItems) : next;
      });
    },
    [maxItems],
  );

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  return { entries, log, clear };
}
