// QUILLJAY Strategies: renders markets/board.json (the strategy board). All text goes in with textContent (never
// innerHTML). Paper results only: nothing here is a real account or an order.
"use strict";

const $ = (id) => document.getElementById(id);
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
function add(parent, ...kids) {
  for (const k of kids) if (k !== null && k !== undefined && k !== false) parent.append(k);
  return parent;
}
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const int = (v) => Math.round(Math.abs(v)).toLocaleString("en-US");
const usdS = (v) => (isNum(v) ? (v > 0 ? "+" : v < 0 ? "-" : "") + "$" + int(v) : "-");
function usd(v) { // coloured signed dollars
  if (!isNum(v)) return el("span", "mute", "-");
  return el("span", v > 0 ? "up" : v < 0 ? "down" : "", usdS(v));
}
const plain = (v) => (isNum(v) ? "$" + int(v) : "-");
const note = (text) => el("p", "note", text);
function panel(id, title, ...kids) {
  const s = el("section", "panel");
  s.id = id;
  s.dataset.title = title;
  return add(s, el("h2", null, title), ...kids);
}
function table(cols, rows, cls) {
  const wrap = el("div", "scroll");
  const t = wrap.appendChild(el("table", cls));
  const tr = t.appendChild(el("thead")).appendChild(el("tr"));
  for (const c of cols) tr.append(el("th", null, c));
  const tb = t.appendChild(el("tbody"));
  for (const r of rows) {
    const row = tb.appendChild(el("tr"));
    for (const c of r) {
      const td = row.appendChild(el("td"));
      if (c instanceof Node) td.append(c); else td.textContent = c === null || c === undefined ? "" : String(c);
    }
  }
  return wrap;
}
const etDay = (iso) => {
  const d = new Date(String(iso) + "T12:00:00Z");
  return isNaN(d) ? String(iso || "") : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
};
const fam = (k) => String(k || "").replace(/_/g, " ");

// A version id "SYM|family|signal|filter|strike|exit" (options) or "SYM|family|signal|exit" -> name + details
function versionCell(sym, family, parts) {
  const f = document.createDocumentFragment();
  add(f, el("span", "vn", `${sym} ${fam(family)}`), el("span", "vs", parts.filter(Boolean).join(" / ")));
  return f;
}
function idCell(id) {
  const p = String(id || "").split("|");
  return versionCell(p[0], p[1], p.slice(2));
}

// ---- picker names ----
const SCORE = {
  hot5: "hot last 5 days", hot20: "hot last 20 days", hot60: "hot last 60 days", mom: "P&L momentum",
  regime: "days like tomorrow", rmc60: "beat coin flip, 60 days", rmc120: "beat coin flip, 120 days", combo: "blend",
  ml: "model", random: "random", coldskip_random: "random minus coldest 10%", all: "all strategies",
  coldskip_all: "all minus coldest 10%",
};
const DIV = { none: "top", cap1: "1 per family, top", corr: "diverse, top" };
const POOL = { opt: "Options", daily: "Daily" };
const isBase = (p) => /random|all/.test(p.score || "");
function pickerName(p) {
  const pool = p.pool || String(p.name || p.picker).split(":")[0];
  const [, score, div, n] = String(p.name || p.picker).split(":");
  const base = /random|all/.test(score);
  const what = base ? `${SCORE[score] || score}, ${String(n).slice(1)} ${score.includes("all") ? "contracts" : "picks"}`
    : `${SCORE[score] || score}, ${DIV[div] || div} ${String(n).slice(1)}`;
  return `${POOL[pool] || pool}: ${what}`;
}

// ---- sections ----
function honest(d) {
  const rows = (d.pickers && d.pickers.rows) || [];
  const real = (pool) => rows.filter((p) => p.pool === pool && !isBase(p));
  const beat = (rs) => rs.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total > p.lockbox_random).length;
  const made = (rs) => rs.filter((p) => isNum(p.lockbox_total) && p.lockbox_total > 0).length;
  const o = real("opt"), y = real("daily");
  const frozen = rows.filter((p) => p.featured);
  const lost = frozen.filter((p) => isNum(p.lockbox_total) && p.lockbox_total < 0).length;
  const worse = frozen.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total < p.lockbox_random).length;
  const ul = el("ul", "verdict");
  const li = (...k) => add(ul, add(el("li"), ...k));
  li(el("b", null, "The short answer: picking has not worked yet. "),
    `We froze ${frozen.length} featured pickers on ${String(d.pickers.frozen_at || "").slice(0, 10)} using 2011-2025 data, then ran them once on 2026, ` +
    `which they had never seen. ${lost} of ${frozen.length} lost money, and ${worse} of ${frozen.length} did worse than random picks.`);
  li(`Options: ${beat(o)} of ${o.length} pickers beat random picks in 2026, and ${made(o)} of ${o.length} made money. ` +
    "The average option strategy loses money after costs, and picking did not escape that.");
  li(`Daily books (ETFs, stocks, crypto): ${beat(y)} of ${y.length} pickers beat random in 2026, but almost every gain ` +
    "disappears without its 5 best days, and much of it came from holding leveraged ETFs and crypto in a rising year.");
  li("The leaderboards below are in-sample: the best of thousands of versions, chosen after the fact. With that many " +
    "tries some look great by luck alone. Treat them as a menu of ideas, not as proof.");
  li("The real test runs forward: every frozen picker keeps running on paper from Mon 2026-12-21, on days nobody has seen yet.");
  const ic = (d.pickers && d.pickers.model_ic) || {};
  const icTxt = Object.entries(ic).filter(([, v]) => v && isNum(v.dev)).map(([k, v]) =>
    `${POOL[k] || k} ${v.dev.toFixed(3)} on development data, ${isNum(v.lockbox) ? v.lockbox.toFixed(3) : "-"} in 2026`).join("; ");
  const kids = [ul];
  if (icTxt) kids.push(note(`How well the model sorts strategies by next-day dollars (rank correlation; 0 = no skill, 1 = perfect): ${icTxt}.`));
  return panel("honest", "Read this first", ...kids);
}

function slate(d) {
  const s = d.slate || {};
  const np = s.next_preopen || {};
  const kids = [
    el("p", "big", `For ${etDay(s.session)}: experimental paper picks, not advice`),
    note(`What a few frozen pickers chose for the next session from data through ${(s.data_through || {}).daily || "-"}. ` +
      `Tomorrow before the open: SPY ${np.spy200 || "-"} its 200-day line, VIX ${np.vix || "-"}` +
      (isNum(np.vix_prev) ? ` (last close ${np.vix_prev.toFixed(2)})` : "") + (np.event_name ? `, ${np.event_name} day` : "") +
      ". Options picks are 1 contract each; daily picks split $1,000 evenly and are held 5 sessions. " +
      "\"Blind\" pickers were frozen before the 2026 test; \"not blind\" ones were chosen after seeing 2026, so their 2026 numbers flatter them."),
  ];
  const opened = new Set();
  for (const f of s.featured || []) {
    const c = el("details", "card");
    if (f.blind && !opened.has(f.pool)) { c.open = true; opened.add(f.pool); } // first blind picker per pool
    const t = el("summary", "ct", pickerName(f));
    t.append(el("span", "tag " + (f.blind ? "blind" : "notblind"), f.blind ? "blind" : "not blind"));
    t.append(" ", el("span", "mute", `${(f.picks || []).length} picks`));
    c.append(t);
    if (f.what) c.append(note(f.what));
    const rec = el("div", "rec");
    const unit = f.pool === "opt" ? "" : " per $1,000";
    add(rec, add(el("span"), "development ", el("b", null, usdS(f.dev_per_year) + "/yr" + unit)),
      add(el("span"), "2026 blind test ", el("b", null, usdS(f.lockbox_total))),
      add(el("span"), "random picks 2026 ", el("b", null, usdS(f.lockbox_random))),
      isNum(f.forward_total) ? add(el("span"), "forward ", el("b", null, usdS(f.forward_total))) : null);
    c.append(rec);
    const ol = el("ol", "picks");
    for (const p of f.picks || []) {
      const li = ol.appendChild(el("li"));
      li.append(idCell(p.id));
      li.append(el("span", "why", p.why || ""));
    }
    c.append(ol);
    kids.push(c);
  }
  return panel("picks", "Tomorrow's picks", ...kids);
}

function pickers(d) {
  const rows = (d.pickers && d.pickers.rows) || [];
  const kids = [note("Each picker is a rule that chooses a slate every evening. Development = the years it was designed on " +
    "(options mid-2024 to 2025, daily books 2014-2025), per year. 2026 = the blind test, run once after freezing. " +
    "Random = random slates of the same size from the same pool. Sorted by development result, which is what you would " +
    "have picked on: compare that order with the 2026 column. Options $ per contract-slate, daily books per $1,000.")];
  for (const pool of ["opt", "daily"]) {
    const rs = rows.filter((p) => p.pool === pool).sort((a, b) => (b.dev_per_year ?? -1e12) - (a.dev_per_year ?? -1e12));
    if (!rs.length) continue;
    const body = rs.map((p) => {
      const n = document.createDocumentFragment();
      n.append(el("span", "vn", pickerName(p)));
      if (p.featured) n.append(el("span", "tag blind", "frozen pick"));
      if (p.watch) n.append(el("span", "tag notblind", "watch, not blind"));
      if (isBase(p)) n.append(el("span", "tag base", "baseline"));
      return [n, usd(p.dev_per_year), usd(p.dev_random_per_year), usd(p.lockbox_total), usd(p.lockbox_random),
        isNum(p.lockbox_beats_random_pct) ? Math.round(p.lockbox_beats_random_pct) + "%" : "-", plain(p.lockbox_worst_dd)];
    });
    const dt = el("details");
    const nb = rs.filter((p) => !isBase(p));
    const won = nb.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total > p.lockbox_random).length;
    const sm = el("summary", null, `${POOL[pool]} pickers (${rs.length}) `);
    sm.append(el("span", "mute", `${won} of ${nb.length} beat random in 2026`));
    dt.append(sm);
    dt.append(table(["Picker", "Dev $/yr", "Random dev/yr", "2026", "Random 2026", "Beat % of random", "2026 worst drop"], body, "pk"));
    kids.push(dt);
  }
  return panel("pickers", "The picker test", ...kids);
}

function vrow(v, cols) {
  const r = Object.fromEntries(cols.map((c, i) => [c, v[i]]));
  return [versionCell(r.sym, r.family, [r.signal, r.filter, r.strike, r.exit]), usd(r.all), usd(isNum(r.all) && isNum(r.coin_all) ? r.all - r.coin_all : null),
    usd(r.y2026), usd(r.y2026_ex5), usd(r.l60), plain(r.worst_dd), isNum(r.trades) ? r.trades.toLocaleString("en-US") : "-"];
}
const LB_COLS = ["Version", "Total", "vs coin flip", "2026", "2026 w/o best 5 days", "Last 60 days", "Worst drop", "Trades"];

function leaders(d) {
  const kids = [note("Best versions by total dollars since each book's first day, after costs. In-sample: chosen after " +
    "the fact from many tries, so expect the future to be worse. \"vs coin flip\" = total minus the same trades with a " +
    "random direction (options) or random days in the market (daily books). Phones show fewer columns.")];
  for (const b of d.books || []) {
    const top = b.top || [];
    if (!top.length) continue;
    const h = el("h3", null, b.title);
    h.append(" ", el("span", "mute", `(${b.unit}, since ${b.since})`));
    kids.push(h);
    kids.push(el("p", "fstat", `${b.versions.toLocaleString("en-US")} versions; ${b.made_money.toLocaleString("en-US")} made money in total; median ${usdS(b.median_all)}.`));
    kids.push(table(LB_COLS, top.map((v) => vrow(v, d.vcols)), "lb"));
  }
  return panel("leaders", "Leaderboards", ...kids);
}

function families(d) {
  const kids = [note(`${d.n_families} families, ${(d.n_versions || 0).toLocaleString("en-US")} versions. Each family is one ` +
    "idea run with a grid of settings (symbol, thresholds, timing, strike, exit). Tap a family for its top " +
    "versions. \"Made money\" counts versions with a positive total over the whole history.")];
  for (const b of d.books || []) {
    const h = el("h3", null, b.title);
    h.append(" ", el("span", "mute", `(${(b.families || []).length} families, ${b.unit})`));
    kids.push(h, note(b.what));
    for (const f of b.families || []) {
      const dt = el("details");
      const best = f.top && f.top[0] ? f.top[0][d.vcols.indexOf("all")] : null;
      const sm = el("summary", null, fam(f.key) + " ");
      sm.append(el("span", "mute", `${f.made_money} of ${f.versions} made money, best ${usdS(best)}`));
      dt.append(sm);
      if (f.desc) dt.append(el("p", "fdesc", f.desc));
      if (f.data) dt.append(el("p", "fstat", "Data: " + f.data));
      const st = el("p", "fstat");
      add(st, "Median version: ", el("b", null, usdS(f.median_all)), " in total, ", el("b", null, usdS(f.median_2026)),
        " in 2026. Beat their coin flip: ", el("b", null, `${f.beat_coin} of ${f.versions}`),
        ". Made money in 2026: ", el("b", null, `${f.made_2026} of ${f.versions}`), ".");
      dt.append(st);
      dt.append(table(LB_COLS, (f.top || []).map((v) => vrow(v, d.vcols)), "lb"));
      kids.push(dt);
    }
  }
  return panel("families", "Families", ...kids);
}

function how() {
  const gl = el("dl", "gl");
  const terms = [
    ["0DTE options", "Signal on a 1-minute close, buy the next minute's open, 1 contract, one trade at a time, no new trades after 15:15. Costs: 1 cent worse on each fill and $0.65 per contract per side."],
    ["Daily books", "$1,000 per version, signal on a close and buy the next open unless stated. Costs 3-20 basis points per side depending on what is traded."],
    ["Strike", "ATM = at the money; $2 OTM / $2 ITM = $2 out of / into the money."],
    ["Options exits", "cross = the family's own exit signal; h30 / h60 = hold 30 / 60 minutes; eod = hold to the close; trail30 / trail50 = sell after the option falls 30 / 50% from its best; tp100 = take profit at double; stop50 = sell at half the entry price."],
    ["Time filters", "all = every signal; first = first signal of the day; am<11:30 / pm>=13:00 = morning / afternoon only."],
    ["Daily exits", "hN = hold N sessions; tp5 10d = take +5% or leave after 10 days; tp8 sl8 20d = take +8%, stop -8%, else 20 days; signal = the family's exit signal; state = in while the condition holds; open-close = one session."],
    ["Coin flip", "The same trades in a random direction (options), or random days in the market with the same costs (daily). Real minus coin flip is the part luck alone would not have made."],
    ["Worst drop", "Largest fall from a running peak of the version's total, in dollars."],
  ];
  for (const [t, v] of terms) add(gl, el("dt", null, t), el("dd", null, v));
  return panel("how", "How it is scored", note("Every version is scored on every day with real prices, after the day is " +
    "over. Nothing here sends an order."), gl);
}

function render(d) {
  $("read").textContent = `${d.n_families} strategy families, ${(d.n_versions || 0).toLocaleString("en-US")} versions, ` +
    "scored in dollars on real prices every night.";
  const age = (Date.now() - new Date(String(d.as_of) + "T23:00:00Z")) / 86400000;
  $("asof").textContent = `data through ${etDay(d.as_of)}` + (age > 5 ? " (old data)" : "");
  const secs = [honest(d), slate(d), pickers(d), leaders(d), families(d), how()].filter(Boolean);
  $("sections").replaceChildren(...secs);
  $("jump").replaceChildren(...secs.map((s) => { const a = el("a", null, s.dataset.title); a.href = "#" + s.id; return a; }));
}

fetch("../board.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch((e) => { console.error(e); $("read").textContent = ""; $("err").hidden = false; });
