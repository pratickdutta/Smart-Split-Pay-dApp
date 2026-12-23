import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { shortAddress } from '../services/format';

/** Header controls for the connected wallet. */
export default function WalletConnect({ publicKey, onDisconnect, running }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(publicKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const Icon = copied ? Check : Copy;
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <span className="font-mono text-sm" title={publicKey}>{shortAddress(publicKey)}</span>
      <button type="button" className="icon-btn" aria-label="Copy address" onClick={copy}><Icon size={16} aria-hidden="true" /></button>
      <span role="status" className="sr-only">{copied ? 'Address copied' : ''}</span>
      <button id="disconnect-wallet-button" type="button" className="btn btn-secondary ml-auto" disabled={running} onClick={onDisconnect} aria-describedby={running ? 'no-disconnect' : undefined}>
        Disconnect
      </button>
      {running && <span id="no-disconnect" className="sr-only">You can disconnect when the payments finish.</span>}
    </div>
  );
}
