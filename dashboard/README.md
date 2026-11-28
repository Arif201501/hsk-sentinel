# HSK Sentinel — Dashboard (React + Vite)

Dashboard for the 25.7-hour paper-trading run, deployed to GitHub Pages:
**https://arif201501.github.io/hsk-sentinel/**

## Data — nothing is invented

All numbers come from `paper-run-2026-11-27.log` (in `~/workspace/hackathons/hsk-2026/`,
6,230 lines), parsed by `scripts/parse-log.py` into `src/data/run.json`:

```bash
python3 scripts/parse-log.py /path/to/paper-run-2026-11-27.log src/data/run.json
```

## Develop / build

```bash
npm install
npm run dev     # local dev
npm run build   # -> dist/
```

## Deploy (GitHub Pages, `gh-pages` branch)

```bash
npm run build
# from the repo root:
git subtree push --prefix dashboard/dist origin gh-pages
# (or push dist/ to an orphan gh-pages branch)
# Pages source: gh-pages branch, root. First-time setup:
#   gh api -X POST repos/Arif201501/hsk-sentinel/pages \
#     -f source[branch]=gh-pages -f source[path]=/
```

## What the run actually shows (honest summary)

- 5,975 ticks over 25.7 h (27 Nov 16:11 → 28 Nov 17:53 WIB), 19 agent restarts.
- 19 positions opened ($500 each, mean-reversion strong, confidence ≥ 0.8, z ≥ 3.5σ; observed σ 4.01–4.36), **0 closed** → PnL $0, no win rate.
- Final 3 open positions lost at shutdown (in-memory ledger wiped on each restart).
- 189 RPC/proxy errors caused the restarts; the agent recovered every time.
