// HSK Sentinel — risk engine (pure functions, no network, unit-tested).
// Every trade must pass ALL checks. When in doubt, the answer is no.

export const DEFAULT_RISK = {
  maxPositionPct: 5, // max % of bankroll per trade
  stopLossPct: 8, // close at -8%
  takeProfitPct: 15, // close at +15%
  maxDrawdownPct: 20, // halt all trading at -20% from peak
  lossCooldownMs: 60_000, // wait 60 s after a losing close
  maxOpenPositions: 3,
}

export function positionSizeUsd(bankrollUsd, riskProfile = 'medium') {
  const pct = { low: 2, medium: 5, high: 10 }[riskProfile] ?? DEFAULT_RISK.maxPositionPct
  return (bankrollUsd * pct) / 100
}

// Returns { ok: true } or { ok: false, reason }.
export function approveTrade({ signal, bankrollUsd, peakBankrollUsd, openPositions, lastLossAt, now = Date.now(), risk = DEFAULT_RISK }) {
  if (!signal || signal.side === 'none') return { ok: false, reason: 'no signal' }
  if (signal.confidence < 0.5) return { ok: false, reason: `confidence too low (${signal.confidence.toFixed(2)} < 0.50)` }
  if (openPositions >= risk.maxOpenPositions) return { ok: false, reason: `max open positions reached (${risk.maxOpenPositions})` }
  if (peakBankrollUsd > 0) {
    const drawdown = ((peakBankrollUsd - bankrollUsd) / peakBankrollUsd) * 100
    if (drawdown >= risk.maxDrawdownPct) return { ok: false, reason: `kill-switch: drawdown ${drawdown.toFixed(1)}% >= ${risk.maxDrawdownPct}% — HALTED` }
  }
  if (lastLossAt && now - lastLossAt < risk.lossCooldownMs) {
    return { ok: false, reason: `cooldown: ${Math.ceil((risk.lossCooldownMs - (now - lastLossAt)) / 1000)}s left after last loss` }
  }
  return { ok: true, reason: 'all checks passed' }
}

// Should an open position be closed? Returns 'stop-loss' | 'take-profit' | null.
export function exitCheck(entryPrice, currentPrice, risk = DEFAULT_RISK) {
  const pct = ((currentPrice - entryPrice) / entryPrice) * 100
  if (pct <= -risk.stopLossPct) return 'stop-loss'
  if (pct >= risk.takeProfitPct) return 'take-profit'
  return null
}
