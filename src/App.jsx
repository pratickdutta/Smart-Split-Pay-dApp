import { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import WalletConnect from './components/WalletConnect';
import WalletModal from './components/WalletModal';
import BalanceCard from './components/BalanceCard';
import ContractPanel from './components/ContractPanel';
import ActivityFeed from './components/ActivityFeed';
import AmountFields from './components/AmountFields';
import { getAccountBalance, disconnectKit } from './services/stellar';
import { StellarWalletsKit, initKit } from './services/walletKit';
import { CONTRACT_ID } from './services/soroban';
import { explorer, formatXlm } from './services/format';
import { formatStroops, shareStroops, toStroops } from './services/split';

const saved = () => {
  const address = localStorage.getItem('smartsplit_address');
  const type = localStorage.getItem('smartsplit_walletType');
  if (!address || !type) return null;
  initKit();
  StellarWalletsKit.setWallet(type);
  return address;
};

const focusHeading = () => setTimeout(() => document.querySelector('h1')?.focus(), 0);

const STEPS = [
  ['Connect a wallet', 'Use Freighter, LOBSTR, Albedo or xBull.'],
  ['Add the addresses', 'Enter the total and one Stellar address for each person you are paying.'],
  ['Approve each payment', 'Your wallet asks once per person. You see each payment go through and get a link to it.'],
];

const FACTS = [
  ['Each person is paid separately', 'If one payment fails, the others are not reversed. You can retry only the unpaid ones.'],
  ['Your keys stay in your wallet', 'Smart Split Pay prepares each payment. Only you can approve it.'],
  ['This is a test network', 'You need a testnet account with test XLM. You can get some for free.'],
];

export default function App() {
  const [publicKey, setPublicKey] = useState(saved);
  const [balance, setBalance] = useState({ state: 'loading' });
  const [picking, setPicking] = useState(false);
  const [runState, setRunState] = useState('idle');
  const [version, setVersion] = useState(0);
  // Landing example values. They carry over only when the visitor edits them.
  const [split, setSplit] = useState(() => ({ total: publicKey ? '' : '120', people: 4, edited: false }));

  const refresh = useCallback(() => setVersion(v => v + 1), []);

  useEffect(() => {
    if (!publicKey) return;
    let stale = false;
    setBalance(b => ({ ...b, refreshing: true }));
    getAccountBalance(publicKey)
      .then(value => { if (!stale) setBalance(value === 'Unfunded Account' ? { state: 'unfunded' } : { state: 'ok', value }); })
      .catch(() => { if (!stale) setBalance({ state: 'error' }); });
    return () => { stale = true; };
  }, [publicKey, version]);

  const connected = (address, walletType) => {
    localStorage.setItem('smartsplit_address', address);
    localStorage.setItem('smartsplit_walletType', walletType);
    setPicking(false);
    setBalance({ state: 'loading' });
    if (!split.edited) setSplit({ total: '', people: 4, edited: false });
    setPublicKey(address);
    focusHeading();
  };

  const disconnect = () => {
    disconnectKit();
    ['smartsplit_address', 'smartsplit_walletType', 'smartsplit_events'].forEach(k => localStorage.removeItem(k));
    setPublicKey(null);
    setSplit({ total: '120', people: 4, edited: false });
    setRunState('idle');
    focusHeading();
  };

  const setTotal = (total) => setSplit(s => ({ ...s, total, edited: true }));
  const setPeople = (people) => setSplit(s => ({ ...s, people, edited: true }));
  const stroops = toStroops(split.total);
  const each = stroops === null ? null : shareStroops(stroops, split.people);

  return (
    <div className="mx-auto flex min-h-screen max-w-[1120px] flex-col px-4 sm:px-6 lg:px-8">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-surface focus:p-3">Skip to main content</a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
        <div className="flex min-h-12 items-center gap-2">
          <img src="/favicon.svg" alt="" width="28" height="20" />
          <span className="font-bold">Smart Split Pay</span>
          <span className="rounded border border-control px-2 py-0.5 text-sm font-medium text-ink-2">Testnet</span>
        </div>
        {publicKey
          ? <WalletConnect publicKey={publicKey} onDisconnect={disconnect} runState={runState} />
          : <button type="button" className="btn btn-secondary hidden sm:inline-flex" onClick={() => setPicking(true)}>Connect wallet</button>}
      </header>

      <main id="main" className="flex-1 py-8 sm:py-12">
        {publicKey ? (
          <div className="mx-auto grid max-w-[640px] gap-12 lg:max-w-none lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
            <div className="order-2 lg:order-1">
              <ContractPanel
                key={publicKey} publicKey={publicKey} balance={balance}
                total={split.total} count={split.people} onTotal={setTotal} onCount={setPeople}
                onFinished={refresh} onRunning={setRunState}
              />
            </div>
            {/* Below 1024px the balance sits above the form and payments below it. */}
            <div className="contents lg:order-2 lg:block lg:space-y-12">
              <div className="order-1"><BalanceCard balance={balance} onRefresh={refresh} /></div>
              <div className="order-3"><ActivityFeed key={publicKey} publicKey={publicKey} version={version} /></div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[640px] space-y-12 lg:max-w-none lg:space-y-[72px]">
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
              <div>
                <h1 tabIndex={-1} className="text-[2.125rem] font-bold leading-[2.375rem] tracking-tight sm:text-5xl sm:leading-[3.25rem]">Split a bill and pay everyone their share</h1>
                <p className="mt-4 max-w-[60ch] text-lg text-ink-2">Enter the total, choose how many people are sharing it, and send each person their part in XLM, from your own Stellar wallet.</p>
                <button id="connect-wallet-button" type="button" className="btn btn-primary mt-6 w-full sm:w-auto" onClick={() => setPicking(true)}>Connect wallet</button>
                <p className="mt-3 text-sm text-ink-2">Runs on the Stellar testnet. Test XLM has no real value.</p>
              </div>
              <section className="sheet space-y-4" aria-labelledby="try-h">
                <h2 id="try-h" className="text-2xl font-bold tracking-tight">Try a split</h2>
                <AmountFields total={split.total} people={split.people} onTotal={setTotal} onPeople={setPeople} />
                {each !== null && (
                  <p className="text-ink-2">You keep {formatXlm(formatStroops(stroops - each * BigInt(split.people - 1)))} XLM and send {formatXlm(formatStroops(each * BigInt(split.people - 1)))} XLM.</p>
                )}
                <button type="button" className="btn btn-primary w-full" onClick={() => setPicking(true)}>Connect wallet to pay</button>
              </section>
            </div>
            <section aria-labelledby="how-h">
              <h2 id="how-h" className="text-lg font-semibold">How it works</h2>
              <ol className="mt-6 grid gap-6 lg:grid-cols-3">
                {STEPS.map(([title, text], i) => (
                  <li key={title}>
                    <span className="text-lg font-semibold text-petrol">{i + 1}</span>
                    <h3 className="mt-1 text-lg font-semibold">{title}</h3>
                    <p className="mt-1 text-ink-2">{text}</p>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="before-h">
              <h2 id="before-h" className="text-lg font-semibold">Before you start</h2>
              <dl className="mt-4 divide-y divide-line">
                {FACTS.map(([term, text], i) => (
                  <div key={term} className="grid gap-1 py-4 lg:grid-cols-12 lg:gap-6">
                    <dt className="font-semibold lg:col-span-4">{term}</dt>
                    <dd className="text-ink-2 lg:col-span-8">
                      {text}
                      {i === 2 && <> <a className="link" href="https://lab.stellar.org/account/fund" target="_blank" rel="noopener noreferrer">Get test XLM <ExternalLink size={14} aria-hidden="true" /></a></>}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        )}
      </main>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-line py-6 text-sm text-ink-2">
        <span>Built on Stellar. Testnet only.</span>
        <a className="link" href={explorer('contract', CONTRACT_ID)} target="_blank" rel="noopener noreferrer">
          View the contract on the explorer <ExternalLink size={14} aria-hidden="true" />
        </a>
      </footer>

      {picking && !publicKey && <WalletModal onConnected={connected} onClose={() => setPicking(false)} />}
    </div>
  );
}
