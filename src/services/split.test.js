// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { toStroops, formatStroops, shareStroops, payeeErrors, payRows } from './split';

describe('amounts', () => {
  it('parses XLM exactly', () => {
    expect(toStroops('12.5')).toBe(125000000n);
    expect(toStroops('.0000001')).toBe(1n);
    for (const bad of ['', '.', '0', '-1', '1e3', '1.00000001', 'abc']) expect(toStroops(bad)).toBeNull();
  });
  it('splits without exceeding the total', () => {
    const share = shareStroops(toStroops('10'), 3);
    expect(formatStroops(share)).toBe('3.3333333');
    expect(share * 3n <= toStroops('10')).toBe(true);
  });
});

describe('payee validation', () => {
  it('flags bad, own and duplicate addresses', () => {
    const me = Keypair.random().publicKey();
    const a = Keypair.random().publicKey();
    const [ok, bad, own, dup, empty] = payeeErrors([a, 'GABC', me, a, ''], me);
    expect(ok).toBe('');
    expect(bad).toMatch(/not a valid Stellar address/);
    expect(own).toMatch(/your own/);
    expect(dup).toMatch(/same address/);
    expect(empty).toBe('');
  });
});

describe('payRows', () => {
  const rows = () => ['a', 'b', 'c'].map(address => ({ address, status: 'waiting' }));

  it('stops at a failure and retries only unpaid rows', async () => {
    const sent = [];
    let failB = true;
    const transfer = async (address) => {
      if (address === 'b' && failB) throw new Error('declined');
      sent.push(address);
      return { hash: `h-${address}` };
    };
    const first = await payRows(rows(), transfer, () => {});
    expect(first.map(r => r.status)).toEqual(['paid', 'failed', 'waiting']);
    failB = false;
    const second = await payRows(first, transfer, () => {});
    expect(second.map(r => r.status)).toEqual(['paid', 'paid', 'paid']);
    expect(sent).toEqual(['a', 'c', 'b']);
  });

  it('never resends an unconfirmed transfer', async () => {
    const sent = [];
    const transfer = async (address) => {
      sent.push(address);
      if (address === 'a') throw Object.assign(new Error('timeout'), { hash: 'h', unconfirmed: true });
      return { hash: 'x' };
    };
    const first = await payRows(rows(), transfer, () => {});
    expect(first[0].status).toBe('unconfirmed');
    await payRows(first, transfer, () => {});
    expect(sent).toEqual(['a', 'b', 'c']);
  });
});

describe('retry order', () => {
  it('pays untried rows before the one that failed', async () => {
    const sent = [];
    const rows = [{ address: 'bad', status: 'failed' }, { address: 'b', status: 'waiting' }];
    await payRows(rows, async (a) => { sent.push(a); return { hash: a }; }, () => {});
    expect(sent).toEqual(['b', 'bad']);
  });
});
