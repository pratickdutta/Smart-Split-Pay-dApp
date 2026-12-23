import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, CircleAlert, LoaderCircle, Wallet, X } from 'lucide-react';
import { getSupportedWallets, StellarWalletsKit, initKit } from '../services/walletKit';

export default function WalletModal({ onConnected, onClose }) {
  const dialog = useRef(null);
  const [wallets, setWallets] = useState(null); // null = loading
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState('');
  const [installing, setInstalling] = useState(false);
  const firefox = navigator.userAgent.includes('Firefox');
  const store = firefox ? 'Firefox Add-ons' : 'Chrome Web Store';

  const close = () => (dialog.current.close ? dialog.current.close() : onClose());

  const load = useCallback(() => {
    getSupportedWallets()
      .then(list => setWallets([...list].sort((a, b) => b.isAvailable - a.isAvailable)))
      .catch(() => setWallets([]));
  }, []);

  useEffect(() => {
    dialog.current.showModal?.();
    load();
  }, [load]);

  const pick = async (wallet) => {
    setBusy(wallet.id);
    setProblem('');
    try {
      initKit();
      StellarWalletsKit.setWallet(wallet.id);
      // fetchAddress() opens the wallet's prompt; getAddress() only reads the kit's memory.
      const { address } = await StellarWalletsKit.fetchAddress();
      onConnected(address, wallet.id);
    } catch (err) {
      console.error(err);
      const rejected = /reject|declin|denied|cancel|closed/i.test(err?.message || '');
      setProblem(rejected ? 'Connection not approved. Choose a wallet to try again.'
        : `Could not connect to ${wallet.name}. Unlock it, check that it is set to testnet, then try again.`);
      setBusy(null);
    }
  };

  return (
    <dialog
      ref={dialog} aria-labelledby="wallet-h" onClose={onClose}
      onClick={e => e.target === e.currentTarget && close()}
      className="sheet-dialog w-[440px] max-h-[85dvh] overflow-y-auto rounded-2xl bg-surface p-0 text-ink shadow-dialog"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="wallet-h" tabIndex={-1} autoFocus className="text-2xl font-bold tracking-tight">{installing ? 'Install Freighter' : 'Connect a wallet'}</h2>
          <button type="button" id="wallet-modal-close" className="icon-btn -mr-2 -mt-2" aria-label="Close" onClick={close}><X size={20} aria-hidden="true" /></button>
        </div>

        {installing ? (
          <div className="mt-2 space-y-4">
            <p className="text-ink-2">Freighter is a browser extension. It is not installed in this browser.</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Install Freighter from the {store}.</li>
              <li>Create or import a Stellar account.</li>
              <li>Switch the network to Test Net.</li>
              <li>Reload this page and connect.</li>
            </ol>
            <a className="btn btn-primary w-full" target="_blank" rel="noopener noreferrer"
              href={firefox ? 'https://addons.mozilla.org/en-US/firefox/addon/freighter/' : 'https://chromewebstore.google.com/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk'}>
              Get Freighter from {store}
            </a>
            <button type="button" id="close-freighter-notice" className="btn btn-secondary w-full" onClick={() => setInstalling(false)}>Back to wallets</button>
          </div>
        ) : (
          <>
            <p className="mt-2 text-ink-2">Choose the wallet that holds your testnet account.</p>
            {problem && (
              <p role="alert" className="mt-4 flex gap-3 rounded-lg bg-danger-tint px-4 py-3 text-sm">
                <CircleAlert size={20} className="shrink-0 text-danger" aria-hidden="true" />{problem}
              </p>
            )}
            <div className="mt-4 divide-y divide-line">
              {wallets === null && <><span className="sr-only">Finding wallets</span>{[0, 1, 2, 3].map(i => <div key={i} className="py-2"><div className="skeleton h-12" /></div>)}</>}
              {wallets?.length === 0 && (
                <p className="py-4">Could not load the wallet list. Check your connection and try again. <button type="button" className="btn-text" onClick={() => { setWallets(null); load(); }}>Try again</button></p>
              )}
              {wallets?.map(w => {
                const freighterMissing = !w.isAvailable && w.id === 'freighter';
                const body = (
                  <>
                    {w.icon ? <img src={w.icon} alt="" className="h-8 w-8 shrink-0 object-contain" /> : <Wallet size={32} aria-hidden="true" />}
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block font-semibold">{w.name}</span>
                      <span className="block text-sm text-ink-2">{busy === w.id ? 'Waiting for approval' : w.isAvailable ? 'Ready to connect' : 'Not installed'}</span>
                    </span>
                  </>
                );
                if (w.isAvailable || freighterMissing) {
                  return (
                    <button key={w.id} type="button" id={`wallet-option-${w.id}`} disabled={!!busy}
                      onClick={() => (freighterMissing ? setInstalling(true) : pick(w))}
                      className="flex min-h-16 w-full items-center gap-3 py-2 enabled:hover:bg-sunk">
                      {body}
                      {busy === w.id ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
                    </button>
                  );
                }
                return (
                  <div key={w.id} className="flex min-h-16 items-center gap-3 py-2">
                    {body}
                    <a className="link" href={w.url} target="_blank" rel="noopener noreferrer">Install<span className="sr-only"> {w.name} (opens in a new tab)</span></a>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-sm text-ink-2">Smart Split Pay never sees your secret key.</p>
          </>
        )}
      </div>
    </dialog>
  );
}
