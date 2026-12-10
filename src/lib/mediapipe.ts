import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision';

export type DetectorDelegate = 'GPU' | 'CPU';

export interface DetectorInstance {
  detector: ObjectDetector;
  delegate: DetectorDelegate;
}

const SUSPICIOUS_OBJECT_LABELS = new Set([
  'backpack',
  'handbag',
  'suitcase',
  'cell phone',
  'laptop',
  'knife',
  'scissors',
]);

const VEHICLE_LABELS = new Set(['car', 'motorcycle', 'truck', 'bus', 'bicycle']);

const LABEL_TRANSLATIONS: Record<string, string> = {
  person: 'INTRUSO (PERSONA)',
  backpack: 'MOCHILA',
  handbag: 'BOLSO',
  suitcase: 'MALETA',
  'cell phone': 'CELULAR',
  laptop: 'LAPTOP',
  knife: 'OBJ. CORTANTE',
  scissors: 'HERRAMIENTA',
  car: 'VEHÍCULO',
  motorcycle: 'MOTO',
  truck: 'CAMIÓN',
  bus: 'BUS',
  bicycle: 'BICICLETA',
};

let detectorPromise: Promise<DetectorInstance> | null = null;

export function isSuspiciousObjectLabel(label: string): boolean {
  return SUSPICIOUS_OBJECT_LABELS.has(label.toLowerCase());
}

export function isVehicleLabel(label: string): boolean {
  return VEHICLE_LABELS.has(label.toLowerCase());
}

export function translateLabel(label: string): string {
  const key = label.toLowerCase();
  return LABEL_TRANSLATIONS[key] ?? label.toUpperCase();
}

/**
 * Inicializa MediaPipe ObjectDetector usando WASM y modelo TFLite 100% locales.
 * Intenta delegate GPU y cae automáticamente a CPU para navegadores headless sin GPU física.
 */
export function getObjectDetector(
  onLog?: (message: string, tone?: 'info' | 'ok' | 'warn' | 'error') => void,
): Promise<DetectorInstance> {
  if (detectorPromise) return detectorPromise;

  detectorPromise = (async () => {
    onLog?.('Cargando runtime WASM local (/wasm) y modelo efficientdet_lite0.tflite...', 'info');
    const vision = await FilesetResolver.forVisionTasks('/wasm');

    try {
      const detector = await ObjectDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/efficientdet_lite0.tflite',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        scoreThreshold: 0.35,
        maxResults: 8,
      });
      onLog?.('ObjectDetector inicializado en modo GPU EDGE (30–60 FPS).', 'ok');
      return { detector, delegate: 'GPU' as const };
    } catch {
      onLog?.('GPU no disponible (entorno headless/sin WebGL2). Activando fallback CPU...', 'warn');
      const detector = await ObjectDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/efficientdet_lite0.tflite',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        scoreThreshold: 0.35,
        maxResults: 8,
      });
      onLog?.('ObjectDetector inicializado correctamente en CPU FALLBACK.', 'ok');
      return { detector, delegate: 'CPU' as const };
    }
  })().catch((err) => {
    detectorPromise = null;
    throw err;
  });

  return detectorPromise;
}
