// HSK Sentinel — unit tests (node:test, no network, no keys).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sma, momentumSignal, meanReversionSignal, spreadSignal, combineSignals } from '../src/signals.js'
import { approveTrade, exitCheck, positionSizeUsd, DEFAULT_RISK } from '../src/risk.js'
import { PaperLedger } from '../src/executor.js'

const rising = Array.from({ length: 30 }, (_, i) => 100 + i) // steady uptrend
const falling = Array.from({ length: 30 }, (_, i) => 130 - i) // steady downtrend
const flat = Array.from({ length: 30 }, () => 100) // flat

test('sma: needs n points', () => {
  assert.equal(sma([1, 2], 5), null)
  assert.equal(sma([1, 2, 3, 4, 5], 5), 3)
})

test('momentum: rising market is long', () => {
  const s = momentumSignal(rising)
  assert.equal(s.side, 'long')
  assert.ok(s.confidence >= 0.5)
})

test('momentum: falling market is short', () => {
  assert.equal(momentumSignal(falling).side, 'short')
})

test('momentum: flat market is none', () => {
  assert.equal(momentumSignal(flat).side, 'none')
})

test('mean reversion: spike above 2σ is short', () => {
  const prices = [...Array(20).fill(100), 130] // sudden spike
  assert.equal(meanReversionSignal(prices).side, 'short')
})

test('spread: wide spread is an opportunity', () => {
  const s = spreadSignal(100, 102)
  assert.equal(s.side, 'arbitrage')
  assert.equal(spreadSignal(100, 100.2).side, 'none')
})

test('combine: agreement required', () => {
  assert.equal(combineSignals(flat).side, 'none')
})

test('risk: low confidence is rejected', () => {
  const r = approveTrade({ signal: { side: 'long', confidence: 0.3 }, bankrollUsd: 10000, peakBankrollUsd: 10000, openPositions: 0, lastLossAt: null })
  assert.equal(r.ok, false)
})

test('risk: max positions blocks new trades', () => {
  const r = approveTrade({ signal: { side: 'long', confidence: 0.9 }, bankrollUsd: 10000, peakBankrollUsd: 10000, openPositions: 3, lastLossAt: null })
  assert.equal(r.ok, false)
})

test('risk: drawdown kill-switch halts trading', () => {
  const r = approveTrade({ signal: { side: 'long', confidence: 0.9 }, bankrollUsd: 7900, peakBankrollUsd: 10000, openPositions: 0, lastLossAt: null })
  assert.equal(r.ok, false)
  assert.match(r.reason, /kill-switch/)
})

test('risk: cooldown after a loss', () => {
  const r = approveTrade({ signal: { side: 'long', confidence: 0.9 }, bankrollUsd: 10000, peakBankrollUsd: 10000, openPositions: 0, lastLossAt: Date.now() })
  assert.equal(r.ok, false)
  assert.match(r.reason, /cooldown/)
})

test('exit: stop-loss and take-profit trigger', () => {
  assert.equal(exitCheck(100, 91), 'stop-loss')
  assert.equal(exitCheck(100, 116), 'take-profit')
  assert.equal(exitCheck(100, 105), null)
})

test('position sizing follows risk profile', () => {
  assert.equal(positionSizeUsd(10000, 'low'), 200)
  assert.equal(positionSizeUsd(10000, 'medium'), 500)
  assert.equal(positionSizeUsd(10000, 'high'), 1000)
})

test('paper ledger: open/close updates bankroll', () => {
  const book = new PaperLedger(10000)
  const pos = book.open('HSK/USDT', 'long', 100, 500)
  const rec = book.close(pos, 110, 'take-profit')
  assert.equal(rec.pnlUsd, 50)
  assert.equal(book.bankroll, 10050)
  assert.equal(book.summary().wins, 1)
})

test('paper ledger: a loss updates peak and cooldown', () => {
  const book = new PaperLedger(10000)
  const pos = book.open('HSK/USDT', 'long', 100, 500)
  book.close(pos, 90, 'stop-loss')
  assert.equal(book.bankroll, 9950)
  assert.ok(book.lastLossAt !== null)
})
