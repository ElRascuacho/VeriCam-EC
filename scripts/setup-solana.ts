import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';

async function main() {
  const rpcUrl =
    process.env.SOLANA_RPC_URL ||
    process.env.VITE_SOLANA_RPC_URL ||
    'https://api.devnet.solana.com';

  let keypair: Keypair;
  const existingSecret = process.env.SOLANA_SECRET_KEY;

  if (existingSecret && existingSecret.trim().startsWith('[')) {
    const arr = JSON.parse(existingSecret) as number[];
    keypair = Keypair.fromSecretKey(Uint8Array.from(arr));
    console.log('[solana] Usando SOLANA_SECRET_KEY existente desde entorno.');
  } else {
    keypair = Keypair.generate();
    console.log('[solana] Nuevo Keypair EXCLUSIVO de DEVNET generado.');
  }

  const pubkey = keypair.publicKey.toBase58();
  const secretJson = JSON.stringify(Array.from(keypair.secretKey));
  const connection = new Connection(rpcUrl, 'confirmed');

  console.log('\nPublic Key (Devnet):', pubkey);
  console.log('RPC Endpoint:', rpcUrl);

  let balance = 0;
  try {
    balance = await connection.getBalance(keypair.publicKey);
    console.log(`Saldo actual: ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL`);

    if (balance < 0.2 * LAMPORTS_PER_SOL) {
      console.log('[solana] Solicitando airdrop de 1 SOL en Devnet...');
      const sig = await connection.requestAirdrop(keypair.publicKey, 1 * LAMPORTS_PER_SOL);
      await connection.confirmTransaction(sig, 'confirmed');
      balance = await connection.getBalance(keypair.publicKey);
      console.log(
        `[solana] Airdrop confirmado (${sig}). Nuevo saldo: ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL`,
      );
    }
  } catch (err) {
    console.warn(
      '[solana] No se pudo completar el airdrop automático (rate-limit de Devnet). Fondea manualmente esta wallet en https://faucet.solana.com/:',
      pubkey,
    );
    console.warn('Detalle:', err instanceof Error ? err.message : String(err));
  }

  console.log('\n=== Comando listo para cargar secretos en Supabase Edge Function ===');
  console.log(
    `supabase secrets set SOLANA_RPC_URL="${rpcUrl}" SOLANA_SECRET_KEY='${secretJson}'`,
  );
  console.log('\n(Guarda SOLANA_SECRET_KEY únicamente en Supabase Secrets / .env local; NUNCA en VITE_*)');
}

main().catch((err) => {
  console.error('[solana] ERROR:', err);
  process.exit(1);
});
