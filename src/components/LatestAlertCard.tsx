import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { truncateHash } from '../lib/crypto';
import { getSolanaExplorerUrl } from '../lib/solanaVerify';
import type { AlertaRecord, VerificationResult } from '../types/vericam';

interface LatestAlertCardProps {
  alerta: AlertaRecord | null;
  verification: VerificationResult;
  onVerify: (alerta: AlertaRecord) => void;
  onSimulateHack: (alerta: AlertaRecord) => void;
  onOpenFullAudit: () => void;
}

function formatTimeAgo(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  const hhmmss = date.toTimeString().slice(0, 8);
  if (diffSec < 60) return `${hhmmss} (HACE ${diffSec}S)`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${hhmmss} (HACE ${min} MIN)`;
  const hrs = Math.floor(min / 60);
  return `${hhmmss} (HACE ${hrs}H)`;
}

export function LatestAlertCard({
  alerta,
  verification,
  onVerify,
  onSimulateHack,
  onOpenFullAudit,
}: LatestAlertCardProps) {
  const [copied, setCopied] = useState(false);

  const isThisVerified =
    alerta && verification.alertaId === alerta.id ? verification : null;
  const isCorrupted = isThisVerified?.status === 'corrupted';
  const isIntact = isThisVerified?.status === 'intact';
  const isVerifying = isThisVerified?.status === 'verifying';

  const handleCopyHash = async () => {
    if (!alerta) return;
    try {
      await navigator.clipboard.writeText(alerta.hash_sha256);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={`soc-panel flex shrink-0 flex-col rounded-lg p-2.5 transition-all ${
        isCorrupted
          ? 'soc-glow-err border-red-500/70'
          : isIntact
            ? 'soc-glow-ok border-emerald-500/45'
            : ''
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-display text-[11px] font-bold tracking-[0.1em] text-gray-100">
          ÚLTIMA ALERTA DETECTADA (REAL-TIME)
        </span>
        {alerta && (
          <span className="font-mono-tech text-[9.5px] text-gray-400">
            {formatTimeAgo(alerta.created_at)}
          </span>
        )}
      </div>

      {!alerta ? (
        <div className="soc-well flex flex-col items-center justify-center rounded-md px-3 py-5 text-center">
          <ShieldAlert className="mb-1.5 h-6 w-6 text-amber-400/80" />
          <p className="font-display text-xs font-semibold text-gray-200">
            SIN EVIDENCIAS SELLADAS AÚN
          </p>
          <p className="mt-1 font-mono-tech text-[10px] text-gray-400">
            Pulsa &quot;CAPTURAR Y SELLAR EN BLOCKCHAIN&quot; para registrar la primera prueba en Solana Devnet.
          </p>
        </div>
      ) : (
        <>
          {/* Sub-tarjeta principal */}
          <div
            className={`rounded-md border p-2 ${
              isCorrupted
                ? 'border-red-500/80 bg-red-950/35'
                : 'border-red-500/35 bg-[#16121A]/85'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-red-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                INTRUSIÓN: {alerta.etiqueta.toUpperCase()} ({Math.round(alerta.confianza * 100)}%)
              </div>
              <button
                type="button"
                onClick={onOpenFullAudit}
                className="font-mono-tech text-[9.5px] text-amber-400 underline-offset-2 hover:underline"
              >
                VER DIAGRAMA ↗
              </button>
            </div>

            <div className="flex gap-2.5">
              {/* Miniatura con brackets rojos */}
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded border border-red-500/40 bg-black">
                <img
                  src={alerta.imagen_url}
                  alt={`Evidencia ${alerta.etiqueta}`}
                  className={`h-full w-full object-cover ${
                    isCorrupted ? 'contrast-150 hue-rotate-180' : ''
                  }`}
                />
                <span className="pointer-events-none absolute top-1 left-1 h-2.5 w-2.5 border-t-2 border-l-2 border-red-500" />
                <span className="pointer-events-none absolute top-1 right-1 h-2.5 w-2.5 border-t-2 border-r-2 border-red-500" />
                <span className="pointer-events-none absolute bottom-1 left-1 h-2.5 w-2.5 border-b-2 border-l-2 border-red-500" />
                <span className="pointer-events-none absolute right-1 bottom-1 h-2.5 w-2.5 border-r-2 border-b-2 border-red-500" />
              </div>

              {/* Metadatos criptográficos */}
              <div className="flex min-w-0 flex-1 flex-col justify-between font-mono-tech text-[10px]">
                <div>
                  <div className="text-[9px] text-gray-400">SHA-256:</div>
                  <div className="flex items-center gap-1 text-gray-100">
                    <span className="truncate">{truncateHash(alerta.hash_sha256, 16, 8)}</span>
                    <button
                      type="button"
                      onClick={handleCopyHash}
                      className="rounded p-0.5 text-gray-400 hover:bg-white/10 hover:text-amber-300"
                      title="Copiar SHA-256 completo"
                    >
                      {copied ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-1">
                  <div className="text-[9px] text-gray-400">SOLANA DEVNET TX:</div>
                  <div className="truncate text-cyan-300">
                    {truncateHash(alerta.tx_signature, 12, 8)}
                  </div>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <a
                    href={getSolanaExplorerUrl(alerta.tx_signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-0.5 font-display text-[9.5px] font-semibold tracking-wider text-white transition hover:bg-blue-500"
                  >
                    VER EN SOLANA EXPLORER
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    SELLADO ON-CHAIN
                  </span>
                </div>
              </div>
            </div>

            {/* Banner de veredicto criptográfico en vivo */}
            {isThisVerified && isThisVerified.status !== 'idle' && (
              <div
                className={`mt-2 rounded border px-2 py-1.5 font-mono-tech text-[10px] ${
                  isVerifying
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : isIntact
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : isCorrupted
                        ? 'border-red-500 bg-red-600/25 text-red-100'
                        : 'border-amber-500/50 bg-amber-950/40 text-amber-200'
                }`}
              >
                {isVerifying && (
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="h-2 w-2 animate-ping rounded-full bg-amber-400" />
                    AUDITANDO SHA-256 CONTRA MEMO EN SOLANA DEVNET...
                  </div>
                )}
                {isIntact && (
                  <div className="flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                    ✓ INTACTO — VERIFICADO EN SOLANA (SLOT #{isThisVerified.slot})
                  </div>
                )}
                {isCorrupted && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-red-200">
                      <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                      ✕ EVIDENCIA CORRUPTA — NO COINCIDE CON BLOCKCHAIN
                    </div>
                    <div className="grid grid-cols-1 gap-0.5 text-[9px]">
                      <div className="truncate text-red-300">
                        LOCAL (1B MUTADO): {truncateHash(isThisVerified.localSha256 || '', 18, 10)}
                      </div>
                      <div className="truncate text-emerald-300">
                        MEMO EN SOLANA:   {truncateHash(isThisVerified.onChainSha256 || '', 18, 10)}
                      </div>
                    </div>
                  </div>
                )}
                {isThisVerified.status === 'error' && (
                  <div>{isThisVerified.errorMessage}</div>
                )}
              </div>
            )}
          </div>

          {/* Botonera doble de verificación y simulación de hackeo */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isVerifying}
              onClick={() => onVerify(alerta)}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-emerald-500/60 bg-emerald-500/18 px-2 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-emerald-300 transition hover:bg-emerald-500 hover:text-black disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              VERIFICAR INTEGRIDAD
            </button>

            <button
              type="button"
              disabled={isVerifying}
              onClick={() => onSimulateHack(alerta)}
              className="inline-flex items-center justify-center gap-1.5 rounded border border-red-500/60 bg-red-500/18 px-2 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-red-300 transition hover:bg-red-500 hover:text-white disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              SIMULAR HACKEO
            </button>
          </div>
        </>
      )}
    </div>
  );
}
