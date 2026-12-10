import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Link2,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { truncateHash } from '../lib/crypto';
import { getSolanaExplorerUrl } from '../lib/solanaVerify';
import type { AlertaRecord, TelemetryEntry, VerificationResult } from '../types/vericam';

interface AuditBlockchainViewProps {
  alertas: AlertaRecord[];
  selectedAlerta: AlertaRecord | null;
  verification: VerificationResult;
  auditLogs: TelemetryEntry[];
  onSelectAlerta: (alerta: AlertaRecord) => void;
  onVerify: (alerta: AlertaRecord) => void;
  onSimulateHack: (alerta: AlertaRecord) => void;
}

export function AuditBlockchainView({
  alertas,
  selectedAlerta,
  verification,
  auditLogs,
  onSelectAlerta,
  onVerify,
  onSimulateHack,
}: AuditBlockchainViewProps) {
  const isThis =
    selectedAlerta && verification.alertaId === selectedAlerta.id ? verification : null;
  const isIntact = isThis?.status === 'intact';
  const isCorrupted = isThis?.status === 'corrupted';
  const isVerifying = isThis?.status === 'verifying';

  const indexNum = selectedAlerta
    ? String(
        Math.max(
          1,
          alertas.length - alertas.findIndex((a) => a.id === selectedAlerta.id),
        ),
      ).padStart(3, '0')
    : '000';

  const formattedMemo = (() => {
    if (isThis?.rawMemo) {
      try {
        return JSON.stringify(JSON.parse(isThis.rawMemo), null, 2);
      } catch {
        return isThis.rawMemo;
      }
    }
    if (!selectedAlerta) return '{}';
    return JSON.stringify(
      {
        app: 'VeriCam-EC',
        hash: selectedAlerta.hash_sha256,
        det: selectedAlerta.etiqueta,
        ts: Math.floor(new Date(selectedAlerta.created_at).getTime() / 1000),
      },
      null,
      2,
    );
  })();

  const solFee =
    isThis?.feeLamports != null
      ? `${(isThis.feeLamports / 1_000_000_000).toFixed(6)} SOL (~$0.00000 USD)`
      : '0.000005 SOL (~$0.00000 USD)';

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
      {/* Panel Izquierdo (58% -> 7/12): Diagrama Visual de Cadena de Custodia */}
      <section className="soc-panel soc-grid-bg flex min-h-0 flex-col justify-between rounded-lg p-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div>
            <h2 className="font-display text-xs font-bold tracking-[0.1em] text-gray-100 sm:text-sm">
              AUDITORÍA DE EVIDENCIA #{indexNum}{' '}
              {selectedAlerta ? `(${selectedAlerta.etiqueta.toUpperCase()})` : ''}
            </h2>
            {selectedAlerta && (
              <div className="font-mono-tech text-[10px] text-gray-400">
                ID: {selectedAlerta.id.slice(0, 14).toUpperCase()} // REGISTRADO:{' '}
                {new Date(selectedAlerta.created_at).toLocaleTimeString()}
              </div>
            )}
          </div>
          {selectedAlerta && (
            <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-amber-300">
              AUDITORÍA CLIENT-SIDE TRUSTLESS
            </span>
          )}
        </div>

        {!selectedAlerta ? (
          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <ShieldAlert className="mb-2 h-10 w-10 text-amber-400/70" />
            <p className="font-display text-sm font-semibold text-gray-200">
              NO HAY EVIDENCIA SELECCIONADA
            </p>
            <p className="mt-1 max-w-sm font-mono-tech text-[11px] text-gray-400">
              Captura y sella una alerta desde MONITOR EN VIVO para auditar su hash SHA-256 contra Solana Devnet.
            </p>
          </div>
        ) : (
          <div className="my-2 flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
            {/* 1. Nodo Superior: Evidencia en Supabase Storage */}
            <div className="relative flex flex-col items-center">
              <div className="relative h-28 w-44 overflow-hidden rounded-lg border border-amber-500/45 bg-black shadow-[0_0_24px_rgba(245,158,11,0.12)] sm:h-32 sm:w-52">
                <img
                  src={selectedAlerta.imagen_url}
                  alt="Evidencia en Supabase Storage"
                  className={`h-full w-full object-cover ${
                    isCorrupted ? 'contrast-150 hue-rotate-180' : ''
                  }`}
                />
                <span className="pointer-events-none absolute top-1.5 left-1.5 h-3 w-3 border-t-2 border-l-2 border-white/80" />
                <span className="pointer-events-none absolute top-1.5 right-1.5 h-3 w-3 border-t-2 border-r-2 border-white/80" />
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 border-white/80" />
                <span className="pointer-events-none absolute right-1.5 bottom-1.5 h-3 w-3 border-r-2 border-b-2 border-white/80" />
              </div>
              <div className="mt-1 rounded border border-white/10 bg-[#0B0E14] px-2.5 py-0.5 font-mono-tech text-[9.5px] text-gray-300">
                EVIDENCIA CAPTURADA: SUPABASE STORAGE
              </div>
            </div>

            {/* Conectores SVG Ámbar hacia ambos hashes */}
            <svg
              viewBox="0 0 400 28"
              className="hidden h-7 w-full max-w-lg sm:block"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M200 0 V12 H90 V28 M200 12 H310 V28"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeOpacity="0.75"
              />
              <circle cx="90" cy="26" r="3" fill="#F59E0B" />
              <circle cx="310" cy="26" r="3" fill="#F59E0B" />
            </svg>

            {/* 2. Dos tarjetas paralelas de Hash con flecha central */}
            <div className="grid w-full max-w-2xl grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
              {/* Izquierda: Hash Local Calculado */}
              <div
                className={`rounded-lg border p-2.5 ${
                  isCorrupted
                    ? 'border-red-500/80 bg-red-950/30'
                    : 'border-white/12 bg-[#11151E]/95'
                }`}
              >
                <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-gray-100">
                  <FileCode2 className="h-3.5 w-3.5 text-amber-400" />
                  HASH LOCAL CALCULADO
                </div>
                <div className="font-mono-tech text-[9px] text-gray-400">
                  {isCorrupted
                    ? `Buffer alterado en memoria (byte #${isThis?.tamperedByteOffset})`
                    : 'From image in Supabase Storage'}
                </div>
                <div className="soc-well mt-1.5 break-all rounded px-2 py-1.5 font-mono-tech text-[9.5px] text-gray-200">
                  {isThis?.localSha256 ?? selectedAlerta.hash_sha256}
                </div>
                <div className="mt-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[9px] font-semibold ${
                      isCorrupted
                        ? 'border-red-500/60 bg-red-500/20 text-red-300'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                    }`}
                  >
                    {isCorrupted
                      ? 'BYTE ALTERADO EN MEMORIA ✕'
                      : 'CALCULADO DESDE STORAGE ✓'}
                  </span>
                </div>
              </div>

              <div className="hidden items-center justify-center sm:flex">
                <ArrowRight
                  className={`h-5 w-5 ${
                    isCorrupted ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
              </div>

              {/* Derecha: Hash Inmutable en Blockchain */}
              <div className="rounded-lg border border-white/12 bg-[#11151E]/95 p-2.5">
                <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-gray-100">
                  <Link2 className="h-3.5 w-3.5 text-amber-400" />
                  HASH INMUTABLE EN BLOCKCHAIN
                </div>
                <div className="font-mono-tech text-[9px] text-gray-400">
                  Fetched from Solana Devnet Memo Program
                </div>
                <div className="soc-well mt-1.5 break-all rounded px-2 py-1.5 font-mono-tech text-[9.5px] text-cyan-200">
                  {isThis?.onChainSha256 ?? selectedAlerta.hash_sha256}
                </div>
                <div className="mt-1.5">
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[9px] font-semibold text-emerald-400">
                    RECUPERADO DE SOLANA DEVNET ✓
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Caja de Veredicto Central con Glow */}
            <div
              className={`mt-1 flex w-full max-w-2xl items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-all ${
                isVerifying
                  ? 'border-amber-500/60 bg-amber-500/12 text-amber-200'
                  : isCorrupted
                    ? 'soc-glow-err border-red-500 bg-red-950/60 text-red-100'
                    : isIntact
                      ? 'soc-glow-ok border-emerald-500/80 bg-emerald-950/45 text-emerald-100'
                      : 'border-white/15 bg-[#0B0E14] text-gray-300'
              }`}
            >
              {isCorrupted ? (
                <ShieldAlert className="h-8 w-8 shrink-0 text-red-400" />
              ) : (
                <ShieldCheck
                  className={`h-8 w-8 shrink-0 ${
                    isIntact ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
              )}

              <div className="min-w-0 flex-1 text-center">
                <div className="font-display text-xs font-bold tracking-[0.1em] sm:text-sm">
                  {isVerifying
                    ? 'VERIFICANDO CADENA DE CUSTODIA EN SOLANA DEVNET...'
                    : isCorrupted
                      ? '✕ EVIDENCIA CORRUPTA: HASH NO COINCIDE'
                      : isIntact
                        ? '✓ VERIFICACIÓN EXITOSA: 100% COINCIDENCIA'
                        : 'LISTO PARA AUDITORÍA CRIPTOGRÁFICA ON-CHAIN'}
                </div>
                <div className="mt-0.5 font-mono-tech text-[10px] opacity-85">
                  {isCorrupted
                    ? 'ALTERACIÓN DETECTADA EN MEMORIA — CADENA DE CUSTODIA ROTA'
                    : isIntact
                      ? 'INTEGRIDAD CERTIFICADA — EVIDENCIA INTACTA SIN ALTERACIONES'
                      : isThis?.status === 'error'
                        ? isThis.errorMessage
                        : 'Pulsa RE-VERIFICAR INTEGRIDAD o SIMULAR HACKEO para contrastar con Solana.'}
                </div>
              </div>

              {isCorrupted ? (
                <LockOpen className="h-7 w-7 shrink-0 text-red-400" />
              ) : (
                <Lock
                  className={`h-7 w-7 shrink-0 ${
                    isIntact ? 'text-emerald-400' : 'text-gray-500'
                  }`}
                />
              )}
            </div>
          </div>
        )}

        {/* Botones inferiores centrados */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 border-t border-white/10 pt-2">
          <button
            type="button"
            disabled={!selectedAlerta || isVerifying}
            onClick={() => selectedAlerta && onVerify(selectedAlerta)}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/70 bg-emerald-500/20 px-4 py-1.5 font-display text-[11px] font-bold tracking-wider text-emerald-300 transition hover:bg-emerald-500 hover:text-black disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
            RE-VERIFICAR INTEGRIDAD
          </button>

          <button
            type="button"
            disabled={!selectedAlerta || isVerifying}
            onClick={() => selectedAlerta && onSimulateHack(selectedAlerta)}
            className="inline-flex items-center gap-1.5 rounded border border-red-500/70 bg-red-500/20 px-4 py-1.5 font-display text-[11px] font-bold tracking-wider text-red-300 transition hover:bg-red-500 hover:text-white disabled:opacity-40"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            SIMULAR ALTERACIÓN / HACKEO EN MEMORIA
          </button>
        </div>
      </section>

      {/* Columna Derecha (42% -> 5/12): Detalle On-Chain + Tabla Histórica */}
      <aside className="flex min-h-0 flex-col gap-3 lg:col-span-5">
        {/* Tarjeta 1: Detalle del Registro en Solana Devnet */}
        <div className="soc-panel flex shrink-0 flex-col rounded-lg p-3">
          <div className="mb-2 border-b border-white/10 pb-1 font-display text-xs font-bold tracking-[0.1em] text-gray-100">
            DETALLE DEL REGISTRO EN SOLANA DEVNET
          </div>

          <div className="grid grid-cols-[115px_1fr] gap-y-1.5 font-mono-tech text-[10.5px]">
            <span className="text-gray-400">Slot / Block:</span>
            <span className="font-semibold text-gray-100">
              {isThis?.slot ? isThis.slot.toLocaleString() : 'Confirmado en Devnet'}
            </span>

            <span className="text-gray-400">Timestamp (UTC):</span>
            <span className="text-gray-200">
              {selectedAlerta
                ? new Date(selectedAlerta.created_at).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
                : '—'}
            </span>

            <span className="text-gray-400">Costo Red (Gas):</span>
            <span className="text-emerald-300">{solFee}</span>

            <span className="text-gray-400">Transacción:</span>
            <span className="truncate text-cyan-300">
              {selectedAlerta ? truncateHash(selectedAlerta.tx_signature, 18, 10) : '—'}
            </span>
          </div>

          {selectedAlerta && (
            <a
              href={getSolanaExplorerUrl(selectedAlerta.tx_signature)}
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex w-fit items-center gap-1.5 rounded bg-blue-600 px-3 py-1 font-display text-[10.5px] font-bold tracking-wider text-white transition hover:bg-blue-500"
            >
              VER EN SOLANA EXPLORER
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <div className="mt-2.5">
            <div className="mb-1 font-mono-tech text-[10px] text-gray-400">
              Raw Memo Payload:
            </div>
            <pre className="soc-well soc-scroll max-h-28 overflow-auto rounded p-2 font-mono-tech text-[10px] leading-relaxed text-amber-200/90">
              {formattedMemo}
            </pre>
          </div>
        </div>

        {/* Tarjeta 2: Estado de Auditoría Histórica + Consola */}
        <div className="soc-panel flex min-h-0 flex-1 flex-col rounded-lg p-3">
          <div className="mb-1.5 border-b border-white/10 pb-1 font-display text-xs font-bold tracking-[0.1em] text-gray-100">
            ESTADO DE AUDITORÍA HISTÓRICA
          </div>

          <div className="soc-scroll min-h-0 flex-1 overflow-y-auto">
            <table className="w-full border-collapse font-mono-tech text-[10px]">
              <thead>
                <tr className="border-b border-white/10 text-left text-[9.5px] text-gray-400">
                  <th className="py-1 pr-2">#</th>
                  <th className="py-1 pr-2">TIEMPO</th>
                  <th className="py-1 pr-2">HASH</th>
                  <th className="py-1 text-right">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {alertas.slice(0, 8).map((item, idx) => {
                  const n = String(alertas.length - idx).padStart(3, '0');
                  const active = selectedAlerta?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectAlerta(item)}
                      className={`cursor-pointer border-b border-white/5 transition ${
                        active ? 'bg-amber-500/15 text-amber-100' : 'hover:bg-white/5'
                      }`}
                    >
                      <td className="py-1.5 pr-2 font-bold text-amber-400">#{n}</td>
                      <td className="py-1.5 pr-2 text-gray-300">
                        {new Date(item.created_at).toTimeString().slice(0, 8)}
                      </td>
                      <td className="py-1.5 pr-2 text-gray-400">
                        {item.hash_sha256.slice(0, 8)}...
                      </td>
                      <td className="py-1.5 text-right">
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          SELLADO
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="soc-well soc-scroll mt-2 h-24 shrink-0 overflow-y-auto rounded p-2 font-mono-tech text-[9.5px] leading-[1.45]">
            {auditLogs.slice(-10).map((entry) => (
              <div key={entry.id} className="text-gray-300">
                <span className="text-gray-500">[{entry.timestamp}]</span>{' '}
                <span
                  className={
                    entry.tone === 'ok'
                      ? 'text-emerald-400'
                      : entry.tone === 'error'
                        ? 'text-red-400'
                        : entry.tone === 'warn'
                          ? 'text-amber-300'
                          : 'text-gray-300'
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
