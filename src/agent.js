// HSK Sentinel — agent main loop.
// Polls prices → computes signals → risk-checks → paper-executes → logs.
// Price feed: live HSKSwap mainnet pool reads (src/prices.js, read-only).
import { WATCH_PAIRS, POLL_MS, NETWORK } from './config.js'
import { combineSignals } from './signals.js'
import { approveTrade, exitCheck, positionSizeUsd, DEFAULT_RISK } from './risk.js'
import { PaperLedger } from './executor.js'

export const ledger = new PaperLedger()
export const priceHistory = new Map() // pair -> [prices]
export let riskProfile = 'medium'
export let paused = false

// Setters (chat.js must use these — assigning to an `import * as`
// namespace object throws TypeError in ESM strict mode, so direct
// `agent.riskProfile = ...` / `agent.paused = ...` would crash the loop).
export function setRiskProfile(profile) {
  riskProfile = profile
}

export function setPaused(value) {
  paused = value
}

// Live prices from the verified HSKSwap mainnet pools (read-only eth_call).
// WATCH_PAIRS maps: HSK/USDT = USDT per WHSK, HSK/ETH = ETH per HSK.
// On an RPC failure the last good prices are reused so one blip does not
// kill the loop; if no price was ever read, tick() skips (empty prices).
import { fetchPoolPrices } from './prices.js'
let lastGoodPrices = null
export async function fetchPrices() {
  try {
    const all = await fetchPoolPrices()
    const out = {}
    for (const pair of WATCH_PAIRS) out[pair] = all[pair]
    lastGoodPrices = out
    return out
  } catch (err) {
    console.warn('price read failed, reusing last good prices:', err.message)
    return lastGoodPrices ?? {}
  }
}

export async function tick() {
  if (paused) return { action: 'paused' }
  const prices = await fetchPrices()
  const report = []
  for (const [pair, price] of Object.entries(prices)) {
    const hist = priceHistory.get(pair) ?? []
    hist.push(price)
    if (hist.length > 100) hist.shift()
    priceHistory.set(pair, hist)

    // 1. Manage open positions first (SL / TP).
    for (const pos of [...ledger.positions.filter((p) => p.pair === pair)]) {
      const exit = exitCheck(pos.entryPrice, price)
      if (exit) {
        const rec = ledger.close(pos, price, exit)
        report.push({ pair, action: 'close', reason: exit, pnlUsd: rec.pnlUsd })
      }
    }

    // 2. New signals.
    const signal = combineSignals(hist)
    const check = approveTrade({
      signal,
      bankrollUsd: ledger.bankroll,
      peakBankrollUsd: ledger.peak,
      openPositions: ledger.positions.length,
      lastLossAt: ledger.lastLossAt,
    })
    if (!check.ok) {
      report.push({ pair, action: 'skip', reason: check.reason })
      continue
    }
    const size = positionSizeUsd(ledger.bankroll, riskProfile)
    ledger.open(pair, signal.side, price, size)
    report.push({ pair, action: 'open', side: signal.side, sizeUsd: size, reason: signal.reason })
  }
  return { action: 'tick', prices, report, summary: ledger.summary() }
}

export function explainLast() {
  const last = ledger.closed.at(-1)
  const open = ledger.positions.map((p) => `${p.pair} ${p.side} @ ${p.entryPrice.toFixed(4)} ($${p.sizeUsd.toFixed(2)})`)
  return { open, lastClosed: last ?? null, summary: ledger.summary() }
}

// Standalone run: `npm run agent`
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`HSK Sentinel — paper mode on HSK ${NETWORK} (LIVE_TRADING off)`)
  console.log(`Watching: ${WATCH_PAIRS.join(', ')} — poll every ${POLL_MS}ms`)
  setInterval(async () => {
    const out = await tick()
    console.log(new Date().toISOString(), JSON.stringify(out.report), JSON.stringify(out.summary))
  }, POLL_MS)
}
