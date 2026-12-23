import { Horizon } from "@stellar/stellar-sdk";
// Initialize Stellar SDK for Testnet
const server = new Horizon.Server("https://horizon-testnet.stellar.org");

// ── Balance (shared White + Yellow Belt) ─────────────────────────────────────
export const getAccountBalance = async (publicKey) => {
  try {
    const account = await server.loadAccount(publicKey);
    const nativeBalance = account.balances.find((b) => b.asset_type === "native");
    return nativeBalance ? nativeBalance.balance : "0.00";
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return "Unfunded Account";
    }
    throw error;
  }
};

export { disconnectKit } from "./walletKit";

// ── Recent payments of one account (classic payments and contract transfers) ──
export const getRecentPayments = async (publicKey, limit = 10) => {
  let page;
  try {
    page = await server.payments().forAccount(publicKey).order("desc").limit(limit).call();
  } catch (error) {
    if (error.response?.status === 404) return []; // unfunded account
    throw error;
  }
  return page.records.flatMap((r) => {
    const changes = r.type === "invoke_host_function" ? r.asset_balance_changes || [] : [r];
    return changes.flatMap((c, i) => {
      const from = c.from || r.funder || r.source_account;
      const to = c.to || r.account || r.into;
      const amount = c.amount || r.starting_balance;
      if (!amount || (from !== publicKey && to !== publicKey)) return [];
      const sent = from === publicKey;
      return [{
        id: `${r.id}-${i}`,
        sent,
        amount,
        asset: c.asset_type === "native" || r.type === "create_account" ? "XLM" : c.asset_code || "XLM",
        counterparty: sent ? to : from,
        time: r.created_at,
        hash: r.transaction_hash,
      }];
    });
  });
};
