import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone, X, Zap } from 'lucide-react';
import { MEMO_PROGRAM_ID } from '../lib/solanaVerify';

interface FooterBarProps {
  supabaseConnected: boolean;
  onlineMonitors: number;
}

export function FooterBar({ supabaseConnected, onlineMonitors }: FooterBarProps) {
  const [showQrModal, setShowQrModal] = useState(false);
  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://vericam-ec.local';

  return (
    <>
      <footer className="relative z-20 flex w-full shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0B0E14]/95 px-3 py-1.5 font-mono-tech text-[10px] text-gray-400 lg:px-4">
        {/* Bloque 1: Supabase */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-emerald-400" />
          <span>
            SUPABASE STORAGE: BUCKET{' '}
            <span className="text-gray-200">&quot;EVIDENCIAS&quot;</span> (
            <span className={supabaseConnected ? 'text-emerald-400' : 'text-amber-400'}>
              {supabaseConnected ? 'OK' : 'INIT'}
            </span>
            ) <span className="text-gray-600">//</span> DB:{' '}
            <span className={supabaseConnected ? 'text-emerald-400' : 'text-amber-400'}>
              {supabaseConnected ? 'CONECTADA' : 'CONECTANDO'}
            </span>{' '}
            <span className="text-gray-600">//</span> REALTIME:{' '}
            <span className="font-semibold text-amber-300">
              ● {onlineMonitors} {onlineMonitors === 1 ? 'PERSONA' : 'PERSONAS'} MONITOREANDO AHORA
            </span>
          </span>
        </div>

        {/* Bloque 2: Solana */}
        <div className="hidden items-center gap-2 border-l border-white/10 pl-3 xl:flex">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
            <defs>
              <linearGradient id="solGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#00FFA3" />
                <stop offset="100%" stopColor="#DC1FFF" />
              </linearGradient>
            </defs>
            <path
              fill="url(#solGrad)"
              d="M4.5 16.5h13.2l2.1-2.4H6.6l-2.1 2.4zm0-9h13.2l2.1-2.4H6.6L4.5 7.5zm15.3 3.3H6.6l-2.1 2.4h13.2l2.1-2.4z"
            />
          </svg>
          <span>
            SOLANA DEVNET: MEMO PROGRAM (
            <span className="text-cyan-300">{MEMO_PROGRAM_ID}</span>)
          </span>
        </div>

        {/* Bloque 3: Acceso Móvil QR */}
        <button
          type="button"
          onClick={() => setShowQrModal((v) => !v)}
          className="flex items-center gap-2 rounded border border-white/10 bg-white/5 px-2 py-0.5 text-gray-200 transition hover:border-amber-500/50 hover:text-amber-300"
          title="Ampliar código QR para abrir VeriCam-EC en tu teléfono"
        >
          <Smartphone className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">ESCANEA PARA MONITOR MÓVIL</span>
          <span className="rounded bg-white p-0.5">
            <QRCodeSVG value={currentUrl} size={18} />
          </span>
        </button>
      </footer>

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="soc-panel relative flex max-w-xs flex-col items-center rounded-xl border-amber-500/40 p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="absolute top-3 right-3 rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white"
              aria-label="Cerrar QR"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="font-display text-sm font-bold tracking-wider text-amber-400">
              MONITOR MÓVIL VERICAM-EC
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Escanea desde tu teléfono para probar la IA local con tu cámara trasera y ver alertas Realtime al instante.
            </p>
            <div className="mt-4 rounded-xl bg-white p-3">
              <QRCodeSVG value={currentUrl} size={180} />
            </div>
            <div className="mt-3 max-w-full truncate font-mono-tech text-[10px] text-cyan-300">
              {currentUrl}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
