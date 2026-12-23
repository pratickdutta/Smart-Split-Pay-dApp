import { ExternalLink, RefreshCw } from 'lucide-react';
import { formatXlm } from '../services/format';

/** balance: { state: 'loading' | 'ok' | 'error' | 'unfunded', value, refreshing } */
export default function BalanceCard({ balance, onRefresh }) {
  const { state, value, refreshing } = balance;
  return (
    <section aria-labelledby="balance-h" aria-busy={state === 'loading'}>
      <div className="flex items-center justify-between border-b border-line pb-1">
        <h2 id="balance-h" className="text-sm font-medium text-ink-2">Balance</h2>
        <button type="button" className="icon-btn" aria-label="Refresh balance" onClick={onRefresh}>
          <RefreshCw size={16} aria-hidden="true" className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="pt-3">
        {state === 'loading' && <div className="skeleton h-10 w-44" />}
        {(state === 'ok' || state === 'unfunded') && (
          <p className="text-[2rem] font-semibold leading-10 [overflow-wrap:anywhere] sm:text-[2.5rem]">
            {state === 'ok' ? formatXlm(value) : '0'} <span className="text-xl font-medium text-ink-2">XLM</span>
          </p>
        )}
        {state === 'error' && (
          <p>Could not load your balance. <button type="button" className="btn-text" onClick={onRefresh}>Try again</button></p>
        )}
        {state === 'unfunded' && (
          <div className="mt-3 rounded-lg bg-warn-tint px-4 py-3 text-sm">
            <p><strong>This account is not funded yet.</strong> Copy your address, get free test XLM, then refresh your balance.</p>
            <a className="link" href="https://lab.stellar.org/account/fund" target="_blank" rel="noopener noreferrer">
              Get test XLM <ExternalLink size={14} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
