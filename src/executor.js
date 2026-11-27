// HSK Sentinel — paper-trading executor.
// Simulates fills against live pool prices with real P&L accounting and
// ZERO funds at risk. The on-chain path is a stub: it refuses to run until
// the router address is verified and LIVE_TRADING is explicitly enabled.
import { LIVE_TRADING, HSK_SWAP_ROUTER, PAPER_BANKROLL_USD } from './config.js'

export class PaperLedger {
  constructor(bankrollUsd = PAPER_BANKROLL_USD) {
    this.startBankroll = bankrollUsd
    this.bankroll = bankrollUsd
    this.peak = bankrollUsd
    this.positions = [] // { pair, side, entryPrice, sizeUsd, openedAt }
    this.closed = [] // { pair, side, entryPrice, exitPrice, pnlUsd, exitReason, closedAt }
    this.lastLossAt = null
  }

  open(pair, side, price, sizeUsd) {
    const pos = { pair, side, entryPrice: price, sizeUsd, openedAt: Date.now() }
    this.positions.push(pos)
    return pos
  }

  close(pos, price, exitReason) {
    const dir = pos.side === 'long' ? 1 : -1
    const pnlUsd = ((price - pos.entryPrice) / pos.entryPrice) * pos.sizeUsd * dir
    this.bankroll += pnlUsd
    if (this.bankroll > this.peak) this.peak = this.bankroll
    if (pnlUsd < 0) this.lastLossAt = Date.now()
    this.positions = this.positions.filter((p) => p !== pos)
    const record = { ...pos, exitPrice: price, pnlUsd, exitReason, closedAt: Date.now() }
    this.closed.push(record)
    return record
  }

  summary() {
    const totalPnl = this.bankroll - this.startBankroll
    const wins = this.closed.filter((c) => c.pnlUsd > 0).length
    return {
      bankroll: this.bankroll,
      peak: this.peak,
      totalPnl,
      totalPnlPct: (totalPnl / this.startBankroll) * 100,
      openPositions: this.positions.length,
      closedTrades: this.closed.length,
      wins,
      losses: this.closed.length - wins,
    }
  }
}

// On-chain execution — STUB. Fills in only after:
//  1. HSK_SWAP_ROUTER is verified from official HSK docs, and
//  2. LIVE_TRADING=true is set explicitly, and
//  3. a separate approval for real funds exists (never in this skeleton).
export async function executeOnChainSwap() {
  if (!LIVE_TRADING) throw new Error('live trading disabled (LIVE_TRADING != true) — paper mode only')
  if (!HSK_SWAP_ROUTER) throw new Error('HSK_SWAP_ROUTER not configured — verify the router address from official docs first')
  throw new Error('on-chain swap not implemented yet — router ABI + slippage + simulation still TODO')
}
