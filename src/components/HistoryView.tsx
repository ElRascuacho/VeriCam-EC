import { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { truncateHash } from '../lib/crypto';
import { getSolanaExplorerUrl } from '../lib/solanaVerify';
import type { AlertaRecord } from '../types/vericam';

interface HistoryViewProps {
  alertas: AlertaRecord[];
  onAuditAlerta: (alerta: AlertaRecord) => void;
}

export function HistoryView({ alertas, onAuditAlerta }: HistoryViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return alertas;
    return alertas.filter(
      (a) =>
        a.etiqueta.toLowerCase().includes(q) ||
        a.hash_sha256.toLowerCase().includes(q) ||
        a.tx_signature.toLowerCase().includes(q),
    );
  }, [alertas, query]);

  return (
    <section className="soc-panel flex min-h-0 flex-1 flex-col rounded-lg p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div>
          <h2 className="font-display text-xs font-bold tracking-[0.1em] text-gray-100 sm:text-sm">
            HISTORIAL FORENSE COMPLETO ({filtered.length} REGISTROS)
          </h2>
          <p className="font-mono-tech text-[10px] text-gray-400">
            Sincronizado en vivo con public.alertas (Supabase Realtime) y anclado en Solana Devnet.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por clase, SHA-256 o Tx..."
            className="soc-well w-full rounded py-1.5 pr-3 pl-8 font-mono-tech text-[10.5px] text-gray-100 placeholder:text-gray-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="soc-scroll min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="py-12 text-center font-mono-tech text-xs text-gray-500">
            No se encontraron evidencias registradas.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, idx) => {
              const num = String(filtered.length - idx).padStart(3, '0');
              return (
                <article
                  key={item.id}
                  className="soc-well flex flex-col justify-between rounded-lg p-2.5 transition hover:border-amber-500/45"
                >
                  <div className="flex gap-2.5">
                    <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded border border-white/10 bg-black">
                      <img
                        src={item.imagen_url}
                        alt={item.etiqueta}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 font-mono-tech text-[10px]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-amber-400">
                          #{num} {item.etiqueta.toUpperCase()}
                        </span>
                        <span className="text-emerald-400">
                          {Math.round(item.confianza * 100)}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] text-gray-400">
                        {new Date(item.created_at).toLocaleString()}
                      </div>
                      <div className="mt-1 truncate text-[9.5px] text-gray-300">
                        SHA: {truncateHash(item.hash_sha256, 12, 6)}
                      </div>
                      <div className="truncate text-[9.5px] text-cyan-300">
                        TX: {truncateHash(item.tx_signature, 10, 6)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="inline-flex items-center gap-1 font-mono-tech text-[9.5px] text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      SELLADO
                    </span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={getSolanaExplorerUrl(item.tx_signature)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-blue-500/50 bg-blue-600/20 px-2 py-1 font-display text-[9.5px] font-semibold text-blue-200 hover:bg-blue-600 hover:text-white"
                      >
                        EXPLORER
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onAuditAlerta(item)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-500/60 bg-emerald-500/15 px-2 py-1 font-display text-[9.5px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-black"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        AUDITAR
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
