import { useEffect, useState } from 'react';
import type { TabId } from '../types/vericam';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  supabaseConnected: boolean;
  solanaOnline: boolean;
  fps: number;
  alertsCount: number;
}

const TAB_TITLES: Record<TabId, string> = {
  monitor: 'SISTEMA DE MONITOREO Y CADENA DE CUSTODIA EN VIVO',
  audit: 'MÓDULO DE AUDITORÍA DE INTEGRIDAD CRIPTOGRÁFICA',
  history: 'HISTORIAL FORENSE DE EVIDENCIAS SELLADAS',
  calibrate: 'CALIBRACIÓN DE PERÍMETRO TRIPWIRE E IA LOCAL',
  config: 'CONFIGURACIÓN Y DIAGNÓSTICO DEL NODO SOC',
};

const TABS: { id: TabId; label: string }[] = [
  { id: 'monitor', label: 'MONITOR EN VIVO' },
  { id: 'audit', label: 'AUDITORÍA BLOCKCHAIN' },
  { id: 'history', label: 'HISTORIAL' },
  { id: 'calibrate', label: 'CALIBRAR ZONA' },
  { id: 'config', label: 'CONFIGURACIÓN' },
];

function formatSocClock(d: Date): string {
  const yyyy = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${yyyy}-${mo}-${dd} ${hh}:${mi}:${ss}.${ms}`;
}

export function TopBar({
  activeTab,
  onSelectTab,
  supabaseConnected,
  solanaOnline,
  fps,
  alertsCount,
}: TopBarProps) {
  const [clock, setClock] = useState(() => formatSocClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatSocClock(new Date()));
    }, 73);
    return () => window.clearInterval(id);
  }, []);

  return (
    <header className="w-full shrink-0 border-b border-white/10 bg-[#0B0E14]/95 px-3 pt-2 lg:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Izquierda: Marca VeriCam-EC */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 shadow-[0_0_16px_rgba(245,158,11,0.18)]">
            <svg
              viewBox="0 0 40 40"
              className="h-7 w-7"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M20 3L6 8.5V19.5C6 28.4 11.9 35.4 20 38C28.1 35.4 34 28.4 34 19.5V8.5L20 3Z"
                stroke="#F59E0B"
                strokeWidth="2.2"
                fill="rgba(245,158,11,0.12)"
              />
              <path
                d="M12 16.5L23 13.5L26.5 19.5L15.5 22.5L12 16.5Z"
                fill="#F59E0B"
              />
              <circle cx="26.5" cy="24" r="2.8" stroke="#F59E0B" strokeWidth="1.8" />
              <path d="M16 22.5L13 26.5H19" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <div className="leading-none">
            <div className="font-display text-lg font-bold tracking-[0.12em] text-amber-400 sm:text-xl">
              VERICAM-EC
            </div>
            <div className="mt-0.5 font-mono-tech text-[9px] tracking-[0.08em] text-gray-400">
              IA LOCAL + CADENA DE CUSTODIA INMUTABLE
              <span className="hidden sm:inline"> // ECUADOR SECURITY OPERATIONS</span>
            </div>
          </div>
        </div>

        {/* Centro: Título dinámico + Barra trapezoidal de 5 pestañas */}
        <div className="order-3 flex w-full flex-col items-center lg:order-2 lg:w-auto lg:flex-1">
          <div className="hidden items-center gap-3 pb-1.5 lg:flex">
            <span className="h-[1px] w-12 bg-gradient-to-r from-transparent to-amber-500/60" />
            <h1 className="font-display text-xs font-semibold tracking-[0.14em] text-gray-100 xl:text-sm">
              {TAB_TITLES[activeTab]}
            </h1>
            <span className="h-[1px] w-12 bg-gradient-to-l from-transparent to-amber-500/60" />
          </div>

          <nav
            aria-label="Navegación SOC"
            className="soc-tab-shell flex w-full items-center justify-center overflow-x-auto border-x border-t border-white/10 bg-[#11151E]/95 px-2 sm:w-auto sm:px-4"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`relative whitespace-nowrap px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-[0.09em] transition-colors sm:px-3.5 sm:text-[11px] ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                >
                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-amber-500/70">[</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_#F59E0B]" />
                      <span>{tab.label}</span>
                      <span className="text-amber-500/70">]</span>
                    </span>
                  ) : (
                    tab.label
                  )}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-400 shadow-[0_0_10px_#F59E0B]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Derecha: Bloque de Telemetría del Nodo */}
        <div className="order-2 shrink-0 text-right font-mono-tech text-[10px] leading-[1.35] lg:order-3">
          <div className="font-semibold text-amber-400">
            [● LIVE NODO ECUADOR]
          </div>
          <div className="text-gray-400">
            SUPABASE:{' '}
            <span className={supabaseConnected ? 'font-semibold text-emerald-400' : 'text-amber-400'}>
              {supabaseConnected ? 'CONECTADO' : 'SINCRONIZANDO'}
            </span>
          </div>
          <div className="text-gray-400">
            SOLANA DEVNET:{' '}
            <span className={solanaOnline ? 'font-semibold text-emerald-400' : 'text-amber-400'}>
              {solanaOnline ? 'ONLINE' : 'CHECK...'}
            </span>
          </div>
          <div className="hidden text-gray-400 sm:block">
            IA LOCAL:{' '}
            <span className="font-semibold text-emerald-400">{fps} FPS</span>
            {' · '}
            ALERTAS:{' '}
            <span className="font-semibold text-amber-400">{alertsCount}</span>
          </div>
          <div className="text-[9.5px] text-gray-500">{clock}</div>
        </div>
      </div>
    </header>
  );
}
