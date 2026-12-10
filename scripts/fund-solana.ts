import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { readFile } from 'node:fs/promises';

const MIN_RECOMMENDED_SOL = 0.05;
const TX_COST_SOL = 0.000005;

function parseSecretKey(raw: string): Keypair {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[')) {
    throw new Error('SOLANA_SECRET_KEY debe ser un array JSON de 64 bytes.');
  }
  const arr = JSON.parse(trimmed) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(arr));
}

async function getBalanceSol(connection: Connection, keypair: Keypair): Promise<number> {
  const lamports = await connection.getBalance(keypair.publicKey, 'confirmed');
  return lamports / LAMPORTS_PER_SOL;
}

async function tryTransferFromSource(
  connection: Connection,
  target: Keypair,
  amountSol: number,
  fromPath?: string,
): Promise<boolean> {
  let sourceRaw = process.env.SOURCE_SOLANA_SECRET_KEY;
  if (!sourceRaw && fromPath) {
    sourceRaw = await readFile(fromPath, 'utf-8');
  }
  if (!sourceRaw) return false;

  const source = parseSecretKey(sourceRaw);
  const sourceBalance = await getBalanceSol(connection, source);
  console.log(
    `[fund] Wallet origen detectada (${source.publicKey.toBase58()}) con ${sourceBalance.toFixed(4)} SOL`,
  );

  if (sourceBalance < amountSol + 0.001) {
    console.warn('[fund] Saldo insuficiente en wallet origen para transferir.');
    return false;
  }

  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: source.publicKey,
      toPubkey: target.publicKey,
      lamports: Math.round(amountSol * LAMPORTS_PER_SOL),
    }),
  );

  console.log(`[fund] Transfiriendo ${amountSol} SOL Devnet...`);
  const sig = await sendAndConfirmTransaction(connection, tx, [source], {
    commitment: 'confirmed',
  });
  console.log(`[fund] Transferencia confirmada: https://explorer.solana.com/tx/${sig}?cluster=devnet`);
  return true;
}

async function tryRpcAirdrop(rpcUrls: string[], target: Keypair, amountSol: number): Promise<boolean> {
  for (const url of rpcUrls) {
    try {
      const conn = new Connection(url, 'confirmed');
      console.log(`[fund] Intentando airdrop de ${amountSol} SOL vía ${url}...`);
      const sig = await conn.requestAirdrop(
        target.publicKey,
        Math.round(amountSol * LAMPORTS_PER_SOL),
      );
      await conn.confirmTransaction(sig, 'confirmed');
      console.log(`[fund] Airdrop confirmado: https://explorer.solana.com/tx/${sig}?cluster=devnet`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[fund] RPC ${url} rechazó airdrop: ${msg.slice(0, 140)}`);
    }
  }
  return false;
}

async function main() {
  const args = process.argv.slice(2);
  const watchMode = args.includes('--watch');
  const fromIdx = args.indexOf('--from-keypair');
  const fromPath = fromIdx >= 0 ? args[fromIdx + 1] : undefined;
  const amountIdx = args.indexOf('--amount');
  const amountSol = amountIdx >= 0 ? Number(args[amountIdx + 1]) || 1 : 1;

  const secretRaw = process.env.SOLANA_SECRET_KEY;
  if (!secretRaw) {
    console.error('[fund] ERROR: SOLANA_SECRET_KEY no está definida en .env.');
    console.error('       Ejecuta primero: bun run solana:setup');
    process.exit(1);
  }

  const target = parseSecretKey(secretRaw);
  const pubkey = target.publicKey.toBase58();
  const primaryRpc =
    process.env.SOLANA_RPC_URL ||
    process.env.VITE_SOLANA_RPC_URL ||
    'https://api.devnet.solana.com';
  const connection = new Connection(primaryRpc, 'confirmed');

  console.log('=== VeriCam-EC: Fondeo de Wallet Solana Devnet ===\n');
  console.log(`Wallet Devnet : ${pubkey}`);
  console.log(`Explorer      : https://explorer.solana.com/address/${pubkey}?cluster=devnet`);
  console.log(`RPC activo    : ${primaryRpc}`);

  let balance = await getBalanceSol(connection, target);
  console.log(
    `Saldo actual  : ${balance.toFixed(6)} SOL (~${Math.floor(balance / TX_COST_SOL).toLocaleString()} sellos Memo disponibles)\n`,
  );

  if (balance >= MIN_RECOMMENDED_SOL) {
    console.log('[OK] La wallet ya tiene saldo suficiente para sellar evidencias en Solana Devnet.');
    return;
  }

  // 1. Intentar transferencia desde wallet origen si se proveyó
  const transferred = await tryTransferFromSource(connection, target, amountSol, fromPath);
  if (transferred) {
    balance = await getBalanceSol(connection, target);
    console.log(`\n[OK] Saldo actualizado: ${balance.toFixed(6)} SOL`);
    return;
  }

  // 2. Intentar airdrop automático en RPC configurado + RPC oficial
  const rpcCandidates = Array.from(new Set([primaryRpc, 'https://api.devnet.solana.com']));
  const airdropped = await tryRpcAirdrop(rpcCandidates, target, amountSol);
  if (airdropped) {
    balance = await getBalanceSol(connection, target);
    console.log(`\n[OK] Saldo actualizado: ${balance.toFixed(6)} SOL`);
    return;
  }

  // 3. Instrucciones claras para Faucet web oficial
  console.log('\n------------------------------------------------------------');
  console.log('El RPC público de Devnet requiere fondeo manual vía Faucet Web:');
  console.log('  1. Abre: https://faucet.solana.com/');
  console.log('  2. Selecciona red: Devnet');
  console.log(`  3. Pega esta dirección: ${pubkey}`);
  console.log('  4. Solicita 1 o 2 SOL y confirma.');
  console.log('------------------------------------------------------------');
  console.log('Tip: Ejecuta `bun run solana:fund --watch` para detectar el depósito automáticamente.\n');

  if (!watchMode) {
    process.exitCode = 2;
    return;
  }

  console.log('[watch] Esperando depósito en Solana Devnet (revisando cada 5s)...');
  while (true) {
    await Bun.sleep(5000);
    balance = await getBalanceSol(connection, target);
    if (balance >= 0.005) {
      console.log(
        `\n[OK] Depósito detectado! Saldo actual: ${balance.toFixed(6)} SOL (~${Math.floor(balance / TX_COST_SOL).toLocaleString()} sellos disponibles).`,
      );
      console.log('     Ahora puedes ejecutar: bun run seed:alerts');
      return;
    }
    process.stdout.write('.');
  }
}

main().catch((err) => {
  console.error('[fund] ERROR:', err);
  process.exit(1);
});
