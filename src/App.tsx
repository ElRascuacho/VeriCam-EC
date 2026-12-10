import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { SubBanner } from './components/SubBanner';
import { FooterBar } from './components/FooterBar';
import {
  CameraNodeCanvas,
  type CameraNodeHandle,
} from './components/CameraNodeCanvas';
import { LatestAlertCard } from './components/LatestAlertCard';
import { EvidenceHistoryCard } from './components/EvidenceHistoryCard';
import { TelemetryTerminal } from './components/TelemetryTerminal';
import { AuditBlockchainView } from './components/AuditBlockchainView';
import { CalibrationPanel } from './components/CalibrationPanel';
import { HistoryView } from './components/HistoryView';
import { ConfigView } from './components/ConfigView';
import { useTelemetry } from './hooks/useTelemetry';
import { useRealtimeAlerts } from './hooks/useRealtimeAlerts';
import { sha256Hex, truncateHash } from './lib/crypto';
import {
  fetchEdgeHealth,
  sealEvidenceViaEdgeFunction,
  type EdgeHealthStatus,
} from './lib/supabase';
import { checkSolanaHealth, verifyEvidenceOnChain } from './lib/solanaVerify';
import { playTacticalBeep } from './lib/audio';
import type { DetectorDelegate } from './lib/mediapipe';
import {
  DEFAULT_NODE_SETTINGS,
  DEFAULT_POLYGON,
  type AlertaRecord,
  type CameraSource,
  type FacingMode,
  type NodeSettings,
  type TabId,
  type VerificationResult,
  type ZonePolygon,
} from './types/vericam';

const SETTINGS_STORAGE_KEY = 'vericam_ec_node_settings_v1';

const INITIAL_VERIFICATION: VerificationResult = {
  status: 'idle',
  alertaId: null,
  localSha256: null,
  onChainSha256: null,
  txSignature: null,
  blockHeight: null,
  slot: null,
  blockTime: null,
  feeLamports: null,
  rawMemo: null,
  tampered: false,
  tamperedByteOffset: null,
  errorMessage: null,
  verifiedAt: null,
};

function loadInitialSettings(): NodeSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_NODE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<NodeSettings>;
    return {
      ...DEFAULT_NODE_SETTINGS,
      ...parsed,
      polygon:
        Array.isArray(parsed.polygon) && parsed.polygon.length === 4
          ? (parsed.polygon as ZonePolygon)
          : DEFAULT_POLYGON,
    };
  } catch {
    return DEFAULT_NODE_SETTINGS;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('monitor');
  const [source, setSource] = useState<CameraSource>('simulation');
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [monitoringActive, setMonitoringActive] = useState(true);
  const [settings, setSettings] = useState<NodeSettings>(loadInitialSettings);

  const [fps, setFps] = useState(0);
  const [delegate, setDelegate] = useState<DetectorDelegate | 'INIT'>('INIT');
  const [solanaOnline, setSolanaOnline] = useState(false);
  const [edgeHealth, setEdgeHealth] = useState<EdgeHealthStatus | null>(null);

  const [selectedAlerta, setSelectedAlerta] = useState<AlertaRecord | null>(null);
  const [verification, setVerification] =
    useState<VerificationResult>(INITIAL_VERIFICATION);
  const [sealing, setSealing] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const cameraRef = useRef<CameraNodeHandle>(null);
  const autoVerifiedInitialRef = useRef(false);

  const { entries: telemetry, log } = useTelemetry(90);

  const handleIncomingRealtimeAlert = useCallback((alerta: AlertaRecord) => {
    setSelectedAlerta(alerta);
    setVerification(INITIAL_VERIFICATION);
  }, []);

  const {
    alertas,
    supabaseConnected,
    onlineMonitors,
    prependAlerta,
  } = useRealtimeAlerts({
    onLog: log,
    onNewAlert: handleIncomingRealtimeAlert,
  });

  // Check Solana RPC + Edge Function health without blocking first paint
  const refreshNetworkHealth = useCallback(async () => {
    const [sol, edge] = await Promise.all([
      checkSolanaHealth(),
      fetchEdgeHealth(),
    ]);
    setSolanaOnline(sol.online);
    setEdgeHealth(edge);
    if (sol.online) {
      log('SOLANA', `Devnet RPC en línea (Slot #${sol.slot}) ✓`, 'ok');
    } else {
      log('SOLANA', 'RPC de Solana Devnet lento o sin respuesta temporal.', 'warn');
    }
  }, [log]);

  useEffect(() => {
    void refreshNetworkHealth();
  }, [refreshNetworkHealth]);

  // Cooldown timer for antispam sealing
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const id = window.setTimeout(() => {
      setCooldownLeft((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [cooldownLeft]);

  // Run trustless on-chain verification (intact or simulated 1-byte tamper)
  const runVerification = useCallback(
    async (alerta: AlertaRecord, simulateTamper = false) => {
      setSelectedAlerta(alerta);
      setVerification({
        ...INITIAL_VERIFICATION,
        status: 'verifying',
        alertaId: alerta.id,
        txSignature: alerta.tx_signature,
        tampered: simulateTamper,
      });

      const result = await verifyEvidenceOnChain(alerta, {
        simulateTamper,
        onStep: (tag, msg, tone) => log(tag, msg, tone),
      });

      setVerification(result);
      if (result.status === 'corrupted' && settings.soundAlert) {
        playTacticalBeep('corrupted');
      }
    },
    [log, settings.soundAlert],
  );

  // Zero-Second WOW: select latest alert and auto-verify once on initial load
  useEffect(() => {
    if (alertas.length === 0) return;
    if (!selectedAlerta) {
      setSelectedAlerta(alertas[0]);
    }
    if (!autoVerifiedInitialRef.current) {
      autoVerifiedInitialRef.current = true;
      void runVerification(alertas[0], false);
    }
  }, [alertas, selectedAlerta, runVerification]);

  // Capture composite JPEG -> local SHA-256 -> Supabase Edge Function (Storage + Solana Memo + DB)
  const handleCaptureAndSeal = useCallback(
    async (isManual = true) => {
      if (sealing || (isManual && cooldownLeft > 0)) return;
      if (!cameraRef.current) return;

      setSealing(true);
      try {
        log('EDGE-AI', 'Capturando frame forense con HUD táctico quemado...', 'info');
        const captured = await cameraRef.current.captureFrame();
        if (!captured) {
          throw new Error('El video aún no está listo para captura.');
        }

        const buffer = await captured.blob.arrayBuffer();
        const hashSha256 = await sha256Hex(buffer);
        log(
          'CRYPTO',
          `SHA-256 generado en cliente: ${truncateHash(hashSha256, 16, 8)}`,
          'info',
        );

        log(
          'SOLANA',
          'Enviando evidencia a Edge Function (Storage + Firma Memo Solana Devnet)...',
          'info',
        );
        const sealed = await sealEvidenceViaEdgeFunction({
          blob: captured.blob,
          hashSha256,
          etiqueta: captured.etiqueta,
          confianza: captured.confianza,
        });

        prependAlerta(sealed.alerta);
        setSelectedAlerta(sealed.alerta);
        setCooldownLeft(settings.cooldownSeconds);
        log(
          'SOLANA',
          `Sellado on-chain confirmado: ${truncateHash(sealed.tx_signature, 12, 8)} ✓`,
          'ok',
        );
        if (settings.soundAlert) {
          playTacticalBeep('sealed');
        }
        // Auto-audit newly sealed evidence after brief slot confirmation
        window.setTimeout(() => {
          void runVerification(sealed.alerta, false);
        }, 1200);
      } catch (err) {
        log(
          'SOLANA',
          `No se pudo completar sellado: ${err instanceof Error ? err.message : String(err)}`,
          'error',
        );
      } finally {
        setSealing(false);
      }
    },
    [
      cooldownLeft,
      log,
      prependAlerta,
      runVerification,
      sealing,
      settings.cooldownSeconds,
      settings.soundAlert,
    ],
  );

  const handleChangeSettings = useCallback((patch: Partial<NodeSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const handleUpdatePolygon = useCallback((polygon: ZonePolygon) => {
    setSettings((prev) => ({ ...prev, polygon }));
  }, []);

  const handleSaveZone = useCallback(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    log('CALIB', 'Área de seguridad y parámetros IA guardados en localStorage ✓', 'ok');
    setActiveTab('monitor');
  }, [log, settings]);

  const handleResetPolygon = useCallback(() => {
    handleChangeSettings({ polygon: DEFAULT_POLYGON });
    log('CALIB', 'Perímetro restablecido a coordenadas predeterminadas.', 'info');
  }, [handleChangeSettings, log]);

  const handleResetDefaults = useCallback(() => {
    setSettings(DEFAULT_NODE_SETTINGS);
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // ignore
    }
    log('CALIB', 'Preferencias del nodo restablecidas a valores de fábrica.', 'warn');
  }, [log]);

  const handleChangeSource = useCallback(
    (nextSource: CameraSource) => {
      setSource(nextSource);
      if (nextSource === 'webcam') {
        handleChangeSettings({ autoSealOnce: true });
      }
    },
    [handleChangeSettings],
  );

  const handleMetricsUpdate = useCallback(
    (metrics: {
      fps: number;
      latencyMs: number;
      delegate: DetectorDelegate | 'INIT';
      intrusionActive: boolean;
    }) => {
      setFps(metrics.fps);
      setDelegate(metrics.delegate);
    },
    [],
  );

  const calibrationLogs = useMemo(
    () =>
      telemetry.filter(
        (t) => t.tag === 'CALIB' || t.tag === 'EDGE-AI' || t.tag === 'SUPABASE',
      ),
    [telemetry],
  );

  const auditLogs = useMemo(
    () =>
      telemetry.filter(
        (t) => t.tag === 'CRYPTO' || t.tag === 'SOLANA' || t.tag === 'SUPABASE',
      ),
    [telemetry],
  );

  const showCameraWorkspace = activeTab === 'monitor' || activeTab === 'calibrate';

  return (
    <div className="flex min-h-screen flex-col bg-[#090B10] text-[#F3F4F6] lg:h-screen lg:overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        supabaseConnected={supabaseConnected}
        solanaOnline={solanaOnline}
        fps={fps}
        alertsCount={alertas.length}
      />

      <SubBanner activeTab={activeTab} />

      <main className="flex min-h-0 flex-1 flex-col p-2.5 lg:overflow-hidden lg:p-3">
        {/* Camera + Right Panel Workspace (keeps video + MediaPipe alive across tabs) */}
        <div
          className={`min-h-0 flex-1 gap-3 ${
            showCameraWorkspace
              ? activeTab === 'monitor'
                ? 'grid grid-cols-1 lg:grid-cols-[62%_38%]'
                : 'grid grid-cols-1 lg:grid-cols-[58%_42%]'
              : 'hidden'
          }`}
        >
          <CameraNodeCanvas
            ref={cameraRef}
            mode={activeTab === 'calibrate' ? 'calibrate' : 'monitor'}
            source={source}
            facingMode={facingMode}
            monitoringActive={monitoringActive}
            settings={settings}
            sealing={sealing}
            cooldownLeft={cooldownLeft}
            onChangeSource={handleChangeSource}
            onToggleFacingMode={() =>
              setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
            }
            onToggleMonitoring={() => setMonitoringActive((v) => !v)}
            onUpdatePolygon={handleUpdatePolygon}
            onCaptureAndSeal={handleCaptureAndSeal}
            onGoToCalibrate={() => setActiveTab('calibrate')}
            onGoToConfig={() => setActiveTab('config')}
            onResetPolygon={handleResetPolygon}
            onSaveZone={handleSaveZone}
            onMetricsUpdate={handleMetricsUpdate}
            onLog={log}
          />

          {activeTab === 'monitor' ? (
            <aside className="flex min-h-0 flex-col gap-2.5">
              <LatestAlertCard
                alerta={selectedAlerta}
                verification={verification}
                onVerify={(a) => void runVerification(a, false)}
                onSimulateHack={(a) => void runVerification(a, true)}
                onOpenFullAudit={() => setActiveTab('audit')}
              />
              <EvidenceHistoryCard
                alertas={alertas}
                selectedId={selectedAlerta?.id ?? null}
                onSelect={(a) => {
                  setSelectedAlerta(a);
                  setVerification(INITIAL_VERIFICATION);
                  void runVerification(a, false);
                }}
                onOpenFullHistory={() => setActiveTab('history')}
              />
              <TelemetryTerminal entries={telemetry} className="h-32 shrink-0 lg:h-36" />
            </aside>
          ) : (
            <CalibrationPanel
              settings={settings}
              delegate={delegate}
              supabaseConnected={supabaseConnected}
              edgeHealth={edgeHealth}
              calibrationLogs={calibrationLogs}
              onChangeSettings={handleChangeSettings}
              onSaveZone={handleSaveZone}
              onResetPolygon={handleResetPolygon}
            />
          )}
        </div>

        {/* Vista 2: Auditoría Blockchain */}
        {activeTab === 'audit' && (
          <AuditBlockchainView
            alertas={alertas}
            selectedAlerta={selectedAlerta}
            verification={verification}
            auditLogs={auditLogs}
            onSelectAlerta={(a) => void runVerification(a, false)}
            onVerify={(a) => void runVerification(a, false)}
            onSimulateHack={(a) => void runVerification(a, true)}
          />
        )}

        {/* Vista 4: Historial Completo */}
        {activeTab === 'history' && (
          <HistoryView
            alertas={alertas}
            onAuditAlerta={(a) => {
              setActiveTab('audit');
              void runVerification(a, false);
            }}
          />
        )}

        {/* Vista 5: Configuración y Diagnóstico */}
        {activeTab === 'config' && (
          <ConfigView
            settings={settings}
            facingMode={facingMode}
            delegate={delegate}
            supabaseConnected={supabaseConnected}
            solanaOnline={solanaOnline}
            edgeHealth={edgeHealth}
            onChangeSettings={handleChangeSettings}
            onToggleFacingMode={() =>
              setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
            }
            onResetDefaults={handleResetDefaults}
            onRunHealthRefresh={() => void refreshNetworkHealth()}
          />
        )}
      </main>

      <FooterBar
        supabaseConnected={supabaseConnected}
        onlineMonitors={onlineMonitors}
      />
    </div>
  );
}
