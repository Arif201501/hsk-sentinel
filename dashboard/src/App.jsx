import { useMemo, useState } from 'react'
import run from './data/run.json'
import './index.css'

const fmtUsd = (n) => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })

/* ---------- tiny SVG charts (no chart lib needed) ---------- */

function StepChart({ series }) {
  const W = 960, H = 220, PL = 44, PR = 12, PT = 14, PB = 30
  const maxY = 3
  const x = (i) => PL + (i / (series.length - 1)) * (W - PL - PR)
  const y = (v) => PT + (1 - v / maxY) * (H - PT - PB)
  let d = ''
  series.forEach((p, i) => {
    const px = x(i), py = y(p.openPositions)
    if (i === 0) d += `M ${px} ${py}`
    else d += ` H ${px} V ${py}` // step: horizontal at prev level, then vertical
  })
  const restarts = series.filter((p) => p.restart)
  const opens = useMemo(() => run.events.filter((e) => e.side !== 'close'), [])
  const eventDots = opens.map((e) => {
    let best = 0, bestDiff = Infinity
    series.forEach((p, i) => {
      const diff = Math.abs(new Date(p.utc) - new Date(e.utc))
      if (diff < bestDiff) { bestDiff = diff; best = i }
    })
    return { ...e, i: best }
  })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Open positions over time">
      {[0, 1, 2, 3].map((v) => (
        <g key={v}>
          <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} className="grid" />
          <text x={PL - 8} y={y(v) + 4} className="axis" textAnchor="end">{v}</text>
        </g>
      ))}
      {restarts.map((p, i) => (
        <line key={i} x1={x(series.indexOf(p))} x2={x(series.indexOf(p))} y1={PT} y2={H - PB} className="restart" />
      ))}
      <path d={d} className="step-line" fill="none" />
      {eventDots.map((e, i) => (
        <circle key={i} cx={x(e.i)} cy={y(series[e.i].openPositions)} r="4" className={e.side === 'long' ? 'dot-long' : 'dot-short'} />
      ))}
      <text x={PL} y={H - 8} className="axis">{run.run.firstTickWib}</text>
      <text x={W - PR} y={H - 8} className="axis" textAnchor="end">{run.run.lastTickWib}</text>
      <text x={PL} y={PT - 2} className="axis legend">— open positions &nbsp;● open event (green = long, red = short) &nbsp;| dashed red = agent restart (ledger reset)</text>
    </svg>
  )
}

function BarChart({ data }) {
  const W = 960, H = 200, PL = 44, PR = 12, PT = 14, PB = 30
  const max = Math.max(...data.map((d) => d.ticks))
  const bw = (W - PL - PR) / data.length
  const y = (v) => PT + (1 - v / max) * (H - PT - PB)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Ticks per hour">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={PL} x2={W - PR} y1={y(max * f)} y2={y(max * f)} className="grid" />
          <text x={PL - 8} y={y(max * f) + 4} className="axis" textAnchor="end">{Math.round(max * f)}</text>
        </g>
      ))}
      {data.map((d, i) => (
        <rect key={i} x={PL + i * bw + 1} y={y(d.ticks)} width={bw - 2} height={H - PB - y(d.ticks)} className="bar" />
      ))}
      <text x={PL} y={H - 8} className="axis">{data[0].hourWib} WIB</text>
      <text x={W - PR} y={H - 8} className="axis" textAnchor="end">{data[data.length - 1].hourWib} WIB</text>
    </svg>
  )
}

/* ---------- app ---------- */

function Kpi({ label, value, sub, tone }) {
  return (
    <div className={`kpi ${tone || ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  )
}

export default function App() {
  const [segOpen, setSegOpen] = useState(false)
  const s = run.summary, c = run.counts, r = run.run
  const totalSkips = Object.values(c.skipReasons).reduce((a, b) => a + b, 0)
  return (
    <div className="page">
      <header className="hero">
        <div className="hero-top">
          <div>
            <h1>HSK Sentinel</h1>
            <p className="tagline">Autonomous AI trading agent on HSK Chain — 25.7-hour paper-trading run</p>
          </div>
          <div className="badges">
            <span className="badge paper">PAPER MODE</span>
            <span className="badge off">LIVE TRADING OFF</span>
            <span className="badge hack">HSK Chain Horizon Hackathon · Seoul — Track 1</span>
          </div>
        </div>
        <p className="meta">
          Run window (log): <strong>{r.firstTickWib}</strong> → <strong>{r.lastTickWib}</strong> ·{' '}
          {r.spanHours} hours · {r.tickLines.toLocaleString()} ticks (15 s poll) · pairs {r.pairs.join(', ')} ·{' '}
          bankroll {fmtUsd(r.bankrollStartUsd)} · prices read live from HSKSwap mainnet pools (read-only, no funds)
        </p>
      </header>

      <section className="kpis">
        <Kpi label="Bankroll (start → end)" value={`${fmtUsd(r.bankrollStartUsd)} → ${fmtUsd(s.bankrollUsd)}`} sub="unchanged — no trade closed" />
        <Kpi label="Total PnL" value={`${fmtUsd(s.totalPnlUsd)} (${s.totalPnlPct.toFixed(2)}%)`} sub="0 closed trades, so PnL is exactly 0" />
        <Kpi label="Closed trades" value={s.closedTrades} sub={`wins ${s.wins} · losses ${s.losses} — no win rate to report`} />
        <Kpi label="Positions opened" value={c.opensTotal} sub={`${c.opensBySide.short} short · ${c.opensBySide.long} long · $500 each`} />
        <Kpi label="Open at shutdown" value={s.openPositionsAtShutdown} sub="lost with the in-memory ledger — expected, not a bug" tone="warn" />
        <Kpi label="Agent restarts" value={r.restarts} sub={`${r.segments} run segments · 189 RPC errors (see below)`} tone="warn" />
      </section>

      <section className="callout">
        <h2>What this run actually shows — read this first</h2>
        <ul>
          <li><strong>No trade closed.</strong> All 19 opened positions were still open (or were wiped by a restart) when the run ended, so there is no win rate, no realised PnL, and no drawdown to report. The $0 PnL is a fact of the run, not a placeholder.</li>
          <li><strong>Why nothing closed:</strong> exits trigger at stop-loss −8% or take-profit +15%. HSK never moved that far against any open position during the run, and the agent only re-checks exits on each 15-second tick.</li>
          <li><strong>Why only 3 positions survived:</strong> the paper ledger lives in memory. The agent restarted {r.restarts} times (flaky proxy → RPC “failed to detect network”, 175×, plus 14 price-read timeouts), and every restart wiped the open positions. The 3 positions open at shutdown were the ones opened in the final segment (28 Nov 16:55–16:56 WIB) and were lost when the service was stopped. This is a known limitation, not a trading loss — it is fixed by persisting the ledger to disk.</li>
          <li><strong>What did work:</strong> 5,975 ticks over 25.7 hours with the live price feed, the signal engine firing only on strong mean-reversion (confidence ≥ 0.8, z ≥ 3.5σ; observed σ 4.01–4.36), and every risk gate holding — 38 pair-decisions (across 24 ticks) were skipped because the 3-position cap was already reached.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Open positions over time</h2>
        <p className="hint">Step line resets to 0 at every restart (in-memory ledger). Dots mark the 19 position opens.</p>
        <StepChart series={run.openPositionsSeries} />
      </section>

      <section className="card">
        <h2>Agent activity — ticks per hour (WIB)</h2>
        <p className="hint">240 ticks/hour = healthy 15-second polling. Dips are the restart gaps.</p>
        <BarChart data={run.ticksPerHour} />
      </section>

      <section className="grid2">
        <div className="card">
          <h2>Position opens — all {c.opensTotal}</h2>
          <table>
            <thead><tr><th>Time (WIB)</th><th>Pair</th><th>Side</th><th>Size</th><th>Signal</th></tr></thead>
            <tbody>
              {run.events.filter((e) => e.side !== 'close').map((e, i) => (
                <tr key={i}>
                  <td>{e.wib.replace(' 2026', '')}</td>
                  <td>{e.pair}</td>
                  <td className={e.side === 'long' ? 'long' : 'short'}>{e.side}</td>
                  <td>{fmtUsd(e.sizeUsd)}</td>
                  <td>{e.sigma !== null ? `${e.sigma}σ ${e.direction}` : e.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">Every open is a mean-reversion signal (strong, confidence ≥ 0.8, z ≥ 3.5σ): price 4.01–4.36σ from its rolling mean in this run. No momentum or spread signal fired in this run.</p>
        </div>
        <div className="card">
          <h2>Decision breakdown</h2>
          <table>
            <thead><tr><th>Outcome</th><th>Count</th></tr></thead>
            <tbody>
              <tr><td>Skip — no signal</td><td>{c.skipReasons['no signal'].toLocaleString()}</td></tr>
              <tr><td>Skip — max 3 positions reached</td><td>{c.skipReasons['max open positions reached (3)']}</td></tr>
              <tr><td>Open position</td><td>{c.opensTotal}</td></tr>
              <tr><td>Close position</td><td>{c.closesTotal}</td></tr>
              <tr><td><strong>Total pair-decisions</strong></td><td><strong>{(totalSkips + c.opensTotal + c.closesTotal).toLocaleString()}</strong></td></tr>
            </tbody>
          </table>
          <h2 className="sub">Infrastructure errors in the log</h2>
          <table>
            <tbody>
              <tr><td>RPC “failed to detect network”</td><td>{c.errors.rpc_detect_network}</td></tr>
              <tr><td>Price read failed (timeout / TLS)</td><td>{c.errors.price_read_failed}</td></tr>
            </tbody>
          </table>
          <p className="hint">Errors are proxy/RPC flakiness, not strategy errors. The agent reuses the last good price and keeps polling; the service watchdog restarts it.</p>
        </div>
      </section>

      <section className="card">
        <h2>Strategy &amp; risk controls (from src/risk.js — the code that ran)</h2>
        <div className="risk-grid">
          <div><span>Position size</span><strong>{run.risk.positionSizePct}% of bankroll = {fmtUsd(run.risk.positionSizeUsd)}</strong></div>
          <div><span>Stop-loss</span><strong>{run.risk.stopLossPct}%</strong></div>
          <div><span>Take-profit</span><strong>+{run.risk.takeProfitPct}%</strong></div>
          <div><span>Max open positions</span><strong>{run.risk.maxOpenPositions}</strong></div>
          <div><span>Kill-switch</span><strong>halt at −{run.risk.maxDrawdownPct}% drawdown</strong></div>
          <div><span>Cooldown after a loss</span><strong>{run.risk.lossCooldownSec} s</strong></div>
          <div><span>Signal</span><strong>mean-reversion only (strong, confidence ≥ 0.8, z ≥ 3.5σ) · observed σ 4.01–4.36</strong></div>
          <div><span>Poll interval</span><strong>{r.pollMs / 1000} s · pairs {r.pairs.join(' + ')}</strong></div>
        </div>
      </section>

      <section className="card">
        <h2>Run segments — {r.segments} starts, {r.restarts} restarts</h2>
        <button className="toggle" onClick={() => setSegOpen(!segOpen)}>
          {segOpen ? 'Hide segment table' : `Show all ${r.segments} segments`}
        </button>
        {segOpen && (
          <table>
            <thead><tr><th>#</th><th>First tick (WIB)</th><th>Last tick (WIB)</th><th>Ticks</th><th>Opens</th></tr></thead>
            <tbody>
              {run.segments.map((sg) => (
                <tr key={sg.segment}>
                  <td>{sg.segment}</td>
                  <td>{sg.firstTickWib || '— (crashed before first tick)'}</td>
                  <td>{sg.lastTickWib || '—'}</td>
                  <td>{sg.ticks}</td>
                  <td>{sg.opens}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="hint">Segment 9 crashed before its first tick; segments 3–8 are the short-lived restarts on 27 Nov afternoon (22:25–22:46 WIB) when the RPC proxy was at its worst.</p>
      </section>

      <footer>
        <p>
          Data: <code>paper-run-2026-11-27.log</code> ({r.totalLines.toLocaleString()} lines, parsed by{' '}
          <code>dashboard/scripts/parse-log.py</code> into <code>src/data/run.json</code>) · dashboard generated{' '}
          {run.generatedAtUtc.replace('T', ' ').replace('Z', ' UTC')} · Paper mode — no real funds, no live trades.
        </p>
        <p>
          Source: <a href="https://github.com/Arif201501/hsk-sentinel">github.com/Arif201501/hsk-sentinel</a> ·{' '}
          HSK Chain Horizon Hackathon Seoul, Track 1 (AI Agent Trading) · submission by <strong>daemon</strong> ·{' '}
          DoraHacks deadline 3 Dec 2026, 11:00 WIB.
        </p>
      </footer>
    </div>
  )
}
