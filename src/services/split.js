import { StrKey } from '@stellar/stellar-sdk';

export const STROOPS_PER_XLM = 10_000_000n;

/** "12.5" -> 125000000n. null unless it is a positive decimal with at most 7 places. */
export function toStroops(xlm) {
  const m = /^(\d{0,12})(?:\.(\d{0,7}))?$/.exec(String(xlm).trim());
  if (!m || (!m[1] && !m[2])) return null;
  const stroops = BigInt(m[1] || '0') * STROOPS_PER_XLM + BigInt((m[2] || '').padEnd(7, '0'));
  return stroops > 0n ? stroops : null;
}

export function formatStroops(stroops) {
  const frac = (stroops % STROOPS_PER_XLM).toString().padStart(7, '0').replace(/0+$/, '');
  return `${stroops / STROOPS_PER_XLM}${frac ? `.${frac}` : ''}`;
}

/** Each payee's share, rounded down. The sender absorbs the remainder. */
export function shareStroops(totalStroops, people) {
  return totalStroops / BigInt(people);
}

/** One message (or '') per payee. Empty input is not flagged until submit. */
export function payeeErrors(payees, sender) {
  const trimmed = payees.map(p => p.trim());
  return trimmed.map((p, i) => {
    if (!p) return '';
    if (!StrKey.isValidEd25519PublicKey(p)) return 'This is not a valid Stellar address. It should start with G and have 56 characters.';
    if (p === sender) return 'This is your own address. Your share already stays with you.';
    const first = trimmed.indexOf(p);
    return first === i ? '' : `This is the same address as payee ${first + 1}.`;
  });
}

export function amountError(total, people) {
  const value = total.trim();
  if (!value) return 'Enter the total bill.';
  if (value.includes(',')) return 'Use a point for decimals and no commas.';
  if (/^-/.test(value) || /^0*\.?0*$/.test(value)) return 'Enter an amount above 0.';
  if (/^\d*\.\d{8,}$/.test(value)) return 'Use 7 decimal places or fewer.';
  const stroops = toStroops(value);
  if (stroops === null) return 'Enter a number, such as 120 or 45.50.';
  return shareStroops(stroops, people) === 0n ? `This total is too small to split between ${people} people.` : '';
}

/** Plain wording for a failed transfer. Raw SDK errors stay in the console. */
export function failureReason(error) {
  const msg = `${error?.message || ''} ${JSON.stringify(error?.response?.data || '')}`.toLowerCase();
  // The app's own messages come first: "rejected the transaction" also matches /reject/.
  if (/failed on the network|network rejected the transaction/.test(msg)) return 'The network rejected this payment. No XLM was sent to this person.';
  if (/too_late|too long and expired/.test(msg)) return 'The approval took too long and expired. Try again.';
  // Error codes of the native asset contract.
  if (/error\(contract, #10\)/.test(msg)) return 'Your balance is too low for this payment.';
  if (/error\(contract, #14\)/.test(msg)) return 'This address is new and needs a first payment of at least 1 XLM.';
  if (/reject|declin|denied|cancel|closed/.test(msg)) return 'You did not approve this payment. No XLM was sent.';
  if (/underfunded|insufficient|resulting balance is not within/.test(msg)) return 'Your balance is too low for this payment.';
  if (/account entry is missing|account does not exist|no account/.test(msg)) return 'This account does not exist on testnet yet. Ask the payee to fund it, then try again.';
  if (/not installed|not connected|locked|extension/.test(msg)) return 'Your wallet did not respond. Unlock it, then try again.';
  if (/network error|fetch|timeout/.test(msg)) return 'Could not reach the Stellar network. No XLM was sent.';
  return 'This payment did not go through. Try again.';
}

/**
 * Pays each unpaid row in turn and reports progress. Stops at the first failure or
 * unconfirmed transfer so nothing is signed after something went wrong.
 * Rows already `paid` or `unconfirmed` are never sent again.
 */
export async function payRows(rows, transfer, onChange) {
  const next = rows.map(r => ({ ...r, ...(r.status === 'failed' && { status: 'waiting', error: undefined }) }));
  // Untried rows first, so one bad address cannot block everyone behind it on every retry.
  const order = [...rows.keys()].sort((a, b) => (rows[a].status === 'failed') - (rows[b].status === 'failed'));
  const update = (i, patch) => {
    next[i] = { ...next[i], ...patch };
    onChange([...next]);
  };
  for (const i of order) {
    if (next[i].status !== 'waiting') continue;
    update(i, { status: 'preparing' });
    try {
      const { hash } = await transfer(next[i].address, status => update(i, { status }));
      update(i, { status: 'paid', hash });
    } catch (error) {
      console.error(error);
      // A hash with `unconfirmed` means the network may still apply it.
      update(i, error.hash && error.unconfirmed ? { status: 'unconfirmed', hash: error.hash } : { status: 'failed', error });
      break;
    }
  }
  return next;
}
