import { stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Connection } from '@solana/web3.js';
import { createClient } from '@supabase/supabase-js';

const ROOT = resolve(import.meta.dir, '..');

async function checkFile(relPath: string, minBytes: number) {
  try {
    const info = await stat(join(ROOT, relPath));
    if (info.size < minBytes) {
      return { ok: false, detail: `${relPath} demasiado pequeño (${info.size} bytes)` };
    }
    return {
      ok: true,
      detail: `${relPath} (${(info.size / 1024).toFixed(1)} KB)`,
    };
  } catch {
    return { ok: false, detail: `Falta ${relPath} (ejecuta: bun run assets:setup)` };
  }
}

async function main() {
  console.log('=== VeriCam-EC: Chequeo Pre-Vuelo (< 10s) ===\n');
  let failures = 0;

  const report = (name: string, ok: boolean, detail: string) => {
    const icon = ok ? '[OK]' : '[FAIL]';
    console.log(`${icon} ${name}: ${detail}`);
    if (!ok) failures++;
  };

  // 1. Assets locales
  const model = await checkFile('public/models/efficientdet_lite0.tflite', 1_000_000);
  report('Modelo TFLite', model.ok, model.detail);

  const wasm = await checkFile('public/wasm/vision_wasm_internal.wasm', 100_000);
  report('WASM MediaPipe', wasm.ok, wasm.detail);

  const video = await checkFile('public/cctv_demo.mp4', 80_000);
  report('Video CCTV Demo', video.ok, video.detail);

  // 2. Variables de entorno frontend
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const solanaRpcUrl = process.env.VITE_SOLANA_RPC_URL;

  report(
    'Env Frontend',
    Boolean(supabaseUrl && supabaseAnonKey && solanaRpcUrl),
    supabaseUrl && supabaseAnonKey && solanaRpcUrl
      ? 'VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY y VITE_SOLANA_RPC_URL presentes'
      : 'Faltan variables VITE_* en .env',
  );

  // 3. Supabase Database & Storage
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { count, error } = await supabase
      .from('alertas')
      .select('id', { count: 'exact', head: true });

    report(
      'Supabase DB (alertas)',
      !error,
      error ? error.message : `Conectada (${count ?? 0} alertas registradas)`,
    );

    const { error: fnErr } = await supabase.functions.invoke('seal-evidence', {
      method: 'GET',
    });
    report(
      'Edge Function seal-evidence',
      !fnErr,
      fnErr
        ? `No responde aún (${fnErr.message}) — despliega con: supabase functions deploy seal-evidence --no-verify-jwt`
        : 'Activa y respondiendo',
    );
  }

  // 4. Solana Devnet RPC
  if (solanaRpcUrl) {
    try {
      const connection = new Connection(solanaRpcUrl, 'confirmed');
      const slot = await connection.getSlot();
      report('Solana Devnet RPC', true, `Online (Slot actual: ${slot})`);
    } catch (err) {
      report(
        'Solana Devnet RPC',
        false,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  console.log('\n============================================');
  if (failures === 0) {
    console.log('PREFLIGHT VERDE: Listo para demo y producción.');
  } else {
    console.log(`PREFLIGHT CON ${failures} PENDIENTE(S). Revisa los [FAIL] arriba.`);
    process.exitCode = 1;
  }
}

main();
