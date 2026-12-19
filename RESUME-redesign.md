# Redesign of /markets/ and /markets/strategies/ (branch `redesign`, not pushed, not merged)

## Done
- Markets = a story: verdict headline + up to 4 rule-picked headline cards (tap = receipts sheet), "What changed" (3-5 bullets),
  8 chapters (one-line takeaway + small chart, full tables behind "Receipts"), bridge to strategies with today's mood chips.
  Rules live in `markets/story.js` (pure, tested). Shared UI/charts in `markets/ui.js` (createElement/textContent only).
- Strategies = "what fits today": mood chips (link back to markets), per-style tabs (0DTE, swings, stocks, cross-asset, crypto)
  of fit cards (best version per family on past days with today's mood + last 60 days, vs coin flip; receipts sheet with
  per-mood table, day types, running totals, outlook if present), heating/cooling families, folded full menu, plain-words
  track record (no "blind"), forward-record block ("waiting for the first session" until data), glossary.
  Wording in `markets/strategies/words.js` (pure, tested).
- `npm test`: 37 node tests + python tests green (tools/test_markets.mjs added).
- hq (committed in ~/hq): watch/collect.py writes `series` (closes) into now.json; watch/site_export.py publishes `series` and
  `factors.sparks`; watch/board_fit.py (new) computes `fit` (cached in watch/out/board_fit.json per board run, ~45 s / 0.9 GB
  uncached, walks store/menu2 too); watch/board_export.py adds `fit`, `fam`, `forward`, top 3 per family. All additive: the
  live (old) pages keep working with the new files. File names unchanged, so site_publish.sh's guard is untouched.

## Left / to check
- Go live: merge `redesign` into main (owner OK needed: main publishes). data.json/board.json will conflict with the
  auto-publish commits: take main's (newer) copies. The new fields appear once the hq exports run (hq-site.timer Mon 09:50).
- board.json is ~320 KB (menu grew to 297 families / 950k versions); could trim pickers/menu further.
- board_export reads ~1M summary rows: ~1.2 GB peak even when the fit is cached. Could use pyarrow filters.
- Fits come from ~950k versions: some are luck (said on the page). Event-only versions (e.g. "day before CPI") can show up
  even when the event is not near; consider filtering by next trigger date.
- Owner feedback round on the look.

## Check
`python3 -m http.server 8817` here, open /markets/ and /markets/strategies/ at 390 px and 1280 px.
Screenshots: /tmp/claude-1000/qj-redesign/.
