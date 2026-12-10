import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';

const ROOT = resolve(import.meta.dir, '..');

function appendJpegComment(jpegBytes: Uint8Array, comment: string): Uint8Array {
  const commentBytes = new TextEncoder().encode(comment);
  const segLen = commentBytes.length + 2;
  const comSegment = new Uint8Array(2 + segLen);
  comSegment[0] = 0xff;
  comSegment[1] = 0xfe;
  comSegment[2] = (segLen >> 8) & 0xff;
  comSegment[3] = segLen & 0xff;
  comSegment.set(commentBytes, 4);

  // Insertar antes del marcador EOI (0xFF 0xD9) si existe al final
  const hasEoi =
    jpegBytes.length >= 2 &&
    jpegBytes[jpegBytes.length - 2] === 0xff &&
    jpegBytes[jpegBytes.length - 1] === 0xd9;

  const cut = hasEoi ? jpegBytes.length - 2 : jpegBytes.length;
  const out = new Uint8Array(jpegBytes.length + comSegment.length);
  out.set(jpegBytes.subarray(0, cut), 0);
  out.set(comSegment, cut);
  if (hasEoi) {
    out.set(jpegBytes.subarray(cut), cut + comSegment.length);
  }
  return out;
}

async function main() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const solanaRpc =
    process.env.SOLANA_RPC_URL ||
    process.env.VITE_SOLANA_RPC_URL ||
    'https://api.devnet.solana.com';
  const secretRaw = process.env.SOLANA_SECRET_KEY;

  if (!supabaseUrl || !anonKey) {
    console.error('[seed] ERROR: Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env');
    process.exit(1);
  }

  if (secretRaw && secretRaw.trim().startsWith('[')) {
    const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secretRaw) as number[]));
    const conn = new Connection(solanaRpc, 'confirmed');
    const bal = (await conn.getBalance(kp.publicKey, 'confirmed')) / LAMPORTS_PER_SOL;
    console.log(`[seed] Wallet Devnet ${kp.publicKey.toBase58()} — Saldo: ${bal.toFixed(6)} SOL`);
    if (bal < 0.001) {
      console.error(
        '[seed] Saldo insuficiente en Solana Devnet. Fondea primero la wallet con `bun run solana:fund --watch`.',
      );
      process.exit(1);
    }
  }

  const baseJpeg = new Uint8Array(
    await readFile(join(ROOT, 'docs', 'design', '01-monitor-en-vivo.jpg')),
  );

  const samples = [
    { etiqueta: 'person', confianza: 0.964, tag: 'SEED-01-ACCESO-PRINCIPAL' },
    { etiqueta: 'person', confianza: 0.938, tag: 'SEED-02-PERIMETRO-NORTE' },
    { etiqueta: 'backpack', confianza: 0.912, tag: 'SEED-03-OBJETO-ZONA-ROJA' },
  ];

  const endpoint = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/seal-evidence`;
  console.log(`\n=== VeriCam-EC: Pre-sembrando ${samples.length} evidencias reales en Solana Devnet ===`);

  for (const sample of samples) {
    const bytes = appendJpegComment(
      baseJpeg,
      `VeriCam-EC|${sample.tag}|${new Date().toISOString()}`,
    );
    const sha256 = createHash('sha256').update(bytes).digest('hex');

    const form = new FormData();
    form.append('file', new File([bytes], `${sample.tag.toLowerCase()}.jpg`, { type: 'image/jpeg' }));
    form.append('hash_sha256', sha256);
    form.append('etiqueta', sample.etiqueta);
    form.append('confianza', String(sample.confianza));

    console.log(`\n[seed] Sellando ${sample.tag} (${sample.etiqueta}, ${(sample.confianza * 100).toFixed(1)}%)...`);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: form,
    });

    const data = (await res.json()) as {
      alerta?: { id: string; tx_signature: string; imagen_url: string };
      error?: string;
    };

    if (!res.ok || !data.alerta) {
      console.error(`[seed] ERROR (${res.status}):`, data.error || data);
      process.exit(1);
    }

    console.log(`[OK] Alerta ${data.alerta.id}`);
    console.log(`     SHA-256 : ${sha256}`);
    console.log(`     Solana  : https://explorer.solana.com/tx/${data.alerta.tx_signature}?cluster=devnet`);
    console.log(`     Imagen  : ${data.alerta.imagen_url}`);
  }

  console.log('\n=== Pre-siembra completada (3/3 alertas selladas en Solana Devnet + Supabase) ===');
}

main().catch((err) => {
  console.error('[seed] ERROR:', err);
  process.exit(1);
});
