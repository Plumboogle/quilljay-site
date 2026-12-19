# QuillJay Play: hand-off

Start here, then read `PLAY.md` (what the game does and the file map). Everything is on `main`, and `main` is live:
GitHub Pages publishes every push to quilljay.com within about a minute. This file is public too: keep account
details and private plans out of the repo.

## State (2026-11-06)

- Live at quilljay.com/play: replay game, practice money ($1,000), three views (Arcade, Line, Pro), five recorded SPY
  0DTE days (10-21, 10-23, 10-26, 10-27, 10-28) plus a labelled synthetic sample. The home page has a "Play the market"
  button with a wipe transition into it.
- `npm test`: 16 engine tests (node) and 5 exporter tests (python), all green.
- A full independent code review was done on 2026-10-29. All nine findings are fixed in `d808114`.

## Account tracker (`/fund/`)

The chart has Normal (the default) and Log scales. Value, chart and stats are all worked out from `fund/trades.json`; nothing else needs editing. Add closed trades oldest first:

    {"date": "2026-12-01", "by": "J", "contract": "SPY 600C 0DTE", "side": "long", "qty": 1, "in": 1.00, "out": 1.50, "fees": 1.36}

**The file holds made-up sample trades for now (`"sample": true`, which shows the banner). When the account opens, delete them, remove `sample`, and set `status` to `"open"`.** `by` is a trader's initial (J, Q or W), never a name. `mult` defaults to 100 for options; use 1 for shares. Set `updated` to the
time of the update, and `status` to `"open"` once the account is funded. Value is the $999 start plus closed trades, so it is
as of the last update, not live. Never show live option quotes or account details here. Bump `?v=` in `fund/index.html` and
`fund/app.js` together when the code changes (a test checks they match). `npm test` runs `tools/test_fund.mjs`.

## Markets page (`/markets/`)

Static page (`markets/index.html`, `app.js`, `style.css`) that renders `markets/data.json`: market read, SPY levels,
VIX term, sector heat, mega caps, leveraged ETFs, cross-asset, deep factors, smart money, calendar, headlines. A plain
script on the owner's PC writes `data.json` from public sources and commits that one file a few times each weekday;
it never touches anything else. All text is set with `textContent` (headlines come from outside feeds). Bump `?v=` in
`markets/index.html` when `app.js` or `style.css` change. Keep it information only: no account details, no positions,
no live option quotes (see "Live quotes" below).

## Strategies page (`/markets/strategies/`)

Static page (`markets/strategies/index.html`, `app.js`, `strategies.css`, plus `../style.css`) that renders
`markets/board.json`: the strategy board's families with descriptions, top versions per book and per family (total $,
vs coin flip, 2026, 2026 without its 5 best days, last 60 days, worst drop, trades), the picker test (development vs the
blind 2026 test vs random) and tomorrow's experimental paper picks. The same script writes `board.json` (top 5 per family,
top 10 per book; ~125 KB) and commits it with `data.json`. Paper results only: nothing about any real account, order,
position or bot ever goes in it (the exporter refuses to write if it finds such words). Bump `?v=` in
`markets/strategies/index.html` when its `app.js` or `strategies.css` change.

## Rules the owner set (keep them)

- **The chart must not change when LONG/SHORT is clicked**: same line, same scale, no layout shift. Buying only adds an
  entry dot and the fixed dashed ENTRY + FEES line. The scale comes from the price line alone. This took several
  rounds to get right; re-measure it after any chart change (see "Checks" below).
- **The number shown is what you get**: cost, cash-out and P&L include both $0.68 fees. Nothing is deducted later.
- No emoji-rendering characters in the UI (iPhones turn the play-triangle character into an emoji); icons are SVG.
- Don't push to `main` without the owner's OK: it publishes. Use a branch for work in progress.
- Bump the `?v=` version in `play/index.html` and in `play/app.js`'s engine import together on every release (a test
  checks they match); phones cache files for ~10 minutes and would otherwise mix old and new code.

## Adding recorded days

On the PC with the zdte-bot data (plain `python3` there lacks sqlite3, so use zdte-bot's `uv` Python):

    cd ~/zdte-bot && uv run python ~/quilljay-site/tools/export_day.py --out ~/quilljay-site/play/days data/replay/<day>.sqlite

It reads the sqlite read-only and updates `play/days/index.json`. Never delete anything under zdte-bot's `data/`.

## Checks before a release

1. `npm test`.
2. `python3 -m http.server 8811` in the repo, then check in a browser at 390 px and desktop widths: no horizontal
   scroll, no console errors, and in each view the chart and buttons don't move when you buy and sell (Playwright:
   compare element boxes before/after a trade, and the line's pixel rows just before/after a click).

## Open items (owner decisions)

- **Live quotes: on hold.** Real-time option quotes from the owner's personal Schwab API feed can't be shown publicly
  (OPRA licensing; personal-use data terms). Options when this comes back: real-time privately for the owner only,
  15-minute-delayed for the public site, or a paid feed licensed for public display.
- **Real-money trading: not built.** It needs a brokerage account with an API, a private, logged-in app (credentials
  on a server, never in this public site), and agreed limits (per trade, contracts, trades per day, daily loss).
  The game's views and engine are meant to stay; only the quote source and the account change.
- Optional: skip contracts with an unusually wide spread when picking (one had 24 cents on 10-28).
- Whether the recorded days should stay public (they come from the owner's personal feed; historical, low risk).
