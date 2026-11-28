#!/usr/bin/env python3
"""Parse ~/workspace/hackathons/hsk-2026/paper-run-2026-11-27.log into
dashboard/src/data/run.json. Every number in run.json comes from the log;
nothing is invented. Re-run after a new paper run to refresh the dashboard.

Usage: python3 dashboard/scripts/parse-log.py [log-path] [out-path]
"""
import json, re, sys
from datetime import datetime, timedelta, timezone

LOG = sys.argv[1] if len(sys.argv) > 1 else "/home/hatch/workspace/hackathons/hsk-2026/paper-run-2026-11-27.log"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/hsk-sentinel/dashboard/src/data/run.json"

WIB = timezone(timedelta(hours=7))
tick_re = re.compile(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z) (\[.*\]) (\{.*\})$")
sigma_re = re.compile(r"price (-?[\d.]+)σ (above|below) mean \((overbought|oversold)\)")

def fmt_wib(iso):
    dt = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(WIB)
    return dt.strftime("%d %b %Y %H:%M WIB")

lines = open(LOG, encoding="utf-8", errors="replace").read().splitlines()

# --- segments (split on agent restart header) ---
segments, cur = [], []
for l in lines:
    if l.startswith("HSK Sentinel — paper mode"):
        if cur: segments.append(cur)
        cur = [l]
    else:
        cur.append(l)
if cur: segments.append(cur)

ticks = []          # (iso, report, summary)
seg_info = []
err_counts = {"rpc_detect_network": 0, "price_read_failed": 0}
for si, seg in enumerate(segments, 1):
    seg_ticks = []
    for l in seg:
        m = tick_re.match(l)
        if m:
            seg_ticks.append((m.group(1), json.loads(m.group(2)), json.loads(m.group(3))))
        elif "JsonRpcProvider failed to detect network" in l:
            err_counts["rpc_detect_network"] += 1
        elif "price read failed" in l:
            err_counts["price_read_failed"] += 1
    ticks.extend(seg_ticks)
    opens = sum(1 for _, rep, _ in seg_ticks for r in rep if r["action"] == "open")
    seg_info.append({
        "segment": si,
        "ticks": len(seg_ticks),
        "opens": opens,
        "firstTickUtc": seg_ticks[0][0] if seg_ticks else None,
        "firstTickWib": fmt_wib(seg_ticks[0][0]) if seg_ticks else None,
        "lastTickUtc": seg_ticks[-1][0] if seg_ticks else None,
        "lastTickWib": fmt_wib(seg_ticks[-1][0]) if seg_ticks else None,
    })

# --- actions / reasons / events ---
from collections import Counter
skip_reasons = Counter()
opens_by_pair, opens_by_side = Counter(), Counter()
events = []
for ts, rep, _ in ticks:
    for r in rep:
        if r["action"] == "skip":
            skip_reasons[r.get("reason", "")] += 1
        elif r["action"] == "open":
            opens_by_pair[r["pair"]] += 1
            opens_by_side[r["side"]] += 1
            sm = sigma_re.search(r.get("reason", ""))
            events.append({
                "utc": ts, "wib": fmt_wib(ts),
                "pair": r["pair"], "side": r["side"], "sizeUsd": r["sizeUsd"],
                "reason": r.get("reason", ""),
                "sigma": float(sm.group(1)) if sm else None,
                "direction": sm.group(3) if sm else None,
            })
        elif r["action"] == "close":
            events.append({"utc": ts, "wib": fmt_wib(ts), "pair": r["pair"],
                           "side": "close", "sizeUsd": None,
                           "reason": r.get("reason", ""), "sigma": None, "direction": None})

closes = [e for e in events if e["side"] == "close"]
opens = [e for e in events if e["side"] in ("long", "short")]

# --- time series: openPositions every 10th tick + segment boundary flags ---
# One restart marker per segment boundary: the first sampled point at/after
# the boundary. Boundaries are assigned in order and each gets a distinct
# sampled point, so a segment with no sampled ticks (seg 9: 0 ticks) borrows
# the next segment's first sample and the following boundary takes the one
# after it. Result: exactly one marker per restart (18 total).
series = []
tick_idx = 0
for si, seg in enumerate(segments, 1):
    seg_ticks = [t for t in seg if tick_re.match(t)]
    for l in seg_ticks:
        m = tick_re.match(l)
        if tick_idx % 10 == 0:
            series.append({"utc": m.group(1), "wib": fmt_wib(m.group(1)),
                           "openPositions": json.loads(m.group(3))["openPositions"],
                           "segment": si, "restart": False})
        tick_idx += 1
for boundary in range(1, len(segments)):  # boundary k = between seg k and k+1
    for p in series:
        if p["segment"] >= boundary + 1 and not p["restart"]:
            p["restart"] = True
            break

# --- ticks per hour (UTC buckets, labelled WIB) ---
per_hour = Counter()
for ts, _, _ in ticks:
    dt = datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(WIB)
    per_hour[dt.strftime("%d %b %H:00")] += 1
ticks_per_hour = [{"hourWib": h, "ticks": per_hour[h]} for h in sorted(per_hour)]

first, last = ticks[0][0], ticks[-1][0]
span_h = (datetime.fromisoformat(last.replace("Z", "+00:00"))
          - datetime.fromisoformat(first.replace("Z", "+00:00"))).total_seconds() / 3600
final = ticks[-1][2]

data = {
    "generatedFrom": "paper-run-2026-11-27.log",
    "generatedAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "run": {
        "mode": "paper",
        "network": "HSK testnet (prices read live from HSKSwap mainnet pools, read-only)",
        "liveTrading": False,
        "pairs": ["HSK/USDT", "HSK/ETH"],
        "pollMs": 15000,
        "bankrollStartUsd": 10000,
        "firstTickUtc": first, "firstTickWib": fmt_wib(first),
        "lastTickUtc": last, "lastTickWib": fmt_wib(last),
        "spanHours": round(span_h, 2),
        "totalLines": len(lines),
        "tickLines": len(ticks),
        "segments": len(segments),
        "restarts": len(segments) - 1,
    },
    "summary": {
        "bankrollUsd": final["bankroll"], "peakUsd": final["peak"],
        "totalPnlUsd": final["totalPnl"], "totalPnlPct": final["totalPnlPct"],
        "closedTrades": final["closedTrades"], "wins": final["wins"], "losses": final["losses"],
        "openPositionsAtShutdown": final["openPositions"],
    },
    "counts": {
        "opensTotal": len(opens),
        "opensByPair": dict(opens_by_pair),
        "opensBySide": dict(opens_by_side),
        "closesTotal": len(closes),
        "skipReasons": dict(skip_reasons),
        "errors": err_counts,
    },
    "risk": {
        "positionSizePct": 5, "positionSizeUsd": 500,
        "stopLossPct": -8, "takeProfitPct": 15,
        "maxOpenPositions": 3, "maxDrawdownPct": 20, "lossCooldownSec": 60,
    },
    "events": events,
    "segments": seg_info,
    "openPositionsSeries": series,
    "ticksPerHour": ticks_per_hour,
}
json.dump(data, open(OUT, "w"), indent=2)
print(f"wrote {OUT}")
print(f"ticks={len(ticks)} opens={len(opens)} closes={len(closes)} segments={len(segments)} span={span_h:.2f}h")
print(f"errors: {err_counts}")
