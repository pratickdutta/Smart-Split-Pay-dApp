/**
 * soroban.js — Soroban RPC interactions
 * Yellow Belt: contract calls, events, error classification
 *
 * Uses the Stellar Native Asset Contract (SAC) — already live on testnet.
 * Contract ID: CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
 *
 * NOTE: In @stellar/stellar-sdk v15, SorobanRpc was renamed to `rpc` (lowercase).
 */
import {
  rpc,
  TransactionBuilder,
  Networks,
  Contract,
  nativeToScVal,
  Address,
} from '@stellar/stellar-sdk';
import { signWithKit } from './walletKit';

export const CONTRACT_ID =
  import.meta.env.VITE_CONTRACT_ID ||
  'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

const sorobanServer = new rpc.Server(
  'https://soroban-testnet.stellar.org',
  { allowHttp: false }
);

// ─── ERROR CLASSIFIER ────────────────────────────────────────────────────────

export const classifyError = (error) => {
  const msg = (error?.message || '').toLowerCase();
  const extras = JSON.stringify(error?.response?.data || '').toLowerCase();

  // 1. Wallet not found / not installed
  if (
    msg.includes('not installed') ||
    msg.includes('not connected') ||
    msg.includes('freighter') ||
    msg.includes('no wallet') ||
    msg.includes('extension')
  ) {
    return {
      type: 'wallet_not_found',
      message: '🔌 No Wallet Found — Install Freighter from freighter.app to continue.',
    };
  }

  // 2. User rejected / cancelled
  if (
    msg.includes('user_closed') ||
    msg.includes('reject') ||
    msg.includes('cancel') ||
    msg.includes('denied') ||
    msg.includes('declined') ||
    msg.includes('closed')
  ) {
    return {
      type: 'user_rejected',
      message: '🚫 Transaction Cancelled — You declined the signing request. No funds were moved.',
    };
  }

  // 3. Insufficient balance
  if (
    msg.includes('insufficient') ||
    msg.includes('underfunded') ||
    extras.includes('op_underfunded') ||
    extras.includes('insufficient_balance')
  ) {
    return {
      type: 'insufficient_balance',
      message: '💸 Insufficient Balance — Your XLM balance is too low. Fund your account at laboratory.stellar.org.',
    };
  }

  // 4. Generic fallback
  return {
    type: 'generic',
    message: error?.message || 'An unexpected error occurred. Please try again.',
  };
};

// ─── CONTRACT CALL (simulate → sign → submit → poll) ─────────────────────────

const unconfirmed = (hash) =>
  Object.assign(new Error('Sent, but not confirmed yet. Check the explorer before paying again.'), { hash, unconfirmed: true });

export const callContract = async (publicKey, fnName, args = [], { sign = signWithKit, onStage = () => {} } = {}) => {
  const account = await sorobanServer.getAccount(publicKey);
  const contract = new Contract(CONTRACT_ID);

  const tx = new TransactionBuilder(account, {
    fee: '1000000',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(fnName, ...args))
    .setTimeout(120)
    .build();

  // Simulate first
  const simResult = await sorobanServer.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${simResult.error}`);
  }

  const preparedTx = rpc.assembleTransaction(tx, simResult).build();
  onStage('signing');
  const signedXdr = await sign(preparedTx.toXDR());
  const signedTx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);

  onStage('sending');
  const hash = signedTx.hash().toString('hex');
  let sendResult;
  try {
    sendResult = await sorobanServer.sendTransaction(signedTx);
  } catch {
    throw unconfirmed(hash); // the request may have reached the network
  }
  if (sendResult.status === 'ERROR') {
    throw new Error('The network rejected the transaction.');
  }

  // Poll for confirmation (up to 30 attempts × 2s)
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((r) => setTimeout(r, 2000));
    let got;
    try {
      got = await sorobanServer.getTransaction(hash);
    } catch {
      continue;
    }
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) return { hash };
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) throw new Error('The transaction failed on the network.');
  }

  throw unconfirmed(hash);
};

// ─── SAC TRANSFER ─────────────────────────────────────────────────────────────

/** Transfer XLM to one recipient via the Soroban Native Asset Contract. */
export const sacTransfer = (sender, recipient, stroops, options) =>
  callContract(
    sender,
    'transfer',
    [
      nativeToScVal(Address.fromString(sender), { type: 'address' }),
      nativeToScVal(Address.fromString(recipient), { type: 'address' }),
      nativeToScVal(stroops, { type: 'i128' }),
    ],
    options
  );
