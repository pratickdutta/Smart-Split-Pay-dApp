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

// The testnet native asset (XLM) contract. Fixed: the interface always says XLM.
export const CONTRACT_ID = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

const sorobanServer = new rpc.Server(
  'https://soroban-testnet.stellar.org',
  { allowHttp: false }
);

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
  const signedXdr = await sign(preparedTx.toXDR(), publicKey);
  const signedTx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);

  onStage('sending');
  const hash = signedTx.hash().toString('hex');
  // After this time the network can no longer apply the transaction.
  const deadline = Number(signedTx.timeBounds.maxTime) * 1000 + 10_000;
  let queued = false;
  while (Date.now() < deadline) {
    if (!queued) {
      // Resending the same signed envelope keeps the same hash, so it cannot pay twice.
      const sent = await sorobanServer.sendTransaction(signedTx).catch(() => null);
      if (sent?.status === 'ERROR') {
        const code = sent.errorResult?.result().switch().name;
        throw new Error(code === 'txTooLate' ? 'The approval took too long and expired.' : 'The network rejected the transaction.');
      }
      queued = sent?.status === 'PENDING' || sent?.status === 'DUPLICATE';
    }
    await new Promise((r) => setTimeout(r, 2000));
    const got = await sorobanServer.getTransaction(hash).catch(() => null);
    if (got?.status === rpc.Api.GetTransactionStatus.SUCCESS) return { hash };
    if (got?.status === rpc.Api.GetTransactionStatus.FAILED) throw new Error('The transaction failed on the network.');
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
