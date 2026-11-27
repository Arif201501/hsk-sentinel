// HSK Sentinel — signal engine (pure functions, no network, unit-tested).
// Inputs are arrays of closing prices (oldest → newest). Every signal
// returns { side: 'long'|'short'|'none', confidence: 0..1, reason }.

export function sma(prices, n) {
  if (prices.length < n) return null
  const slice = prices.slice(-n)
  return slice.reduce((a, b) => a + b, 0) / n
}

export function stddev(prices, n) {
  const mean = sma(prices, n)
  if (mean === null) return null
  const slice = prices.slice(-n)
  const variance = slice.reduce((a, p) => a + (p - mean) ** 2, 0) / n
  return Math.sqrt(variance)
}

// Momentum: fast SMA crossing above slow SMA = long; below = short.
export function momentumSignal(prices, fast = 5, slow = 20) {
  const f = sma(prices, fast)
  const s = sma(prices, slow)
  if (f === null || s === null) return { side: 'none', confidence: 0, reason: 'not enough data' }
  const spread = (f - s) / s
  if (spread > 0.005) return { side: 'long', confidence: Math.min(0.9, 0.5 + spread * 20), reason: `fast SMA ${f.toFixed(4)} above slow SMA ${s.toFixed(4)} (+${(spread * 100).toFixed(2)}%)` }
  if (spread < -0.005) return { side: 'short', confidence: Math.min(0.9, 0.5 + Math.abs(spread) * 20), reason: `fast SMA ${f.toFixed(4)} below slow SMA ${s.toFixed(4)} (${(spread * 100).toFixed(2)}%)` }
  return { side: 'none', confidence: 0.2, reason: 'SMAs flat — no momentum' }
}

// Mean reversion: price >2σ above the 20-period mean = short (overbought);
// price >2σ below = long (oversold). Bollinger-style.
export function meanReversionSignal(prices, n = 20, k = 2) {
  const mean = sma(prices, n)
  const sd = stddev(prices, n)
  if (mean === null || sd === null || sd === 0) return { side: 'none', confidence: 0, reason: 'not enough data' }
  const last = prices[prices.length - 1]
  const z = (last - mean) / sd
  if (z > k) return { side: 'short', confidence: Math.min(0.9, 0.5 + (z - k) * 0.2), reason: `price ${z.toFixed(2)}σ above mean (overbought)` }
  if (z < -k) return { side: 'long', confidence: Math.min(0.9, 0.5 + (-z - k) * 0.2), reason: `price ${z.toFixed(2)}σ below mean (oversold)` }
  return { side: 'none', confidence: 0.2, reason: `price within ${k}σ of mean (z=${z.toFixed(2)})` }
}

// Spread / arbitrage: two pools quoting the same pair. A spread above the
// threshold (after an estimated 0.3% fee + slippage) is an opportunity.
export function spreadSignal(priceA, priceB, thresholdPct = 0.6) {
  if (!priceA || !priceB) return { side: 'none', confidence: 0, reason: 'missing pool price' }
  const spreadPct = Math.abs(priceA - priceB) / Math.min(priceA, priceB) * 100
  if (spreadPct <= thresholdPct) return { side: 'none', confidence: 0.2, reason: `spread ${spreadPct.toFixed(2)}% below ${thresholdPct}% threshold` }
  const direction = priceA < priceB ? 'buy A, sell B' : 'buy B, sell A'
  return { side: 'arbitrage', confidence: Math.min(0.9, 0.5 + (spreadPct - thresholdPct) / 10), reason: `spread ${spreadPct.toFixed(2)}% — ${direction}` }
}

// Combine: momentum and mean-reversion must agree, or one must be strong
// (confidence ≥ 0.8) while the other is neutral. Disagreement = no trade.
export function combineSignals(prices) {
  const mom = momentumSignal(prices)
  const rev = meanReversionSignal(prices)
  if (mom.side !== 'none' && mom.side === rev.side) {
    return { side: mom.side, confidence: Math.max(mom.confidence, rev.confidence), reason: `agree: ${mom.reason} | ${rev.reason}` }
  }
  if (mom.side !== 'none' && rev.side === 'none' && mom.confidence >= 0.8) {
    return { side: mom.side, confidence: mom.confidence, reason: `momentum only (strong): ${mom.reason}` }
  }
  if (rev.side !== 'none' && mom.side === 'none' && rev.confidence >= 0.8) {
    return { side: rev.side, confidence: rev.confidence, reason: `mean-reversion only (strong): ${rev.reason}` }
  }
  return { side: 'none', confidence: 0.2, reason: `no agreement (momentum: ${mom.side}, reversion: ${rev.side})` }
}
