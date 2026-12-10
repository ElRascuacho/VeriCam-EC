import { Connection } from '@solana/web3.js';
import type { AlertaRecord, VerificationResult } from '../types/vericam';
import { sha256Hex, tamperSingleByte, truncateHash } from './crypto';

export const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
export const DEFAULT_SOLANA_RPC =
  (import.meta.env.VITE_SOLANA_RPC_URL as string | undefined) ||
  'https://api.devnet.solana.com';

let sharedConnection: Connection | null = null;

export function getSolanaConnection(): Connection {
  if (!sharedConnection) {
    sharedConnection = new Connection(DEFAULT_SOLANA_RPC, 'confirmed');
  }
  return sharedConnection;
}

export async function checkSolanaHealth(): Promise<{ online: boolean; slot: number | null }> {
  try {
    const slot = await getSolanaConnection().getSlot('confirmed');
    return { online: true, slot };
  } catch {
    return { online: false, slot: null };
  }
}

function extractMemoTextFromParsedTx(
  tx: Awaited<ReturnType<Connection['getParsedTransaction']>>,
): string | null {
  if (!tx?.transaction?.message?.instructions) return null;

  for (const ix of tx.transaction.message.instructions) {
    if ('parsed' in ix && ix.program === 'spl-memo' && typeof ix.parsed === 'string') {
      return ix.parsed;
    }
    const programId =
      'programId' in ix && ix.programId ? ix.programId.toBase58() : '';
    if (programId === MEMO_PROGRAM_ID) {
      if ('parsed' in ix && typeof ix.parsed === 'string') {
        return ix.parsed;
      }
    }
  }

  // Fallback: inspect log messages from Memo Program
  const logs = tx.meta?.logMessages ?? [];
  for (const line of logs) {
    const match = line.match(/Memo \(len \d+\): "(.+)"$/);
    if (match?.[1]) {
      return match[1].replace(/\\"/g, '"');
    }
  }

  return null;
}

export async function verifyEvidenceOnChain(
  alerta: AlertaRecord,
  options: {
    simulateTamper?: boolean;
    onStep?: (
      tag: 'CRYPTO' | 'SOLANA' | 'SUPABASE',
      message: string,
      tone?: 'info' | 'ok' | 'warn' | 'error',
    ) => void;
  } = {},
): Promise<VerificationResult> {
  const { simulateTamper = false, onStep } = options;
  const baseResult: VerificationResult = {
    status: 'verifying',
    alertaId: alerta.id,
    localSha256: null,
    onChainSha256: null,
    txSignature: alerta.tx_signature,
    blockHeight: null,
    slot: null,
    blockTime: null,
    feeLamports: null,
    rawMemo: null,
    tampered: simulateTamper,
    tamperedByteOffset: null,
    errorMessage: null,
    verifiedAt: null,
  };

  try {
    onStep?.('SUPABASE', 'Descargando captura desde Supabase Storage (sin caché)...', 'info');
    const imgResponse = await fetch(alerta.imagen_url, {
      cache: 'no-store',
      mode: 'cors',
    });
    if (!imgResponse.ok) {
      throw new Error(`No se pudo descargar evidencia (HTTP ${imgResponse.status})`);
    }
    const arrayBuffer = await imgResponse.arrayBuffer();

    let bytesToHash: ArrayBuffer | Uint8Array = arrayBuffer;
    let tamperedByteOffset: number | null = null;

    if (simulateTamper) {
      const mutation = tamperSingleByte(arrayBuffer);
      bytesToHash = mutation.tamperedBytes;
      tamperedByteOffset = mutation.byteOffset;
      onStep?.(
        'CRYPTO',
        `SIMULACIÓN HACKEO: 1 byte mutado en offset #${mutation.byteOffset} (0x${mutation.originalByte
          .toString(16)
          .padStart(2, '0')} -> 0x${mutation.mutatedByte.toString(16).padStart(2, '0')})`,
        'warn',
      );
    }

    const localSha256 = await sha256Hex(bytesToHash);
    onStep?.(
      'CRYPTO',
      `SHA-256 local recalculado: ${truncateHash(localSha256, 14, 8)}`,
      simulateTamper ? 'warn' : 'info',
    );

    onStep?.(
      'SOLANA',
      `Consultando Memo Tx en Solana Devnet: ${truncateHash(alerta.tx_signature, 10, 6)}`,
      'info',
    );
    const connection = getSolanaConnection();
    const parsedTx = await connection.getParsedTransaction(alerta.tx_signature, {
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed',
    });

    if (!parsedTx) {
      throw new Error(
        'Transacción aún no indexada o no encontrada en Solana Devnet. Reintenta en unos segundos.',
      );
    }

    const rawMemo = extractMemoTextFromParsedTx(parsedTx);
    if (!rawMemo) {
      throw new Error('La transacción en Solana no contiene una instrucción SPL Memo válida.');
    }

    let onChainSha256: string | null = null;
    try {
      const parsedMemo = JSON.parse(rawMemo) as { hash?: string };
      onChainSha256 = parsedMemo.hash?.toLowerCase() ?? null;
    } catch {
      onChainSha256 = rawMemo.trim().toLowerCase();
    }

    if (!onChainSha256) {
      throw new Error('El Memo on-chain no incluye campo "hash".');
    }

    const matches = localSha256.toLowerCase() === onChainSha256.toLowerCase();
    onStep?.(
      'SOLANA',
      matches
        ? `Comparando hashes... 100% COINCIDENCIA ✓ (Slot ${parsedTx.slot})`
        : `ALERTA FORENSE: SHA-256 local NO coincide con el Memo inmutable en Solana ✕`,
      matches ? 'ok' : 'error',
    );

    return {
      ...baseResult,
      status: matches ? 'intact' : 'corrupted',
      localSha256,
      onChainSha256,
      blockHeight: parsedTx.slot,
      slot: parsedTx.slot,
      blockTime: parsedTx.blockTime ?? null,
      feeLamports: parsedTx.meta?.fee ?? 5000,
      rawMemo,
      tampered: simulateTamper,
      tamperedByteOffset,
      verifiedAt: new Date().toISOString(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    onStep?.('SOLANA', `Error de auditoría on-chain: ${message}`, 'error');
    return {
      ...baseResult,
      status: 'error',
      errorMessage: message,
      verifiedAt: new Date().toISOString(),
    };
  }
}

export function getSolanaExplorerUrl(txSignature: string): string {
  return `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`;
}
