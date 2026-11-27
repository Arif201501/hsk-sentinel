# HSK Sentinel — AI Agent Trading on HSK Chain

**Hackathon:** HSK Chain Horizon Hackathon · Seoul — Track 1: AI Agent Trading
([DoraHacks](https://dorahacks.io/hackathon/hskchainseoul/detail))
**Deadline:** 3 Dec 2026, 13:00 KST = **11:00 WIB** (registration + submission close together)
**Demo Day:** 5 Dec 2026, Seoul (online pitch possible for teams outside Korea)
**Prize pool Track 1:** 6,000 USDT — 1st 3,000 / 2nd 2,000 / 3rd 1,000
**Winners must deploy on HSK Chain mainnet to claim a prize.**

## What it is

An autonomous trading agent for HSKSwap (the DEX on HSK Chain) with strict
risk controls and a conversational interface:

1. **Market monitor** — reads HSKSwap pool prices/reserves via RPC every
   block-batch, tracks momentum, mean reversion and cross-pool spreads.
2. **Signal engine** (`src/signals.js`, pure functions) — momentum crossover,
   Bollinger-style mean reversion, and spread/arbitrage detection between
   pools. Every signal carries a confidence score and a reason string.
3. **Risk engine** (`src/risk.js`, pure functions) — position sizing (max 5%
   of bankroll per trade by default), stop-loss −8%, take-profit +15%,
   max drawdown kill-switch (−20% → halt), 60 s cooldown after a loss,
   max 3 open positions. No trade executes without passing every check.
4. **Executor** (`src/executor.js`) — **paper-trading by default** (simulated
   fills against live pool prices, real P&L accounting, zero funds at risk).
   The on-chain swap path (HSKSwap router) is stubbed behind
   `LIVE_TRADING=false` and requires an explicit, separate approval to
   enable — never on by default.
5. **Conversational interface** (`src/chat.js`) — a command loop:
   `status`, `positions`, `pnl`, `set risk low|medium|high`,
   `pause`, `resume`, `why` (explain the last decision). (`status` runs
   one agent tick and prints the summary.) The web dashboard (React +
   Vite) is the next step after this skeleton.
   > ⚠️ `set size <pct>` and `set pair <PAIR>` are NOT implemented yet —
   > they were listed here before but `chat.js` only handles `set risk`.
   > Adding them is a TODO (needs a size override + pair switching in
   > the agent loop).

## Chain facts (verified 27 Nov 2026, 15:33–15:35 WIB)

- HSK Chain is EVM-compatible. **Mainnet chain ID 177 (0xb1)**, native
  token HSK. **Testnet chain ID 133 (0x85)**.
- RPC (from chainid.network, canonical chainlist):
  - Mainnet `https://mainnet.hsk.xyz` — **verified live** (eth_chainId
    `0xb1`, eth_blockNumber `0x1d49b81`).
  - Testnet `https://testnet.hsk.xyz` — listed as official. It did **not**
    respond 27 Nov 15:33–15:35 WIB, but **answered again ~16:00 WIB**
    (eth_chainId `0x85` = 133, block `0x229c52b`) — the earlier failure
    was transient. Testnet explorer `https://testnet-explorer.hskchain.net`
    IS alive (HTTP 200).
- Faucet (official docs, docs.hskchain.net): `https://faucet.hsk.xyz`.
- ✅ **HSKSwap addresses VERIFIED 27 Nov ~16:00 WIB** (Avow
  avow.world/how truncated forms → matched on the HSK Chain Blockscout
  explorer → confirmed **on-chain** via mainnet RPC: `Factory.getPool`
  returned exactly the Avow pool addresses, `slot0()` reads live prices,
  router has bytecode). All **mainnet (chain 177)**:
  - SwapRouter02 `0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3`
  - Factory `0x972cA9D1662F5e029cD18327D29026532E84c742`
  - QuoterV2 `0x603f70466fDdbE3F238220B9a74FFF419a2BbFDD`
  - USDT `0xF1B50eD67A9e2CC94Ad3c477779E2d4cBfFf9029`,
    WETH `0xefd4bC9afD210517803f293ABABd701CaeeCdfd0`,
    WBTC `0x6119CA49a79f5825C8B345F8d7aC36B272565b14`,
    WHSK `0xB210D2120d57b758EE163cFfb43e73728c471Cf1`
  - Pools (fee 0.30%): USDT/WETH
    `0xb92b79ed6b370D5cFee2E14B1D0983C258304C16`,
    USDT/WBTC `0xd9ea2ce468957ba49ccc38c4758ed6ecd561449a`,
    USDT/WHSK `0x4ff515761864e7838b0adb8b5b2b8b7a068905dc`
  - No HSKSwap deployment has been found on testnet. **Paper mode reads
    mainnet pool prices (read-only, no funds); LIVE_TRADING stays off.**
- Development must happen on **testnet first** (free testnet HSK from the
  official faucet). Mainnet only for the final deploy if we win.

## Honest status (27 Nov 2026, ~16:05 WIB)

- Skeleton written: config, signals, risk, paper executor, agent loop,
  chat interface, unit tests.
- **Verified 27 Nov 15:35 WIB: `npm install` works in this session and
  `npm test` passes 15/15** (fixed the test script — `node --test test/`
  fails on Node 24.22.1, now `node --test test/agent.test.js`). The
  skeleton is proven at the unit level.
- **Price feed WIRED 27 Nov ~16:05 WIB** (`src/prices.js`): live
  `slot0()` reads from the three verified mainnet pools. Sanity-checked
  against Avow's published prices — HSK 0.07949 (Avow 0.07943),
  ETH 1719.24 (Avow 1,719.23), BTC 60463.37 (Avow 60,460.77). The agent
  loop runs end-to-end on live prices (3 ticks verified; "no signal" is
  correct — signals need 20 periods of history before firing).
- RPC/faucet verified (see Chain facts above). HSKSwap router + pools
  verified on-chain.
- No wallet, no key, no funds involved yet. `.env.example` ships with
  placeholders only. The agent never trades live in this skeleton.

## Run (once npm is allowed)

```bash
cp .env.example .env   # fill RPC_URL (testnet) — leave LIVE_TRADING=false
npm install
npm test               # unit tests: signals + risk
npm run agent          # paper-trading loop (default: paper mode)
npm run chat           # conversational interface (same agent state)
```

## Next steps (in order)

1. ~~Verify RPC URL + HSKSwap router address + faucet from official docs~~
   — DONE 27 Nov (RPC + faucet verified; router + pools verified on-chain).
2. ~~`npm install && npm test`~~ — DONE 27 Nov, 15/15 pass.
3. ~~Wire the price feed to a real HSKSwap pool~~ — DONE 27 Nov
   (live `slot0()` reads, sanity-checked vs Avow). Next: run paper
   trading for 24 h; record the paper P&L log.
4. Build the web dashboard (React + Vite) with the chat UI + live
   positions/P&L, deploy to GitHub Pages (same pattern as the other repos).
5. Record the demo video (≤3 min): paper-trade run + chat commands +
   risk controls stopping a bad trade.
6. Create the public GitHub repo, push, submit on DoraHacks with the demo
   video + Git link before 3 Dec 11:00 WIB.
