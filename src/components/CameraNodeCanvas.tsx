import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Camera,
  Crosshair,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Video,
  Zap,
} from 'lucide-react';
import {
  getObjectDetector,
  isSuspiciousObjectLabel,
  isVehicleLabel,
  translateLabel,
  type DetectorDelegate,
} from '../lib/mediapipe';
import { isBboxInZone } from '../lib/geometry';
import { playTacticalBeep } from '../lib/audio';
import type {
  CameraSource,
  DetectedTarget,
  FacingMode,
  NodeSettings,
  TelemetryTag,
  ZonePolygon,
} from '../types/vericam';

export interface CapturedEvidence {
  blob: Blob;
  etiqueta: string;
  confianza: number;
}

export interface CameraNodeHandle {
  captureFrame: () => Promise<CapturedEvidence | null>;
}

interface CameraNodeCanvasProps {
  mode: 'monitor' | 'calibrate';
  source: CameraSource;
  facingMode: FacingMode;
  monitoringActive: boolean;
  settings: NodeSettings;
  sealing: boolean;
  cooldownLeft: number;
  onChangeSource: (src: CameraSource) => void;
  onToggleFacingMode: () => void;
  onToggleMonitoring: () => void;
  onUpdatePolygon: (polygon: ZonePolygon) => void;
  onCaptureAndSeal: (manual?: boolean) => void;
  onGoToCalibrate: () => void;
  onGoToConfig: () => void;
  onResetPolygon: () => void;
  onSaveZone: () => void;
  onMetricsUpdate: (metrics: {
    fps: number;
    latencyMs: number;
    delegate: DetectorDelegate | 'INIT';
    intrusionActive: boolean;
  }) => void;
  onLog: (
    tag: TelemetryTag,
    message: string,
    tone?: 'info' | 'ok' | 'warn' | 'error',
  ) => void;
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
  lineWidth = 2.5,
) {
  const arm = Math.min(len, w * 0.35, h * 0.35);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  // Top-right
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  // Bottom-left
  ctx.moveTo(x, y + h - arm);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + arm, y + h);
  // Bottom-right
  ctx.moveTo(x + w - arm, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - arm);
  ctx.stroke();
}

export const CameraNodeCanvas = forwardRef<CameraNodeHandle, CameraNodeCanvasProps>(
  function CameraNodeCanvas(
    {
      mode,
      source,
      facingMode,
      monitoringActive,
      settings,
      sealing,
      cooldownLeft,
      onChangeSource,
      onToggleFacingMode,
      onToggleMonitoring,
      onUpdatePolygon,
      onCaptureAndSeal,
      onGoToCalibrate,
      onGoToConfig,
      onResetPolygon,
      onSaveZone,
      onMetricsUpdate,
      onLog,
    },
    ref,
  ) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const detectionsRef = useRef<DetectedTarget[]>([]);
    const settingsRef = useRef(settings);
    const modeRef = useRef(mode);
    const monitoringRef = useRef(monitoringActive);
    const draggingVertexRef = useRef<number | null>(null);
    const autoSealedSessionRef = useRef<boolean>(
      typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem('vericam_autosealed') === '1',
    );

    const [delegate, setDelegate] = useState<DetectorDelegate | 'INIT'>('INIT');
    const [latencyMs, setLatencyMs] = useState(0);
    const [intrusionActive, setIntrusionActive] = useState(false);
    const [webcamError, setWebcamError] = useState<string | null>(null);

    settingsRef.current = settings;
    modeRef.current = mode;
    monitoringRef.current = monitoringActive;

    // Expose composite forensic capture (video + HUD overlay + UTC watermark)
    useImperativeHandle(
      ref,
      () => ({
        captureFrame: async () => {
          const video = videoRef.current;
          const hudCanvas = canvasRef.current;
          if (!video || video.readyState < 2) return null;

          const width = video.videoWidth || 854;
          const height = video.videoHeight || 480;
          const offscreen = document.createElement('canvas');
          offscreen.width = width;
          offscreen.height = height;
          const ctx = offscreen.getContext('2d');
          if (!ctx) return null;

          // 1. Frame de video (con filtro nocturno si está activo)
          if (settingsRef.current.nightFilter) {
            ctx.filter = 'contrast(1.15) saturate(0.45) brightness(0.92)';
          }
          ctx.drawImage(video, 0, 0, width, height);
          ctx.filter = 'none';

          // 2. Quemar HUD táctico actual (Zona Roja + L-brackets + etiquetas)
          if (hudCanvas && hudCanvas.width > 0 && hudCanvas.height > 0) {
            ctx.drawImage(hudCanvas, 0, 0, width, height);
          }

          // 3. Franja forense inferior UTC
          const primary =
            detectionsRef.current.find((d) => d.isPerson && d.inZone) ??
            detectionsRef.current.find((d) => d.isPerson) ??
            detectionsRef.current[0];

          const etiqueta = primary?.label ?? 'person';
          const confianza = primary?.score ?? 0.92;
          const barH = Math.max(24, Math.round(height * 0.055));

          ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
          ctx.fillRect(0, height - barH, width, barH);
          ctx.fillStyle = '#F59E0B';
          ctx.font = `600 ${Math.max(11, Math.round(barH * 0.48))}px "JetBrains Mono", monospace`;
          ctx.fillText(
            `VERICAM-EC // ${new Date().toISOString()} // TARGET: ${etiqueta.toUpperCase()} (${Math.round(
              confianza * 100,
            )}%)`,
            12,
            height - Math.round(barH * 0.32),
          );

          const blob = await new Promise<Blob | null>((resolve) =>
            offscreen.toBlob((b) => resolve(b), 'image/jpeg', 0.82),
          );
          if (!blob) return null;

          return { blob, etiqueta, confianza };
        },
      }),
      [],
    );

    // Manage Video Source (Simulation MP4 vs Webcam getUserMedia)
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      let cancelled = false;

      const stopWebcam = () => {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
      };

      if (source === 'simulation') {
        stopWebcam();
        setWebcamError(null);
        video.srcObject = null;
        if (!video.src.endsWith('/cctv_demo.mp4?v=2')) {
          video.src = '/cctv_demo.mp4?v=2';
        }
        video.loop = true;
        video.muted = true;
        void video.play().catch(() => {
          // Autoplay handled silently
        });
        return;
      }

      // User explicitly chose "PROBAR CON MI CÁMARA"
      const startWebcam = async () => {
        try {
          if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error('Tu navegador requiere HTTPS para acceder a la cámara.');
          }
          onLog(
            'CALIB',
            `Inicializando cámara web (${facingMode === 'environment' ? 'TRASERA' : 'FRONTAL'})...`,
            'info',
          );
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          stopWebcam();
          streamRef.current = stream;
          video.src = '';
          video.srcObject = stream;
          video.muted = true;
          await video.play();
          setWebcamError(null);
          onLog('CALIB', 'Cámara web inicializada correctamente en vivo.', 'ok');
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Permiso de cámara denegado o dispositivo no disponible.';
          setWebcamError(msg);
          onLog('EDGE-AI', `Cámara no disponible: ${msg}. Volviendo a simulación CCTV.`, 'warn');
          onChangeSource('simulation');
        }
      };

      void startWebcam();

      return () => {
        cancelled = true;
        stopWebcam();
      };
    }, [source, facingMode, onChangeSource, onLog]);

    // Initialize MediaPipe ObjectDetector (GPU -> CPU fallback) and run rAF HUD loop
    useEffect(() => {
      let active = true;
      let rafId = 0;
      let detectorInstance: Awaited<ReturnType<typeof getObjectDetector>> | null = null;
      let lastVideoTime = -1;
      let frameCount = 0;
      let fpsWindowStart = performance.now();
      let currentFps = 0;
      let lastIntrusionState = false;
      let lastIntrusionLogAt = 0;

      void getObjectDetector((msg, tone) => onLog('EDGE-AI', msg, tone))
        .then((inst) => {
          if (!active) return;
          detectorInstance = inst;
          setDelegate(inst.delegate);
        })
        .catch((err) => {
          if (!active) return;
          onLog(
            'EDGE-AI',
            `Error cargando detector MediaPipe: ${err instanceof Error ? err.message : String(err)}`,
            'error',
          );
        });

      const renderLoop = () => {
        if (!active) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video && canvas && video.readyState >= 2) {
          const rect = video.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = Math.max(320, Math.round(rect.width * dpr));
          const targetH = Math.max(180, Math.round(rect.height * dpr));

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            const cfg = settingsRef.current;
            const curMode = modeRef.current;

            // 1. Run MediaPipe inference when video advances & monitoring is active
            if (
              monitoringRef.current &&
              detectorInstance &&
              video.videoWidth > 0 &&
              video.videoHeight > 0 &&
              video.currentTime !== lastVideoTime
            ) {
              lastVideoTime = video.currentTime;
              const t0 = performance.now();
              try {
                const raw = detectorInstance.detector.detectForVideo(video, t0);
                const elapsed = Math.max(1, Math.round(performance.now() - t0));
                setLatencyMs(elapsed);

                const mapped: DetectedTarget[] = [];
                for (const det of raw.detections) {
                  const cat = det.categories[0];
                  if (!cat || !det.boundingBox) continue;
                  const label = (cat.categoryName || '').toLowerCase();
                  const score = cat.score ?? 0;
                  if (score < cfg.confidenceThreshold) continue;

                  const isPerson = label === 'person';
                  const isSuspicious = isSuspiciousObjectLabel(label);
                  const isVehicle = isVehicleLabel(label);

                  if (isPerson && !cfg.detectPerson) continue;
                  if (isSuspicious && !cfg.detectSuspiciousObjects) continue;
                  if (isVehicle && !cfg.detectVehicles) continue;
                  if (!isPerson && !isSuspicious && !isVehicle) continue;

                  const bbox = {
                    x: Math.max(0, det.boundingBox.originX / video.videoWidth),
                    y: Math.max(0, det.boundingBox.originY / video.videoHeight),
                    width: Math.min(1, det.boundingBox.width / video.videoWidth),
                    height: Math.min(1, det.boundingBox.height / video.videoHeight),
                  };

                  const inZone = isBboxInZone(bbox, cfg.polygon);
                  mapped.push({
                    label,
                    displayLabel: translateLabel(label),
                    score,
                    isPerson,
                    inZone,
                    bbox,
                  });
                }
                detectionsRef.current = mapped;
              } catch {
                // Ignore occasional frame timestamp jitter
              }
            }

            const targets = detectionsRef.current;
            const hasIntrusion = targets.some((t) => t.inZone);

            if (hasIntrusion !== lastIntrusionState) {
              lastIntrusionState = hasIntrusion;
              setIntrusionActive(hasIntrusion);
            }

            if (hasIntrusion) {
              const now = Date.now();
              if (cfg.soundAlert) {
                playTacticalBeep('intrusion');
              }
              if (now - lastIntrusionLogAt > 5000) {
                lastIntrusionLogAt = now;
                const lead = targets.find((t) => t.inZone);
                if (lead) {
                  onLog(
                    'EDGE-AI',
                    `Intrusión en Zona Restringida: ${lead.displayLabel} (${(
                      lead.score * 100
                    ).toFixed(1)}%)`,
                    'warn',
                  );
                }
              }

              // Auto-Centinela: máximo 1 sellado automático por sesión
              if (
                cfg.autoSealOnce &&
                !autoSealedSessionRef.current &&
                curMode === 'monitor'
              ) {
                autoSealedSessionRef.current = true;
                try {
                  sessionStorage.setItem('vericam_autosealed', '1');
                } catch {
                  // ignore storage errors
                }
                onLog(
                  'EDGE-AI',
                  'Auto-Centinela activado: disparando sellado automático único de sesión...',
                  'warn',
                );
                onCaptureAndSeal(false);
              }
            }

            // 2. Retícula perimetral sutil del visor SOC
            const pad = Math.round(w * 0.025);
            drawCornerBrackets(
              ctx,
              pad,
              pad,
              w - pad * 2,
              h - pad * 2,
              Math.round(w * 0.04),
              'rgba(243, 244, 246, 0.35)',
              Math.max(1.5, dpr),
            );

            // 3. Polígono de Zona Restringida (4 vértices)
            const polyPx = cfg.polygon.map((p) => ({ x: p.x * w, y: p.y * h }));
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(polyPx[0].x, polyPx[0].y);
            for (let i = 1; i < polyPx.length; i++) {
              ctx.lineTo(polyPx[i].x, polyPx[i].y);
            }
            ctx.closePath();
            ctx.fillStyle = hasIntrusion
              ? 'rgba(239, 68, 68, 0.30)'
              : 'rgba(239, 68, 68, 0.17)';
            ctx.fill();
            ctx.strokeStyle = hasIntrusion ? '#EF4444' : 'rgba(239, 68, 68, 0.85)';
            ctx.lineWidth = (hasIntrusion ? 3 : 2) * dpr;
            ctx.shadowColor = 'rgba(239, 68, 68, 0.7)';
            ctx.shadowBlur = hasIntrusion ? 14 * dpr : 6 * dpr;
            ctx.stroke();
            ctx.restore();

            // Etiqueta interior de la zona
            const cx = polyPx.reduce((acc, p) => acc + p.x, 0) / polyPx.length;
            const cy = polyPx.reduce((acc, p) => acc + p.y, 0) / polyPx.length;
            const zoneText =
              curMode === 'calibrate'
                ? 'ZONA RESTRINGIDA #1'
                : hasIntrusion
                  ? 'ZONA DE ALERTA ACTIVADA'
                  : 'ZONA RESTRINGIDA ACTIVA';
            ctx.font = `700 ${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
            const tw = ctx.measureText(zoneText).width;
            ctx.fillStyle = 'rgba(11, 14, 20, 0.78)';
            ctx.fillRect(cx - tw / 2 - 8 * dpr, cy - 10 * dpr, tw + 16 * dpr, 20 * dpr);
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
            ctx.lineWidth = 1 * dpr;
            ctx.strokeRect(cx - tw / 2 - 8 * dpr, cy - 10 * dpr, tw + 16 * dpr, 20 * dpr);
            ctx.fillStyle = '#F3F4F6';
            ctx.fillText(zoneText, cx - tw / 2, cy + 4 * dpr);

            // 4. Vértices arrastrables P1..P4 en modo Calibración
            if (curMode === 'calibrate') {
              polyPx.forEach((pt, idx) => {
                const r = 8 * dpr;
                ctx.save();
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r + 4 * dpr, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                ctx.fillStyle = '#F59E0B';
                ctx.fill();
                ctx.strokeStyle = '#FEF3C7';
                ctx.lineWidth = 2 * dpr;
                ctx.stroke();

                const coordLabel = `[P${idx + 1}: x=${Math.round(
                  cfg.polygon[idx].x * 1000,
                )}, y=${Math.round(cfg.polygon[idx].y * 1000)}]`;
                ctx.font = `600 ${Math.round(10 * dpr)}px "JetBrains Mono", monospace`;
                const lw = ctx.measureText(coordLabel).width;
                const lx = Math.min(Math.max(8 * dpr, pt.x - lw / 2), w - lw - 12 * dpr);
                const ly = pt.y > h * 0.5 ? pt.y + 22 * dpr : pt.y - 16 * dpr;
                ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
                ctx.fillRect(lx - 4 * dpr, ly - 11 * dpr, lw + 8 * dpr, 15 * dpr);
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
                ctx.lineWidth = 1 * dpr;
                ctx.strokeRect(lx - 4 * dpr, ly - 11 * dpr, lw + 8 * dpr, 15 * dpr);
                ctx.fillStyle = '#FDE68A';
                ctx.fillText(coordLabel, lx, ly);
                ctx.restore();
              });
            }

            // 5. Detecciones IA: esquinas tácticas en "L" + etiqueta
            for (const target of targets) {
              const bx = target.bbox.x * w;
              const by = target.bbox.y * h;
              const bw = target.bbox.width * w;
              const bh = target.bbox.height * h;

              const color = target.isPerson
                ? target.inZone
                  ? '#EF4444'
                  : '#F59E0B'
                : '#06B6D4';

              drawCornerBrackets(ctx, bx, by, bw, bh, 22 * dpr, color, 2.8 * dpr);

              const pct = (target.score * 100).toFixed(1);
              const badge = target.isPerson
                ? `TARGET: ${target.displayLabel} [${pct}%]`
                : `OBJ: ${target.displayLabel} [${pct}%]`;

              ctx.font = `700 ${Math.round(10.5 * dpr)}px "JetBrains Mono", monospace`;
              const bwText = ctx.measureText(badge).width;
              const labelX = Math.min(Math.max(pad, bx), w - bwText - pad - 12 * dpr);
              const labelY = Math.max(22 * dpr, by - 8 * dpr);

              ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
              ctx.fillRect(
                labelX - 4 * dpr,
                labelY - 13 * dpr,
                bwText + 12 * dpr,
                18 * dpr,
              );
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.2 * dpr;
              ctx.strokeRect(
                labelX - 4 * dpr,
                labelY - 13 * dpr,
                bwText + 12 * dpr,
                18 * dpr,
              );
              ctx.fillStyle = target.isPerson ? '#FEE2E2' : '#CFFAFE';
              ctx.fillText(badge, labelX + 2 * dpr, labelY);
            }
          }

          // FPS counter update every 600ms
          frameCount++;
          const nowPerf = performance.now();
          if (nowPerf - fpsWindowStart >= 600) {
            currentFps = Math.round((frameCount * 1000) / (nowPerf - fpsWindowStart));
            frameCount = 0;
            fpsWindowStart = nowPerf;
            onMetricsUpdate({
              fps: currentFps,
              latencyMs,
              delegate: detectorInstance?.delegate ?? 'INIT',
              intrusionActive: lastIntrusionState,
            });
          }
        }

        rafId = window.requestAnimationFrame(renderLoop);
      };

      rafId = window.requestAnimationFrame(renderLoop);

      return () => {
        active = false;
        window.cancelAnimationFrame(rafId);
      };
    }, [latencyMs, onCaptureAndSeal, onLog, onMetricsUpdate]);

    // Pointer drag handlers for 4-vertex polygon calibration (mouse + touch)
    const getNormalizedCoords = useCallback((clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        x: Math.min(0.98, Math.max(0.02, (clientX - rect.left) / rect.width)),
        y: Math.min(0.96, Math.max(0.04, (clientY - rect.top) / rect.height)),
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode !== 'calibrate') return;
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      if (!pt) return;

      let closestIdx = -1;
      let minDist = 0.085;
      settings.polygon.forEach((v, idx) => {
        const d = Math.hypot(v.x - pt.x, v.y - pt.y);
        if (d < minDist) {
          minDist = d;
          closestIdx = idx;
        }
      });

      if (closestIdx >= 0) {
        draggingVertexRef.current = closestIdx;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode !== 'calibrate' || draggingVertexRef.current === null) return;
      const pt = getNormalizedCoords(e.clientX, e.clientY);
      if (!pt) return;

      const next: ZonePolygon = [...settings.polygon] as ZonePolygon;
      next[draggingVertexRef.current] = pt;
      onUpdatePolygon(next);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (draggingVertexRef.current !== null) {
        draggingVertexRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        onLog('CALIB', 'Perímetro de Zona Restringida ajustado en vivo.', 'info');
      }
    };

    return (
      <section className="soc-panel flex min-h-0 flex-1 flex-col rounded-lg p-2.5">
        {/* Cabecera del panel */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xs font-bold tracking-[0.08em] text-gray-100 sm:text-sm">
              {mode === 'calibrate'
                ? `${settings.nodeName} — CALIBRACIÓN DE ÁREA`
                : `${settings.nodeName} (${
                    source === 'simulation'
                      ? 'MODO SIMULACIÓN CCTV EN VIVO'
                      : 'CÁMARA LOCAL EN VIVO'
                  })`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeSource('simulation')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-display text-[10px] font-semibold tracking-wider transition ${
                source === 'simulation'
                  ? 'border border-blue-400/60 bg-blue-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                  : 'border border-white/15 bg-white/5 text-gray-300 hover:border-amber-400/50'
              }`}
            >
              <Play className="h-3 w-3" />
              SIMULACIÓN CCTV {source === 'simulation' ? '(ACTIVO)' : ''}
            </button>

            <button
              type="button"
              onClick={() => onChangeSource('webcam')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-display text-[10px] font-semibold tracking-wider transition ${
                source === 'webcam'
                  ? 'border border-blue-400/60 bg-blue-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                  : 'border border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Video className="h-3 w-3" />
              PROBAR CON MI CÁMARA {source === 'webcam' ? '(ACTIVO)' : ''}
            </button>

            {source === 'webcam' && (
              <button
                type="button"
                onClick={onToggleFacingMode}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 font-mono-tech text-[10px] text-cyan-300 hover:bg-cyan-500/20"
                title="Cambiar entre cámara frontal y trasera"
              >
                <RefreshCw className="h-3 w-3" />
                {facingMode === 'environment' ? 'TRASERA' : 'FRONTAL'}
              </button>
            )}

            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              STATUS
            </span>
          </div>
        </div>

        {/* Visor de Video + Canvas HUD */}
        <div
          ref={containerRef}
          className={`relative min-h-[240px] flex-1 overflow-hidden rounded-lg border bg-black ${
            intrusionActive
              ? 'intrusion-flash border-red-500/80'
              : 'border-white/15'
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            className={`h-full w-full object-cover ${
              settings.nightFilter ? 'cctv-night-filter' : ''
            }`}
          />

          {/* Scanlines CCTV */}
          {settings.nightFilter && (
            <div className="cctv-scanlines pointer-events-none absolute inset-0 opacity-60" />
          )}

          {/* Canvas Táctico superpuesto */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`absolute inset-0 h-full w-full ${
              mode === 'calibrate' ? 'cursor-crosshair touch-none' : 'pointer-events-none'
            }`}
          />

          {/* Badge REC LIVE superior derecho */}
          <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-1.5 rounded border border-red-500/40 bg-black/75 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-red-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_8px_#EF4444]" />
            REC
            <span className="rounded bg-red-600 px-1 text-[9px] text-white">LIVE</span>
          </div>

          {/* Mensaje de error de cámara no bloqueante */}
          {webcamError && (
            <div className="absolute top-3 left-3 max-w-sm rounded border border-amber-500/50 bg-black/85 px-2.5 py-1.5 font-mono-tech text-[10px] text-amber-200">
              {webcamError}
            </div>
          )}

          {/* Banner inferior de intrusión o calibración */}
          {mode === 'calibrate' ? (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
              <div className="inline-flex items-center gap-2 rounded border border-red-500/60 bg-red-950/85 px-3 py-1 font-display text-[11px] font-semibold tracking-wider text-red-100 shadow-lg">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                CONFIGURANDO ÁREA RESTRINGIDA — ARRASTRA LOS VÉRTICES P1–P4
              </div>
            </div>
          ) : intrusionActive ? (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
              <div className="inline-flex items-center gap-2 rounded border border-red-500/80 bg-red-950/90 px-3 py-1 font-display text-[11px] font-bold tracking-wider text-red-100 shadow-[0_0_24px_rgba(239,68,68,0.55)]">
                <ShieldAlert className="h-4 w-4 animate-pulse text-red-400" />
                ALERTA: ACCESO NO AUTORIZADO — ZONA RESTRINGIDA VIOLADA
              </div>
            </div>
          ) : null}
        </div>

        {/* Franja de telemetría inferior del visor */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded bg-[#0B0E14] px-2.5 py-1 font-mono-tech text-[10px] text-gray-400">
          <div>
            MODO:{' '}
            <span className="text-gray-200">
              {source === 'simulation' ? 'SIMULACIÓN EN BUCLE' : 'WEBCAM EN VIVO'}
            </span>{' '}
            <span className="text-gray-600">//</span> LATENCIA:{' '}
            <span className="text-amber-300">{latencyMs}ms</span>{' '}
            <span className="text-gray-600">//</span> MODELO:{' '}
            <span className="text-gray-200">MEDIAPIPE EFFICIENTDET-LITE0</span>
          </div>
          <div>
            DISPOSITIVO:{' '}
            <span
              className={
                delegate === 'GPU'
                  ? 'font-semibold text-emerald-400'
                  : 'font-semibold text-amber-400'
              }
            >
              {delegate === 'INIT'
                ? 'CARGANDO WASM...'
                : delegate === 'GPU'
                  ? 'GPU EDGE'
                  : 'CPU FALLBACK'}
            </span>
          </div>
        </div>

        {/* Barra de controles inferiores */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {mode === 'monitor' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMonitoring}
                  className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#161C27] px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-wider text-gray-200 transition hover:border-white/30 hover:bg-white/10"
                >
                  {monitoringActive ? (
                    <>
                      <Pause className="h-3 w-3 text-amber-400" />
                      DETENER MONITOREO
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-emerald-400" />
                      REANUDAR MONITOREO
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onGoToCalibrate}
                  className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#161C27] px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-wider text-gray-200 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  <Crosshair className="h-3 w-3 text-amber-400" />
                  CALIBRAR ZONA ROJA
                </button>

                <button
                  type="button"
                  onClick={onGoToConfig}
                  className="hidden items-center gap-1.5 rounded border border-white/15 bg-[#161C27] px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-wider text-gray-200 transition hover:border-cyan-500/50 hover:text-cyan-300 sm:inline-flex"
                >
                  <Sliders className="h-3 w-3 text-cyan-400" />
                  SENSIBILIDAD
                </button>
              </div>

              <button
                type="button"
                disabled={sealing || cooldownLeft > 0}
                onClick={() => onCaptureAndSeal(true)}
                className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 font-display text-[11px] font-bold tracking-wider transition ${
                  sealing || cooldownLeft > 0
                    ? 'cursor-not-allowed border border-white/10 bg-white/5 text-gray-500'
                    : intrusionActive
                      ? 'soc-glow-amber animate-pulse border border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                      : 'border border-amber-500/60 bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-black'
                }`}
              >
                {sealing ? (
                  <>
                    <Zap className="h-3.5 w-3.5 animate-spin" />
                    SELLANDO EN SOLANA...
                  </>
                ) : cooldownLeft > 0 ? (
                  <>
                    <Camera className="h-3.5 w-3.5" />
                    COOLDOWN ({cooldownLeft}s)
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5" />
                    CAPTURAR Y SELLAR EN BLOCKCHAIN
                  </>
                )}
              </button>
            </>
          ) : (
            <div className="flex w-full flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSaveZone}
                className="inline-flex items-center gap-1.5 rounded border border-blue-400/60 bg-blue-600 px-3 py-1.5 font-display text-[11px] font-bold tracking-wider text-white transition hover:bg-blue-500"
              >
                GUARDAR ÁREA DE SEGURIDAD
              </button>
              <button
                type="button"
                onClick={onResetPolygon}
                className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#161C27] px-3 py-1.5 font-display text-[11px] font-semibold tracking-wider text-gray-200 transition hover:bg-white/10"
              >
                BORRAR / DIBUJAR DE NUEVO
              </button>
              <button
                type="button"
                disabled={sealing || cooldownLeft > 0}
                onClick={() => onCaptureAndSeal(true)}
                className="ml-auto inline-flex items-center gap-1.5 rounded border border-amber-500/60 bg-amber-500/15 px-3 py-1.5 font-display text-[11px] font-bold tracking-wider text-amber-300 transition hover:bg-amber-500 hover:text-black disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {sealing
                  ? 'SELLANDO...'
                  : cooldownLeft > 0
                    ? `ESPERA ${cooldownLeft}s`
                    : 'PRUEBA DE CAPTURA MANUAL'}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  },
);
