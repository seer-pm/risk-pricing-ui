# Working on Riskline (risk-pricing-ui)

Read this before you start. Shared tools for every project (deploy script, test kit) are in `D:\Code\dev-kit`; its
README lists what they check. Browser checks live in `e2e/` and use that test kit (`yarn test:browser`).

## Rules from past work

- To test a Riskline trade without a chain copy:
  - use a headless browser with a pretend wallet on the deployed preview (test kit: `installPretendWallet`);
  - answer balance, receipt and pool requests in Playwright (`answerRpcRequests`), and decode the wallet's request.
- To test a local build, serve it under `https://risk.seer.pm` with a Playwright route to localhost (test kit:
  `proxyOrigin`). The chain service answers localhost with 403, and balances then read 0.
- To make a chain read fail, block it on every host, including the WalletConnect/Reown RPC (test kit:
  `failChainReads`). Otherwise the app falls back to that RPC and shows the real balance 0.
- Space presses 10+ seconds apart: the price index limits requests, which looks like an app bug.
- When testing QR-code wallets with a pretend WalletConnect phone in Node:
  - run each case in its own process;
  - at phone width, turn touch emulation off so Reown shows the QR code.
- A loading animation must also turn with "reduce motion" on. The kit stops every animation after one turn there, from
  the base layer, so the exception goes in that same layer (`src/app/globals.css`). Run `e2e/spinners.test.mjs` after a
  kit update or a new spinner.
- `e2e/trade-result.test.mjs` runs the trade dialogs on a private copy of Gnosis. It is skipped unless `ANVIL` names the
  anvil program; run it after any change to how a transaction is sent or reported.
- Run `e2e/board-outage.test.mjs` (after `yarn build`) when you change what `/api/board` reads. It fails each source in
  turn against the built server, with nothing real called.
- risk.seer.pm's Netlify project (`risk-pricing-ui`) is in the team account, not the manager's: the CLI reads its
  settings and deploys, but `logs` answers "Unauthorized". Someone with access to the team reads the function logs.
