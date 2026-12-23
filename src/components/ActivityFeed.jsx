import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ExternalLink, RefreshCw } from 'lucide-react';
import { getRecentPayments } from '../services/stellar';
import { explorer, formatXlm, shortAddress, timeAgo } from '../services/format';

/** The connected account's own payments. `version` changes to force a reload. */
export default function ActivityFeed({ publicKey, version }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => { setLoading(true); setTick(t => t + 1); }, []);

  useEffect(() => {
    let stale = false;
    getRecentPayments(publicKey)
      .then(list => { if (!stale) { setItems(list); setFailed(false); } })
      .catch(() => { if (!stale) setFailed(true); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [publicKey, version, tick]);

  return (
    <section aria-labelledby="activity-h">
      <div className="flex items-center justify-between border-b border-line pb-1">
        <h2 id="activity-h" className="text-lg font-semibold">Your recent payments</h2>
        <button type="button" id="activity-feed-refresh" className="icon-btn" aria-label="Refresh payments" onClick={reload}>
          <RefreshCw size={16} aria-hidden="true" className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {!items && !failed && (
        <div className="space-y-3 pt-3" aria-busy="true">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-12" />)}</div>
      )}
      {failed && (
        <p className="pt-3 text-sm">
          {items ? 'Could not refresh. Showing earlier payments.' : <>Could not load your payments. <button type="button" className="btn-text" onClick={reload}>Try again</button></>}
        </p>
      )}
      {items?.length === 0 && (
        <p className="pt-3 text-sm text-ink-2"><strong className="block text-base text-ink">No payments yet.</strong>Payments you send and receive will be listed here.</p>
      )}
      {items?.length > 0 && (
        <>
          <ul className="divide-y divide-line">
            {items.map(p => {
              const Icon = p.sent ? ArrowUpRight : ArrowDownLeft;
              return (
                <li key={p.id} className="py-3">
                  <div className="flex flex-wrap justify-between gap-x-3">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
                      {p.sent ? 'Sent to' : 'Received from'} <span className="font-mono text-sm" title={p.counterparty}>{shortAddress(p.counterparty)}</span>
                    </span>
                    <span className={`ml-auto font-semibold ${p.sent ? '' : 'text-petrol'}`}>{p.sent ? '−' : '+'}{formatXlm(p.amount)} {p.asset}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 text-sm text-ink-2">
                    <time dateTime={p.time} title={new Date(p.time).toLocaleString()}>{timeAgo(p.time)}</time>
                    <a className="link" href={explorer('tx', p.hash)} target="_blank" rel="noopener noreferrer">
                      View payment <ExternalLink size={14} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
          <a className="link mt-2 text-sm" href={explorer('account', publicKey)} target="_blank" rel="noopener noreferrer">
            See all on the explorer <ExternalLink size={14} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
          </a>
        </>
      )}
    </section>
  );
}
