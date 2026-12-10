import { Check, X } from 'lucide-react';
import type { DetectorDelegate } from '../lib/mediapipe';
import type { EdgeHealthStatus } from '../lib/supabase';
import type { NodeSettings, TelemetryEntry } from '../types/vericam';
import { TelemetryTerminal } from './TelemetryTerminal';

interface CalibrationPanelProps {
  settings: NodeSettings;
  delegate: DetectorDelegate | 'INIT';
  supabaseConnected: boolean;
  edgeHealth: EdgeHealthStatus | null;
  calibrationLogs: TelemetryEntry[];
  onChangeSettings: (patch: Partial<NodeSettings>) => void;
  onSaveZone: () => void;
  onResetPolygon: () => void;
}

export function CalibrationPanel({
  settings,
  delegate,
  supabaseConnected,
  edgeHealth,
  calibrationLogs,
  onChangeSettings,
  onSaveZone,
  onResetPolygon,
}: CalibrationPanelProps) {
  const confidencePct = Math.round(settings.confidenceThreshold * 100);

  return (
    <aside className="flex min-h-0 flex-col gap-3">
      {/* Tarjeta 1: Configuración de Detección IA Local */}
      <div className="soc-panel flex shrink-0 flex-col rounded-lg p-3">
        <div className="mb-2 border-b border-white/10 pb-1 font-display text-xs font-bold tracking-[0.1em] text-gray-100">
          CONFIGURACIÓN DE DETECCIÓN IA LOCAL
        </div>

        {/* Sliders tácticos */}
        <div className="space-y-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
              <span className="text-gray-300">
                UMBRAL DE CONFIANZA IA ({confidencePct}%)
              </span>
              <span className="font-bold text-amber-400">{confidencePct}%</span>
            </div>
            <input
              type="range"
              min={35}
              max={95}
              step={5}
              value={confidencePct}
              onChange={(e) =>
                onChangeSettings({
                  confidenceThreshold: Number(e.target.value) / 100,
                })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-blue-500"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
              <span className="text-gray-300">
                COOLDOWN DE SELLADO ON-CHAIN ({settings.cooldownSeconds}s)
              </span>
              <span className="font-bold text-amber-400">
                {settings.cooldownSeconds}s
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={settings.cooldownSeconds}
              onChange={(e) =>
                onChangeSettings({
                  cooldownSeconds: Number(e.target.value),
                })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-blue-500"
            />
          </div>
        </div>

        {/* Toggles tipo switch azul */}
        <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5">
          {[
            {
              key: 'autoSealOnce' as const,
              label: 'AUTO-SELLAR EN SOLANA DEVNET (1x SESIÓN)',
              value: settings.autoSealOnce,
            },
            {
              key: 'nightFilter' as const,
              label: 'FILTRO VISUAL NOCTURNO CCTV + SCANLINES',
              value: settings.nightFilter,
            },
            {
              key: 'soundAlert' as const,
              label: 'ALERTA SONORA WEB AUDIO',
              value: settings.soundAlert,
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-2 font-mono-tech text-[10px] text-gray-200"
            >
              <span>{item.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={item.value}
                onClick={() => onChangeSettings({ [item.key]: !item.value })}
                className={`relative h-4 w-8 rounded-full transition-colors ${
                  item.value ? 'bg-blue-600' : 'bg-gray-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white transition-transform ${
                    item.value ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>
          ))}
        </div>

        {/* Checkboxes de clases detectadas */}
        <div className="mt-2.5 flex flex-wrap gap-3 border-t border-white/10 pt-2 font-mono-tech text-[10px]">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-emerald-300">
            <input
              type="checkbox"
              checked={settings.detectPerson}
              onChange={(e) => onChangeSettings({ detectPerson: e.target.checked })}
              className="accent-emerald-500"
            />
            Persona (Person)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-cyan-300">
            <input
              type="checkbox"
              checked={settings.detectSuspiciousObjects}
              onChange={(e) =>
                onChangeSettings({ detectSuspiciousObjects: e.target.checked })
              }
              className="accent-blue-500"
            />
            Objeto Sospechoso (Mochila/Celular)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-gray-300">
            <input
              type="checkbox"
              checked={settings.detectVehicles}
              onChange={(e) => onChangeSettings({ detectVehicles: e.target.checked })}
              className="accent-amber-500"
            />
            Vehículo / Moto
          </label>
        </div>

        {/* Bloque Estado de Integración & Red */}
        <div className="soc-well mt-2.5 rounded p-2 font-mono-tech text-[9.5px] leading-[1.5]">
          <div className="mb-1 font-display text-[10px] font-bold tracking-wider text-gray-200">
            ESTADO DE INTEGRACIÓN &amp; RED
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Supabase Storage Bucket:</span>
            <span className={supabaseConnected ? 'text-emerald-400' : 'text-amber-400'}>
              evidencias ({supabaseConnected ? 'CONECTADO - LISTO' : 'VERIFICANDO'})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Solana Devnet Signer:</span>
            <span className="text-emerald-400">
              {edgeHealth?.balanceSol != null
                ? `Edge Fn (${edgeHealth.balanceSol} SOL - OK)`
                : edgeHealth?.configured
                  ? 'Edge Fn Configurada (OK)'
                  : 'Pendiente deploy Edge Fn'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Device Status:</span>
            <span className="text-amber-300">
              EfficientDet Lite0 ({delegate === 'GPU' ? 'GPU EDGE' : delegate === 'CPU' ? 'CPU FALLBACK' : 'INIT'})
            </span>
          </div>
        </div>

        {/* Botones de confirmación */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveZone}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-emerald-500/70 bg-emerald-500/20 px-2.5 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-emerald-300 transition hover:bg-emerald-500 hover:text-black"
          >
            <Check className="h-3.5 w-3.5" />
            GUARDAR ZONA Y APLICAR
          </button>
          <button
            type="button"
            onClick={onResetPolygon}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-red-500/60 bg-red-500/18 px-2.5 py-1.5 font-display text-[10.5px] font-bold tracking-wider text-red-300 transition hover:bg-red-500 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            LIMPIAR PERÍMETRO
          </button>
        </div>
      </div>

      {/* Tarjeta 2: Consola de Calibración */}
      <TelemetryTerminal
        title="CONSOLA DE CALIBRACIÓN"
        entries={calibrationLogs}
        className="flex-1"
      />
    </aside>
  );
}
