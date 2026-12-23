import { useEffect, useRef, useState } from 'react';
import { Check, Circle, CircleX, Clock, ExternalLink, LoaderCircle, PenLine, TriangleAlert } from 'lucide-react';
import { sacTransfer } from '../services/soroban';
import { amountError, failureReason, formatStroops, payeeErrors, payRows, shareStroops, toStroops } from '../services/split';
import { explorer, formatXlm, shortAddress } from '../services/format';
import AmountFields, { FieldError } from './AmountFields';
import SplitBar from './SplitBar';

const xlm = (stroops) => formatXlm(formatStroops(stroops));
const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;

export default function ContractPanel({ publicKey, balance, total, count, onTotal, onCount, onFinished, onRunning }) {
  const [payees, setPayees] = useState(Array(9).fill(''));
  const [touched, setTouched] = useState({});
  const [secretCleared, setSecretCleared] = useState(null);
  const [run, setRun] = useState(null); // { rows, share }
  const [busy, setBusy] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [announce, setAnnounce] = useState('');
  const heading = useRef(null);

  const active = payees.slice(0, count - 1);
  const errors = payeeErrors(active, publicKey);
  const stroops = toStroops(total);
  const share = stroops === null ? 0n : shareStroops(stroops, count);
  const send = share * BigInt(count - 1);
  const have = balance.state === 'ok' ? toStroops(balance.value) ?? 0n : null;
  const overBalance = have !== null && send > have ? `You would send ${xlm(send)} XLM, but your balance is ${xlm(have)} XLM.` : '';
  const totalError = touched.total ? amountError(total, count) || overBalance : '';
  const nearlyEmpty = have !== null && send > 0n && !overBalance && have - send < BigInt(10_000_000 + 1_000_000 * (count - 1));
  const blocked = balance.state === 'unfunded' ? 'Fund your account to make a payment.'
    : balance.state === 'error' ? 'Load your balance to make a payment.' : '';

  const payeeMessage = (i) => {
    if (secretCleared === i) return 'This looks like a secret key, so we cleared it. Never share it. Enter the public address, which starts with G.';
    if (!touched[i]) return '';
    return active[i].trim() ? errors[i] : `Enter an address for payee ${i + 1}.`;
  };

  const setPayee = (i, value) => {
    const secret = /^\s*S[A-Z2-7]{55}\s*$/i.test(value);
    setSecretCleared(secret ? i : null);
    setPayees(p => p.map((v, j) => (j === i ? (secret ? '' : value) : v)));
  };

  // Leaving while anyone is unpaid loses the record of who was paid.
  const unfinished = !!run && run.rows.some(r => r.status !== 'paid');
  useEffect(() => { onRunning(busy ? 'running' : unfinished ? 'unfinished' : 'idle'); }, [busy, unfinished, onRunning]);

  useEffect(() => {
    if (!unfinished) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unfinished]);

  const execute = async (rows, amount) => {
    setBusy(true);
    setConfirmNew(false);
    setTimeout(() => heading.current?.focus(), 0);
    const seen = rows.map(r => r.status);
    try {
      await payRows(
        rows,
        (to, onStage) => sacTransfer(publicKey, to, amount, { onStage }),
        (next) => {
          setRun({ rows: next, share: amount });
          next.forEach((r, i) => {
            if (seen[i] === r.status) return;
            seen[i] = r.status;
            if (r.status === 'signing') setAnnounce(`Approve the payment to payee ${i + 1} in your wallet.`);
            if (r.status === 'paid') setAnnounce(`Payee ${i + 1} paid.`);
            if (r.status === 'failed') setAnnounce(`Payee ${i + 1} not paid. ${failureReason(r.error)}`);
            if (r.status === 'unconfirmed') setAnnounce(`Payee ${i + 1} not confirmed. Check the explorer before you pay again.`);
          });
          if (next.every(r => r.status === 'paid')) setAnnounce('Everyone is paid.');
        },
      );
    } finally {
      setBusy(false);
      onFinished();
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (blocked || balance.state === 'loading') return;
    setTouched({ total: true, ...Object.fromEntries(active.map((_, i) => [i, true])) });
    if (amountError(total, count) || overBalance) return document.getElementById('total').focus();
    const bad = active.findIndex((p, i) => !p.trim() || errors[i]);
    if (bad >= 0) return document.getElementById(`payee-${bad}`).focus();
    const rows = active.map(p => ({ address: p.trim(), status: 'waiting' }));
    setRun({ rows, share });
    execute(rows, share);
  };

  const startOver = () => {
    setRun(null);
    setPayees(Array(9).fill(''));
    setTouched({});
    setAnnounce('');
    onTotal('');
    setTimeout(() => document.getElementById('total')?.focus(), 0);
  };

  return (
    <div className="sheet">
      <p role="status" className="sr-only">{announce}</p>
      {run ? (
        <Run
          run={run} busy={busy} heading={heading} confirmNew={confirmNew}
          onRetry={() => execute(run.rows, run.share)}
          onEdit={() => { setRun(null); setTimeout(() => document.querySelector('h1')?.focus(), 0); }}
          onNew={() => (run.rows.every(r => r.status === 'paid') || confirmNew ? startOver() : setConfirmNew(true))}
          onKeep={() => setConfirmNew(false)}
        />
      ) : (
        <form id="contract-transfer-form" noValidate onSubmit={submit} className="space-y-6">
          <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight">Split a bill</h1>
          <AmountFields
            total={total} people={count} onTotal={onTotal} onPeople={onCount} error={totalError}
            onBlurTotal={() => total && setTouched(t => ({ ...t, total: true }))}
          />
          {nearlyEmpty && (
            <Warning>This leaves almost no XLM. Stellar keeps at least 1 XLM in your account and charges a small fee per payment, so some payments may fail.</Warning>
          )}
          <fieldset className="space-y-6 border-t border-line pt-6">
            <legend className="float-left mb-2 w-full text-lg font-semibold">Who are you paying?</legend>
            {active.map((value, i) => {
              const message = payeeMessage(i);
              return (
                <div key={i} className="clear-both">
                  <div className="flex justify-between gap-3 text-sm">
                    <label htmlFor={`payee-${i}`} className="font-medium">Payee {i + 1}</label>
                    <span className="min-w-0 text-ink-2">{share > 0n ? `${xlm(share)} XLM` : ''}</span>
                  </div>
                  <div className="relative mt-2">
                    <input
                      id={`payee-${i}`} type="text" placeholder="Address starting with G"
                      autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={80}
                      value={value} onChange={e => setPayee(i, e.target.value)}
                      onBlur={() => { setPayee(i, value.trim()); if (value.trim()) setTouched(t => ({ ...t, [i]: true })); }}
                      aria-invalid={!!message} aria-describedby={message ? `payee-${i}-error` : undefined}
                      className="field pr-10 font-mono"
                    />
                    {value.trim() && !errors[i] && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-petrol">
                        <Check size={16} aria-hidden="true" /><span className="sr-only">Valid address</span>
                      </span>
                    )}
                  </div>
                  {message && <FieldError id={`payee-${i}-error`}>{message}</FieldError>}
                </div>
              );
            })}
          </fieldset>
          <div className="space-y-4 border-t border-line pt-6">
            <dl className="flex flex-wrap justify-between gap-x-6 gap-y-2">
              <div><dt className="text-sm text-ink-2">You send</dt><dd className="font-semibold">{xlm(send)} XLM</dd></div>
              <div><dt className="text-sm text-ink-2">You keep</dt><dd className="font-semibold">{xlm(stroops === null ? 0n : stroops - send)} XLM</dd></div>
            </dl>
            <button id="contract-transfer-btn" type="submit" className="btn btn-primary w-full" disabled={!!blocked || balance.state === 'loading'}>
              Pay {people(count - 1)}{send > 0n ? ` ${xlm(send)} XLM` : ''}
            </button>
            <p className="text-sm text-ink-2">
              {blocked || (count === 2 ? 'Your wallet will ask you to approve the payment.' : `Your wallet will ask you to approve ${count - 1} payments, one at a time.`)}
            </p>
          </div>
        </form>
      )}
    </div>
  );
}

function Warning({ children }) {
  return (
    <p className="flex gap-3 rounded-lg bg-warn-tint px-4 py-3 text-sm">
      <TriangleAlert size={20} className="shrink-0 text-warn" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

const STATUS = {
  waiting: [Circle, 'Waiting', ''],
  preparing: [LoaderCircle, 'Preparing', 'bg-petrol-tint'],
  signing: [PenLine, 'Approve in your wallet', 'bg-petrol-tint'],
  sending: [LoaderCircle, 'Sending', 'bg-petrol-tint'],
  paid: [Check, 'Paid', ''],
  failed: [CircleX, 'Not paid', 'bg-danger-tint'],
  unconfirmed: [Clock, 'Not confirmed', 'bg-warn-tint'],
};

function Run({ run, busy, heading, confirmNew, onRetry, onEdit, onNew, onKeep }) {
  const { rows, share } = run;
  const n = rows.length;
  const paid = rows.filter(r => r.status === 'paid').length;
  const unsure = rows.filter(r => r.status === 'unconfirmed').length;
  const open = rows.filter(r => r.status === 'failed' || r.status === 'waiting');
  const current = rows.findIndex(r => ['preparing', 'signing', 'sending'].includes(r.status));
  const lastPaid = rows.map(r => r.status).lastIndexOf('paid');

  let title, sub;
  if (busy) {
    title = `Paying ${Math.min(paid + 1, n)} of ${n}`;
    const state = rows[current]?.status;
    sub = state === 'signing' ? 'Approve the payment in your wallet.'
      : state === 'sending' ? `Sending ${xlm(share)} XLM to payee ${current + 1}. This can take up to a minute.`
      : `Preparing the payment to payee ${current + 1}.`;
  } else if (paid === n) {
    title = 'Everyone is paid'; sub = `You sent ${xlm(share * BigInt(n))} XLM to ${people(n)}.`;
  } else if (unsure) {
    title = `Check ${unsure} payment${unsure === 1 ? '' : 's'} before you continue`;
    sub = 'The network did not confirm in time. The money may already have been sent.';
  } else if (paid) {
    title = `${paid} of ${n} paid`; sub = `${xlm(share * BigInt(open.length))} XLM was not sent. Paid people will not be paid again.`;
  } else {
    title = 'Nobody has been paid yet'; sub = 'No XLM has been sent.';
  }

  const k = open.length;
  return (
    <div className="space-y-6">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-ink-2">{sub}</p>
      </div>
      <SplitBar people={n + 1} rows={rows} />
      <ol className="divide-y divide-line">
        {rows.map((row, i) => {
          const [Icon, label, tint] = STATUS[row.status];
          return (
            <li key={row.address} className={`-mx-3 px-3 py-3 ${tint}`}>
              <div className="flex flex-wrap justify-between gap-x-3">
                <span className="min-w-0 font-medium">Payee {i + 1} <span className="font-mono text-sm font-normal text-ink-2" title={row.address}>{shortAddress(row.address)}</span></span>
                <span className="min-w-0">{xlm(share)} XLM</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                <span className="flex items-center gap-1.5">
                  <Icon size={16} aria-hidden="true" className={Icon === LoaderCircle ? 'animate-spin' : ''} />{label}
                </span>
                {row.hash && (
                  <a id={i === lastPaid ? 'view-on-explorer' : undefined} className="link" href={explorer('tx', row.hash)} target="_blank" rel="noopener noreferrer">
                    View payment <ExternalLink size={14} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
              </div>
              {row.status === 'failed' && <p className="mt-1 text-sm">{failureReason(row.error)}</p>}
              {row.status === 'unconfirmed' && <p className="mt-1 text-sm">Sent, but not confirmed yet. Open the payment on the explorer before you pay again.</p>}
            </li>
          );
        })}
      </ol>
      {busy ? (
        <p className="text-sm text-ink-2">Keep this page open until all payments are finished.</p>
      ) : confirmNew ? (
        <div className="space-y-3">
          <p className="font-medium">{people(n - paid)} not confirmed as paid. Start again anyway?</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn btn-secondary" onClick={onNew}>Start a new split</button>
            <button type="button" className="btn btn-primary" onClick={onKeep}>Keep this one</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {k > 0 && (
            <button type="button" className="btn btn-primary w-full" onClick={onRetry}>
              {k === 1 ? `Pay payee ${rows.indexOf(open[0]) + 1}` : `Pay the ${k} unpaid people`} {xlm(share * BigInt(k))} XLM
            </button>
          )}
          {paid === n ? (
            <button type="button" className="btn btn-primary w-full" onClick={onNew}>Start a new split</button>
          ) : !paid && !unsure ? (
            <button type="button" className="btn btn-text w-full" onClick={onEdit}>Edit the split</button>
          ) : (
            <button type="button" className="btn btn-text w-full" onClick={onNew}>Start a new split</button>
          )}
        </div>
      )}
    </div>
  );
}
