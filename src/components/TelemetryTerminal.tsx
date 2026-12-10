import { useEffect, useRef } from 'react';
import type { TelemetryEntry, TelemetryTag } from '../types/vericam';

interface TelemetryTerminalProps {
  title?: string;
  entries: TelemetryEntry[];
  className?: string;
}

const TAG_STYLES: Record<TelemetryTag, string> = {
  'EDGE-AI': 'text-amber-400',
  CRYPTO: 'text-cyan-400',
  SUPABASE: 'text-emerald-400',
  SOLANA: 'text-purple-400',
  REALTIME: 'text-blue-400',
  CALIB: 'text-amber-300',
};

const TONE_STYLES: Record<TelemetryEntry['tone'], string> = {
  info: 'text-gray-300',
  ok: 'text-emerald-300',
  warn: 'text-amber-300',
  error: 'text-red-400',
};

export function TelemetryTerminal({
  title = 'TERMINAL DE TELEMETRÍA EN VIVO',
  entries,
  className = '',
}: TelemetryTerminalProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  return (
    <div className={`soc-panel flex min-h-0 flex-col rounded-lg p-2.5 ${className}`}>
      <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1">
        <span className="font-display text-[11px] font-semibold tracking-[0.1em] text-gray-200">
          {title}
        </span>
        <span className="font-mono-tech text-[9px] text-emerald-400">● STREAM ACTIVO</span>
      </div>
      <div
        ref={scrollRef}
        className="soc-well soc-scroll min-h-0 flex-1 overflow-y-auto rounded p-2 font-mono-tech text-[10px] leading-[1.45]"
      >
        {entries.length === 0 ? (
          <div className="text-gray-500">Esperando eventos de telemetría...</div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="break-words">
              <span className="text-gray-500">[{entry.timestamp}]</span>{' '}
              <span className={`font-semibold ${TAG_STYLES[entry.tag]}`}>
                [{entry.tag}]
              </span>{' '}
              <span className={TONE_STYLES[entry.tone]}>{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
