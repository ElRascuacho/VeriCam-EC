/**
 * Criptografía local basada en Web Crypto API (100% en el navegador).
 */

export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Clona el buffer de la imagen en memoria y altera exactamente 1 byte
 * para simular una manipulación/hackeo forense sin tocar el archivo original.
 */
export function tamperSingleByte(buffer: ArrayBuffer): {
  tamperedBytes: Uint8Array;
  byteOffset: number;
  originalByte: number;
  mutatedByte: number;
} {
  const tamperedBytes = new Uint8Array(buffer.slice(0));
  const byteOffset = Math.min(
    Math.max(128, Math.floor(tamperedBytes.length / 2)),
    Math.max(0, tamperedBytes.length - 1),
  );
  const originalByte = tamperedBytes[byteOffset] ?? 0;
  const mutatedByte = originalByte ^ 0xff;
  tamperedBytes[byteOffset] = mutatedByte;

  return {
    tamperedBytes,
    byteOffset,
    originalByte,
    mutatedByte,
  };
}

export function truncateHash(value: string, head = 16, tail = 8): string {
  if (!value) return '—';
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}
