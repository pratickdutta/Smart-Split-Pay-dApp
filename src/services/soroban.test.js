// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, Keypair, TransactionBuilder, Networks, rpc } from '@stellar/stellar-sdk';
import { callContract } from './soroban';
import { failureReason } from './split';

// Assembly needs real simulation data, so pass the transaction through.
vi.mock('@stellar/stellar-sdk', async (original) => {
  const sdk = await original();
  return { ...sdk, rpc: { ...sdk.rpc, assembleTransaction: (tx) => ({ build: () => tx }) } };
});

const me = Keypair.random();
const sign = async (xdr) => {
  const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
  tx.sign(me);
  return tx.toXDR();
};
const server = rpc.Server.prototype;
const run = async () => {
  const result = callContract(me.publicKey(), 'transfer', [], { sign }).catch((e) => e);
  await vi.advanceTimersByTimeAsync(200_000);
  return result;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(server, 'getAccount').mockResolvedValue(new Account(me.publicKey(), '1'));
  vi.spyOn(server, 'simulateTransaction').mockResolvedValue({});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('callContract', () => {
  it('still finds a transaction whose send request threw', async () => {
    vi.spyOn(server, 'sendTransaction').mockRejectedValue(new Error('socket'));
    vi.spyOn(server, 'getTransaction').mockResolvedValue({ status: 'SUCCESS' });
    expect((await run()).hash).toMatch(/^[a-f0-9]{64}$/);
  });
  it('resends the same transaction when asked to try again later', async () => {
    const send = vi.spyOn(server, 'sendTransaction')
      .mockResolvedValueOnce({ status: 'TRY_AGAIN_LATER' }).mockResolvedValue({ status: 'PENDING' });
    vi.spyOn(server, 'getTransaction').mockResolvedValueOnce({ status: 'NOT_FOUND' }).mockResolvedValue({ status: 'SUCCESS' });
    await run();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0].hash()).toEqual(send.mock.calls[1][0].hash());
  });
  it('reports a rejection as the network, not the user', async () => {
    vi.spyOn(server, 'sendTransaction').mockResolvedValue({ status: 'ERROR' });
    expect(failureReason(await run())).toMatch(/network rejected/);
  });
  it('says unconfirmed only after the transaction has expired', async () => {
    vi.spyOn(server, 'sendTransaction').mockResolvedValue({ status: 'PENDING' });
    vi.spyOn(server, 'getTransaction').mockResolvedValue({ status: 'NOT_FOUND' });
    const started = Date.now();
    const error = await run();
    expect(error.unconfirmed).toBe(true);
    expect(Date.now() - started).toBeGreaterThan(120_000);
  });
});

describe('failureReason', () => {
  it.each([
    ['user declined the prompt', /did not approve/],
    ['The transaction failed on the network.', /network rejected/],
    ['The approval took too long and expired.', /expired/],
    ['Simulation failed: HostError: Error(Contract, #10)', /balance is too low/],
    ['Simulation failed: HostError: Error(Contract, #14)', /at least 1 XLM/],
    ['boom', /did not go through/],
  ])('%s', (message, expected) => expect(failureReason(new Error(message))).toMatch(expected));
});
