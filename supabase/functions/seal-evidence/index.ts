// Supabase Edge Function: seal-evidence
// Valida el hash SHA-256 de la captura JPEG, la sube a Storage ('evidencias'),
// firma y envía el Memo inmutable en Solana Devnet (ocultando SOLANA_SECRET_KEY)
// e inserta la alerta atómicamente en public.alertas (disparando Supabase Realtime).

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from 'npm:@solana/web3.js@1.98.2';

const MEMO_PROGRAM_ID = new PublicKey(
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
);

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  // Health check / preflight endpoint
  if (req.method === 'GET') {
    const rpcUrl = Deno.env.get('SOLANA_RPC_URL') || 'https://api.devnet.solana.com';
    const hasSecret = Boolean(Deno.env.get('SOLANA_SECRET_KEY'));
    let walletPubkey: string | null = null;
    let balanceSol: number | null = null;

    if (hasSecret) {
      try {
        const secretArr = JSON.parse(Deno.env.get('SOLANA_SECRET_KEY')!) as number[];
        const kp = Keypair.fromSecretKey(Uint8Array.from(secretArr));
        walletPubkey = kp.publicKey.toBase58();
        const conn = new Connection(rpcUrl, 'confirmed');
        const lamports = await conn.getBalance(kp.publicKey);
        balanceSol = Number((lamports / 1_000_000_000).toFixed(4));
      } catch {
        // Ignore transient RPC error in healthcheck
      }
    }

    return jsonResponse({
      status: 'ok',
      service: 'vericam-seal-evidence',
      configured: hasSecret,
      walletPubkey,
      balanceSol,
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const solanaRpcUrl =
      Deno.env.get('SOLANA_RPC_URL') || 'https://api.devnet.solana.com';
    const solanaSecretRaw = Deno.env.get('SOLANA_SECRET_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Supabase environment not configured' }, 500);
    }
    if (!solanaSecretRaw) {
      return jsonResponse(
        { error: 'SOLANA_SECRET_KEY secret is not configured in Supabase' },
        500,
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const clientHash = String(formData.get('hash_sha256') || '').trim().toLowerCase();
    const etiqueta = String(formData.get('etiqueta') || 'person').trim().slice(0, 64);
    const confianzaRaw = Number(formData.get('confianza') ?? 0.9);
    const confianza = Number.isFinite(confianzaRaw)
      ? Math.max(0, Math.min(1, confianzaRaw))
      : 0.9;

    if (!(file instanceof File)) {
      return jsonResponse({ error: 'Missing JPEG evidence file' }, 400);
    }
    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
      return jsonResponse({ error: 'File size must be between 1B and 2MB' }, 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const serverHash = await computeSha256Hex(arrayBuffer);

    if (clientHash && clientHash !== serverHash) {
      return jsonResponse(
        {
          error: 'SHA-256 integrity mismatch in transit',
          clientHash,
          serverHash,
        },
        400,
      );
    }

    // 1. Subir captura forense a Supabase Storage ('evidencias')
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const timestamp = Date.now();
    const filePath = `${timestamp}-${serverHash.slice(0, 10)}.jpg`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from('evidencias')
      .upload(filePath, new Uint8Array(arrayBuffer), {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      return jsonResponse(
        { error: `Storage upload failed: ${uploadError.message}` },
        502,
      );
    }

    const { data: pubUrlData } = supabaseAdmin.storage
      .from('evidencias')
      .getPublicUrl(filePath);
    const imagenUrl = pubUrlData.publicUrl;

    // 2. Firmar y enviar transacción Memo en Solana Devnet
    const secretArr = JSON.parse(solanaSecretRaw) as number[];
    const payer = Keypair.fromSecretKey(Uint8Array.from(secretArr));
    const connection = new Connection(solanaRpcUrl, 'confirmed');

    const memoPayload = JSON.stringify({
      app: 'VeriCam-EC',
      hash: serverHash,
      det: etiqueta,
      ts: Math.floor(timestamp / 1000),
    });

    const memoInstruction = new TransactionInstruction({
      keys: [{ pubkey: payer.publicKey, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: new TextEncoder().encode(memoPayload),
    });

    const transaction = new Transaction().add(memoInstruction);
    const txSignature = await sendAndConfirmTransaction(
      connection,
      transaction,
      [payer],
      { commitment: 'confirmed', maxRetries: 3 },
    );

    // 3. Insertar registro en public.alertas (dispara Supabase Realtime)
    const { data: alerta, error: insertError } = await supabaseAdmin
      .from('alertas')
      .insert({
        etiqueta,
        confianza,
        imagen_url: imagenUrl,
        hash_sha256: serverHash,
        tx_signature: txSignature,
      })
      .select()
      .single();

    if (insertError) {
      return jsonResponse(
        {
          error: `Database insert failed: ${insertError.message}`,
          tx_signature: txSignature,
          imagen_url: imagenUrl,
        },
        502,
      );
    }

    return jsonResponse({
      alerta,
      tx_signature: txSignature,
      memo_payload: memoPayload,
    });
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : String(err),
      },
      500,
    );
  }
});
