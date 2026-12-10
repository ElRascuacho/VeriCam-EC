import { CheckCircle2 } from 'lucide-react';
import type { AlertaRecord } from '../types/vericam';

interface EvidenceHistoryCardProps {
  alertas: AlertaRecord[];
  selectedId: string | null;
  onSelect: (alerta: AlertaRecord) => void;
  onOpenFullHistory: () => void;
}

export function EvidenceHistoryCard({
  alertas,
  selectedId,
  onSelect,
  onOpenFullHistory,
}: EvidenceHistoryCardProps) {
  return (
    <div className="soc-panel flex min-h-0 flex-1 flex-col rounded-lg p-2.5">
      <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1">
        <span className="font-display text-[11px] font-bold tracking-[0.1em] text-gray-100">
          HISTORIAL DE EVIDENCIAS (SUPABASE REALTIME)
        </span>
        <button
          type="button"
          onClick={onOpenFullHistory}
          className="font-mono-tech text-[9.5px] text-amber-400 hover:underline"
        >
          VER TODO ({alertas.length})
        </button>
      </div>

      <div className="soc-scroll min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {alertas.length === 0 ? (
          <div className="py-4 text-center font-mono-tech text-[10px] text-gray-500">
            Esperando capturas en tiempo real...
          </div>
        ) : (
          alertas.slice(0, 12).map((item, idx) => {
            const num = String(alertas.length - idx).padStart(3, '0');
            const hhmmss = new Date(item.created_at).toTimeString().slice(0, 8);
            const isSelected = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left font-mono-tech text-[10px] transition ${
                  isSelected
                    ? 'border-amber-500/60 bg-amber-500/12 text-amber-100'
                    : 'border-white/5 bg-[#0B0E14]/80 text-gray-300 hover:border-white/20 hover:bg-white/5'
                }`}
              >
                <div className="min-w-0 truncate">
                  <span className="font-bold text-amber-400">#{num}</span>{' '}
                  <span className="uppercase">{item.etiqueta} DETECTADO</span>{' '}
                  <span className="text-gray-500">- {hhmmss}</span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  ON-CHAIN
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
