export type TabId = 'monitor' | 'audit' | 'history' | 'calibrate' | 'config';

export interface NormalizedPoint {
  /** 0..1 relative to video/canvas width */
  x: number;
  /** 0..1 relative to video/canvas height */
  y: number;
}

export type ZonePolygon = [
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
];

export interface AlertaRecord {
  id: string;
  created_at: string;
  etiqueta: string;
  confianza: number;
  imagen_url: string;
  hash_sha256: string;
  tx_signature: string;
}

export type VerificationStatus =
  | 'idle'
  | 'verifying'
  | 'intact'
  | 'corrupted'
  | 'error';

export interface VerificationResult {
  status: VerificationStatus;
  alertaId: string | null;
  localSha256: string | null;
  onChainSha256: string | null;
  txSignature: string | null;
  blockHeight: number | null;
  slot: number | null;
  blockTime: number | null;
  feeLamports: number | null;
  rawMemo: string | null;
  tampered: boolean;
  tamperedByteOffset: number | null;
  errorMessage: string | null;
  verifiedAt: string | null;
}

export type TelemetryTag =
  | 'EDGE-AI'
  | 'CRYPTO'
  | 'SUPABASE'
  | 'SOLANA'
  | 'REALTIME'
  | 'CALIB';

export interface TelemetryEntry {
  id: string;
  timestamp: string;
  tag: TelemetryTag;
  message: string;
  tone: 'info' | 'ok' | 'warn' | 'error';
}

export interface DetectedTarget {
  label: string;
  displayLabel: string;
  score: number;
  isPerson: boolean;
  inZone: boolean;
  /** Normalized 0..1 coordinates */
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export type CameraSource = 'simulation' | 'webcam';
export type FacingMode = 'environment' | 'user';

export interface NodeSettings {
  nodeName: string;
  confidenceThreshold: number; // 0.35 - 0.95
  cooldownSeconds: number; // 5 - 60
  autoSealOnce: boolean;
  nightFilter: boolean;
  soundAlert: boolean;
  detectPerson: boolean;
  detectSuspiciousObjects: boolean;
  detectVehicles: boolean;
  polygon: ZonePolygon;
}

export const DEFAULT_POLYGON: ZonePolygon = [
  { x: 0.24, y: 0.62 },
  { x: 0.72, y: 0.62 },
  { x: 0.84, y: 0.88 },
  { x: 0.14, y: 0.88 },
];

export const DEFAULT_NODE_SETTINGS: NodeSettings = {
  nodeName: 'NODO #01 - ACCESO PRINCIPAL',
  confidenceThreshold: 0.5,
  cooldownSeconds: 10,
  autoSealOnce: false,
  nightFilter: true,
  soundAlert: false,
  detectPerson: true,
  detectSuspiciousObjects: true,
  detectVehicles: false,
  polygon: DEFAULT_POLYGON,
};
