import type { TabId } from '../types/vericam';

interface SubBannerProps {
  activeTab: TabId;
}

const BANNER_COPY: Record<
  TabId,
  { text: string; variant: 'slate' | 'amber' }
> = {
  monitor: {
    text: '1. OBSERVA LA IA LOCAL EN ACCIÓN  →  2. PULSA "VERIFICAR INTEGRIDAD"  →  3. PULSA "SIMULAR ALTERACIÓN / HACKEO" PARA COMPROBAR CADENA DE CUSTODIA',
    variant: 'slate',
  },
  audit: {
    text: 'AUDITORÍA DE INTEGRIDAD EN TIEMPO REAL: COMPROBANDO CADENA DE CUSTODIA CRIPTOGRÁFICA ENTRE SUPABASE STORAGE Y SOLANA DEVNET',
    variant: 'amber',
  },
  calibrate: {
    text: 'HAZ CLIC Y ARRASTRA LOS VÉRTICES P1–P4 SOBRE EL VIDEO PARA CALIBRAR EL PERÍMETRO RESTRINGIDO (TRIPWIRE) EN VIVO',
    variant: 'amber',
  },
  history: {
    text: 'REGISTRO HISTÓRICO INMUTABLE: CADA CAPTURA ESTÁ INDEXADA EN SUPABASE REALTIME Y ANCLADA EN SOLANA DEVNET',
    variant: 'slate',
  },
  config: {
    text: 'DIAGNÓSTICO DEL NODO EDGE: MODELO TFLITE LOCAL, WASM SIN CDN, SUPABASE EDGE FUNCTION Y RPC DE SOLANA DEVNET',
    variant: 'slate',
  },
};

export function SubBanner({ activeTab }: SubBannerProps) {
  const { text, variant } = BANNER_COPY[activeTab];

  return (
    <div
      className={`w-full shrink-0 border-b px-3 py-1 text-center font-mono-tech text-[10px] tracking-[0.06em] sm:text-[11px] ${
        variant === 'amber'
          ? 'border-amber-500/35 bg-amber-500/12 text-amber-200'
          : 'border-blue-500/25 bg-[#152238]/85 text-blue-100/90'
      }`}
    >
      {text}
    </div>
  );
}
