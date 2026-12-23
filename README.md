# Smart Split Pay

Split a bill and pay each person their share in XLM from your own Stellar wallet. Runs on the Stellar **testnet**: no real money.

[Live demo](https://smart-split-ebon.vercel.app/) (shows the previous design until this version is deployed)

![Landing page](screenshots/landing.png)

## Problem

One person pays the bill and then chases everyone, or does the arithmetic and sends several transfers by hand, losing track of which ones went through.

## Objectives

- Exact shares, with no rounding surprises.
- One clear status per person, and a retry that cannot pay someone twice.
- Non-custodial: the app never holds keys or funds.

## Features

- Connect Freighter, LOBSTR, Albedo or xBull.
- Balance, including unfunded and error states.
- Split between 2 and 10 people, to 7 decimal places.
- Address checks before signing (format, your own address, duplicates, pasted secret keys).
- Per-person payment status, retry of unpaid people only, explorer links.
- Your own recent payments.

![All paid](screenshots/paid.png)
![Partial payment and retry](screenshots/partial-retry.png)

## Technology

React 19, Vite, Tailwind CSS, `@stellar/stellar-sdk`, Stellar Wallets Kit, Vitest.

## Architecture

The app is a static single page. It talks to Stellar Horizon (balance, history) and Soroban RPC (simulate, submit, confirm). Each share is one `transfer` call on the native asset contract, signed in the wallet. There is no backend.

**Payments are not atomic.** Each person is a separate transaction. If one fails the run stops, earlier payments stand, and you can retry the rest.

## Structure

```text
src/
  App.jsx        layouts and session
  components/    form, payment run, balance, history, wallet dialog
  services/      Stellar calls, split maths, formatting
contracts/       experimental Rust contract, not used by the app
```

## Setup and development

Node.js 22 or newer.

```bash
git clone https://github.com/pratickdutta/Smart-Split-Pay-dApp.git
cd Smart-Split-Pay-dApp
npm ci
npm run dev
```

Get test XLM at [lab.stellar.org/account/fund](https://lab.stellar.org/account/fund).

## Environment

`VITE_CONTRACT_ID` (optional): asset contract to call. Defaults to the testnet XLM contract. `VITE_` values are public.

## Build and test

```bash
npm run build      # output in dist/
npm test
npm run lint
```

## Deployment

Any static host. On Vercel: framework Vite, output `dist`.

## Known limitations

- Testnet only.
- One signature per payee.
- An unconfirmed payment must be checked on the explorer by hand; the app will not resend it.
- The contract in `contracts/` is incomplete and undeployed.
- The JavaScript bundle is large, mostly the Stellar SDK and wallet kit.
- Real wallet extensions were not tested in the automated run.
