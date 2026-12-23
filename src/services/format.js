/** 10000.0000000 -> "10,000.00": 2 to 7 decimals, exact for Stellar amounts. */
export function formatXlm(value) {
  const [int, frac = ''] = String(value).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${frac.replace(/0+$/, '').padEnd(2, '0')}`;
}

export const shortAddress = (a = '') => `${a.slice(0, 6)}…${a.slice(-6)}`;

export const explorer = (kind, id) => `https://stellar.expert/explorer/testnet/${kind}/${id}`;

export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const clampPeople = (n) => Math.min(10, Math.max(2, parseInt(n, 10) || 2));
