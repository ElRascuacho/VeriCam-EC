import { CheckCircle2, Cpu, Database, RefreshCw, RotateCcw, Shield, Video } from 'lucide-react';
import { DEFAULT_SOLANA_RPC, MEMO_PROGRAM_ID } from '../lib/solanaVerify';
import type { DetectorDelegate } from '../lib/mediapipe';
import type { EdgeHealthStatus } from '../lib/supabase';
import type { FacingMode, NodeSettings } from '../types/vericam';

interface ConfigViewProps {
  settings: NodeSettings;
  facingMode: FacingMode;
  delegate: DetectorDelegate | 'INIT';
  supabaseConnected: boolean;
  solanaOnline: boolean;
  edgeHealth: EdgeHealthStatus | null;
  onChangeSettings: (patch: Partial<NodeSettings>) => void;
  onToggleFacingMode: () => void;
  onResetDefaults: () => void;
  onRunHealthRefresh: () => void;
}

export function ConfigView({
  settings,
  facingMode,
  delegate,
  supabaseConnected,
  solanaOnline,
  edgeHealth,
  onChangeSettings,
  onToggleFacingMode,
  onResetDefaults,
  onRunHealthRefresh,
}: ConfigViewProps) {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
      {/* Columna Izquierda: Identidad del Nodo y Preferencias */}
      <section className="soc-panel flex flex-col justify-between rounded-lg p-3.5">
        <div className="space-y-3">
          <div className="border-b border-white/10 pb-2 font-display text-xs font-bold tracking-[0.1em] text-amber-400 sm:text-sm">
            IDENTIDAD DEL NODO &amp; CÁMARA LOCAL
          </div>

          <div>
            <label className="mb-1 block font-mono-tech text-[10px] text-gray-400">
              NOMBRE DEL NODO DE VIGILANCIA
            </label>
            <input
              type="text"
              value={settings.nodeName}
              onChange={(e) => onChangeSettings({ nodeName: e.target.value })}
              className="soc-well w-full rounded px-3 py-2 font-mono-tech text-xs text-gray-100 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div className="soc-well flex items-center justify-between rounded p-3">
            <div className="flex items-center gap-2.5">
              <Video className="h-4 w-4 text-cyan-400" />
              <div>
                <div className="font-display text-xs font-semibold text-gray-100">
                  LENTE ACTIVO EN MÓVILES / WEBCAM
                </div>
                <div className="font-mono-tech text-[10px] text-gray-400">
                  facingMode actual:{' '}
                  <span className="text-cyan-300">
                    {facingMode === 'environment' ? 'TRASERA (environment)' : 'FRONTAL (user)'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleFacingMode}
              className="rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-1 font-display text-[10.5px] font-bold text-cyan-200 hover:bg-cyan-500 hover:text-black"
            >
              CAMBIAR LENTE
            </button>
          </div>

          <div className="soc-well space-y-2 rounded p-3 font-mono-tech text-[10.5px]">
            <div className="flex items-center gap-2 font-display text-xs font-bold text-gray-200">
              <Shield className="h-4 w-4 text-emerald-400" />
              MODELO DE SEGURIDAD Y CUSTODIA
            </div>
            <p className="leading-relaxed text-gray-400">
              • Inferencia IA 100% local en WebAssembly (`/wasm`) + modelo `/models/efficientdet_lite0.tflite`.
            </p>
            <p className="leading-relaxed text-gray-400">
              • La clave privada de Solana Devnet (`SOLANA_SECRET_KEY`) reside únicamente en Supabase Edge Function (`seal-evidence`), nunca en el navegador.
            </p>
            <p className="leading-relaxed text-gray-400">
              • La verificación de integridad (`SHA-256` vs Memo on-chain) se ejecuta directamente en el navegador del auditor sin confiar en intermediarios.
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 rounded border border-red-500/50 bg-red-500/15 px-3 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-red-300 hover:bg-red-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RESTABLECER PREFERENCIAS LOCALES
          </button>

          <button
            type="button"
            onClick={onRunHealthRefresh}
            className="inline-flex items-center gap-1.5 rounded border border-blue-500/60 bg-blue-600 px-3 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-white hover:bg-blue-500"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            RE-EVALUAR SERVICIOS
          </button>
        </div>
      </section>

      {/* Columna Derecha: Diagnóstico Técnico de Servicios */}
      <section className="soc-panel flex flex-col gap-3 rounded-lg p-3.5">
        <div className="border-b border-white/10 pb-2 font-display text-xs font-bold tracking-[0.1em] text-amber-400 sm:text-sm">
          DIAGNÓSTICO DE INFRAESTRUCTURA (5 SERVICIOS SUPABASE + SOLANA)
        </div>

        <div className="grid grid-cols-1 gap-2.5 font-mono-tech text-[10.5px]">
          <div className="soc-well rounded p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-gray-100">
                <Cpu className="h-4 w-4 text-amber-400" />
                MOTOR EDGE AI (MEDIAPIPE)
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {delegate === 'INIT' ? 'INICIANDO' : delegate}
              </span>
            </div>
            <div className="text-gray-400">Modelo: /models/efficientdet_lite0.tflite</div>
            <div className="text-gray-400">WASM Runtime: /wasm (100% local, cero CDN)</div>
          </div>

          <div className="soc-well rounded p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-gray-100">
                <Database className="h-4 w-4 text-emerald-400" />
                SUPABASE STACK (DB + STORAGE + REALTIME + EDGE FN)
              </span>
              <span className={supabaseConnected ? 'text-emerald-400' : 'text-amber-400'}>
                {supabaseConnected ? 'CONECTADO' : 'PENDIENTE .ENV'}
              </span>
            </div>
            <div className="text-gray-400">
              Edge Function `seal-evidence`:{' '}
              <span className={edgeHealth?.configured ? 'text-emerald-300' : 'text-amber-300'}>
                {edgeHealth?.configured ? 'ACTIVA Y FIRMANDO' : 'VERIFICAR DEPLOY / SECRETS'}
              </span>
            </div>
            {edgeHealth?.walletPubkey && (
              <div className="mt-0.5 truncate text-gray-400">
                Signer Devnet: <span className="text-cyan-300">{edgeHealth.walletPubkey}</span> (
                {edgeHealth.balanceSol ?? '?'} SOL)
              </div>
            )}
          </div>

          <div className="soc-well rounded p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-display text-xs font-bold text-gray-100">
                SOLANA DEVNET RPC (LECTURA TRUSTLESS)
              </span>
              <span className={solanaOnline ? 'text-emerald-400' : 'text-amber-400'}>
                {solanaOnline ? 'ONLINE' : 'VERIFICANDO'}
              </span>
            </div>
            <div className="truncate text-gray-400">Endpoint: {DEFAULT_SOLANA_RPC}</div>
            <div className="truncate text-gray-400">Memo Program: {MEMO_PROGRAM_ID}</div>
          </div>
        </div>
      </section>
    </div>
  );
}
