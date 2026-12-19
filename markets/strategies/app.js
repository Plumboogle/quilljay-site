// QUILLJAY Strategies: "what fits today". Renders markets/board.json: today's conditions, the versions that did best on
// past days like today and lately (per style), families heating up / cooling off, the full menu (folded) and the track
// record of the picking experiments. All text goes in with textContent (never innerHTML). Paper results only.
import { el, add, isNum, table, chart, spark, openSheet, fold, note, chip, local, weekday, day } from "../ui.js?v=20261219a";
import { money, plainVersion, symLabel, likeLabel, why, VIX_WORD, moodName, pickerName, isBase, isLater, testSummary } from "./words.js?v=20261219a";

const $ = (id) => document.getElementById(id);
const usd = (v, nd = 0) => el("span", isNum(v) ? (v > 0 ? "up" : v < 0 ? "down" : "") : "mute", money(v, nd));
const fam = (k) => String(k || "").replace(/_/g, " ");
const UNIT_SHORT = { opt: "per contract", daily: "per $1,000" };
const unitOf = (style) => (style === "opt" ? "opt" : "daily");

// ---------------------------------------------------------------- pieces
function famName(d, key) {
  const f = (d.fam || {})[key];
  return f && f.name ? f.name : fam(key);
}
function stat(label, value, cls) {
  const s = el("div", "st");
  add(s, el("span", "stl", label), value instanceof Node ? value : el("span", "stv " + (cls || ""), value));
  return s;
}
function section(id, kicker, title, ...kids) {
  const s = el("section", "blk");
  s.id = id;
  add(s, el("h2", "kick", kicker), title ? el("p", "blead", title) : null, ...kids);
  return s;
}

// ---------------------------------------------------------------- receipts for one version
function versionReceipts(d, c) {
  const cond = d.fit.conditions || {}, f = document.createDocumentFragment(), u = UNIT_SHORT[unitOf(c.style)];
  const m = c.match || {};
  const desc = ((d.fam || {})[c.family] || {}).desc;
  add(f, el("p", "vid", c.id), desc ? el("p", "fdesc", desc) : null);
  f.append(el("h3", null, "On " + likeLabel(m, cond)));
  f.append(note(`Running total on the ${m.days} past sessions like this since ${day(m.since, true)} (solid), next to the same trades with a coin-flip direction or random timing (dotted).`));
  f.append(chart([{ v: c.spark_match, cls: "up", label: "this version" }, { v: c.spark_match_coin, cls: "coin", label: "coin flip" }],
    { h: 110, hover: true, zero: true, fmt: (v) => money(v), title: "running total on days like today" }));
  f.append(table(["", "Days", "$/day", "Coin flip"], [["Days like today", m.days, usd(m.pl, 2), usd(m.coin, 2)]], "kv"));
  // by mood
  f.append(el("h3", null, "By market mood ($/day " + u + ")"));
  const rows = (c.cells || []).filter((x) => x.days > 0).map((x) => {
    const today = x.spy200 === cond.spy200 && x.vix === cond.vix;
    return { cls: today ? "now" : "", cells: [moodName(x.spy200, x.vix) + (today ? "  (today)" : ""), x.days, usd(x.pl, 2), usd(x.coin, 2)] };
  });
  f.append(table(["Mood before the open", "Days", "This", "Coin"], rows, "mood"));
  if (c.style === "opt" && (c.daytypes || []).length) {
    f.append(el("h3", null, "By day type"));
    f.append(note("Trend day = the close ends far from the open relative to the day's range; chop = it ends near where it started. Known only after the close: it describes what the idea needs, not something to trade on."));
    f.append(table(["Day type", "Days", "This", "Coin"], c.daytypes.map((x) => [x.day, x.days, usd(x.pl, 2), usd(x.coin, 2)]), "mood"));
  }
  f.append(el("h3", null, "Recent form"));
  f.append(chart([{ v: c.spark_recent, cls: "main", label: "this version" }, { v: c.spark_recent_coin, cls: "coin", label: "coin flip" }],
    { h: 100, hover: true, zero: true, fmt: (v) => money(v), title: "running total, recent sessions" }));
  f.append(note(`Since ${day(c.recent_from, true)}, through ${day(c.last_day, true)}.`));
  f.append(table(["", "This", "Coin flip"], [["Last 20 sessions", usd(c.l20), usd(c.coin_l20)], ["Last 60 sessions", usd(c.l60), usd(c.coin_l60)]], "kv"));
  const t = c.totals;
  if (t) {
    f.append(el("h3", null, "Whole history"));
    f.append(table(["", ""], [
      [`Total since ${day(t.since, true)}`, usd(t.all)], ["Coin flip, same period", usd(t.coin_all)], ["2026 so far", usd(t.y2026)],
      ["Worst drop from a peak", isNum(t.worst_dd) ? "$" + Math.round(t.worst_dd).toLocaleString("en-US") : "-"],
      ["Trades", isNum(t.trades) ? t.trades.toLocaleString("en-US") + (isNum(t.per_year) ? ` (about ${Math.round(t.per_year)} a year)` : "") : "-"],
    ], "kv"));
  }
  if (c.outlook) {
    f.append(el("h3", null, "Outlook (unproven)"));
    f.append(note(`Next 5 sessions: ${money(c.outlook.o5)} expected, rough 80% range ${money(c.outlook.lo5)} to ${money(c.outlook.hi5)}. ` +
      "A blend of recent form and days-like-tomorrow, shrunk toward its family and zero. Its skill is not proven yet: it is checked against real results from Dec 22."));
  }
  f.append(el("p", "src", `${u}, after estimated costs, on real prices. Picked as one of ${d.fit.styles.find((s) => s.key === c.style)?.n_fit?.toLocaleString("en-US") || "many"} versions that fit; ` +
    "with this many tries some fits are luck. Paper results, not advice."));
  return f;
}

function fitCard(d, c, st) {
  const pv = plainVersion(c.id), u = UNIT_SHORT[unitOf(c.style)];
  const b = el("button", "fc");
  b.type = "button";
  const name = famName(d, c.family);
  b.setAttribute("aria-label", `${name}, ${pv.sym}. Open receipts.`);
  const head = el("div", "fch");
  add(head, el("span", "fsym", symLabel(pv.sym)), el("span", "fname", name));
  add(b, head, el("span", "fbits", pv.bits.join(" / ")), el("span", "fwhy", why(c, d.fit.conditions)));
  const sp = spark(c.spark_recent, { ref: c.spark_recent_coin, h: 36, zero: true, noDot: true, title: "running total, recent sessions" });
  sp.classList.add("fsp");
  b.append(sp);
  const stats = el("div", "fst");
  const m = c.match || {};
  add(stats, stat("Like today", money(m.pl, 2) + "/day", m.pl > 0 ? "up" : "down"), stat("Last 60 days", money(c.l60), c.l60 > 0 ? "up" : "down"),
    c.outlook && isNum(c.outlook.o5) ? stat("Outlook 5d*", money(c.outlook.o5), "") : stat("Trades a year", c.totals && isNum(c.totals.per_year) ? String(Math.round(c.totals.per_year)) : "-"));
  add(b, stats, el("span", "unit", u), el("span", "hr", "receipts"));
  b.addEventListener("click", () => openSheet(name + " (" + pv.sym + ")", () => versionReceipts(d, c), why(c, d.fit.conditions)));
  return b;
}

// ---------------------------------------------------------------- sections
const STYLE_WHY = {
  opt: "Same-day options follow the chart more than the news. Matched on the side of the 200-day line (options data starts in Jan 2024).",
  swing: "Swing trades in ETFs ride the market's mood and the news.",
  stocks: "Single stocks and baskets: earnings, filings and company news.",
  xasset: "Other markets leading stocks, and daily chart ideas on 61 ETFs.",
  crypto: "Coins, matched on the stock market's mood the same days.",
};
function fits(d) {
  const F = d.fit;
  const styles = (F.styles || []).filter((s) => (s.top || []).length);
  if (!styles.length) return null;
  const wrap = el("div", "fitset");
  const bar = wrap.appendChild(el("div", "stabs"));
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Styles");
  const body = wrap.appendChild(el("div", "stbody"));
  const built = new Map();
  const btns = styles.map((s, i) => {
    const btn = el("button", "stab");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    add(btn, el("b", null, s.title), el("span", null, s.n_fit.toLocaleString("en-US") + " fit"));
    btn.addEventListener("click", () => show(i));
    return btn;
  });
  bar.append(...btns);
  function show(i) {
    btns.forEach((b, j) => b.setAttribute("aria-selected", String(i === j)));
    if (!built.has(i)) {
      const s = styles[i], f = document.createDocumentFragment();
      const grid = el("div", "fgrid");
      for (const c of s.top) grid.append(fitCard(d, c, s));
      add(f, el("p", "swhy", STYLE_WHY[s.key] || `Driven by ${s.drive}.`), grid,
        el("p", "note", `The best version of each family, out of ${s.n_fit.toLocaleString("en-US")} of ${s.n_versions.toLocaleString("en-US")} versions that ` +
          "made money and beat their coin flip on days like today and made money in the last 60 days. With this many tries some fits are luck: tap a card for its receipts." +
          (s.top.some((c) => c.outlook) ? " *Outlook is unproven." : "")));
      built.set(i, f.childNodes.length ? Array.from(f.childNodes) : []);
    }
    body.replaceChildren(...built.get(i));
  }
  show(0);
  return section("fits", "Working in conditions like today", null, wrap);
}

function heat(d) {
  const F = d.fit;
  const list = (rows, cls) => {
    const ul = el("ul", "heat2 " + cls);
    for (const r of rows) {
      const li = ul.appendChild(el("li"));
      const sym = r.book && r.book.startsWith("opt_") ? r.book.slice(4) : "";
      const nm = el("div", "hn");
      add(nm, el("b", null, famName(d, r.family)), el("span", "mute", [sym, ({ opt: "0DTE", swing: "swing", stocks: "stocks", xasset: "cross-asset", crypto: "crypto" })[r.style] || r.style].filter(Boolean).join(" ")));
      const v = el("div", "hv2");
      add(v, usd(r.l20_med), el("span", "mute", ` in 20 days vs ${money(r.usual20_med)} usual`));
      add(li, nm, spark(r.spark, { h: 24, noDot: true, zero: true, cls: cls === "hot" ? "up" : "down", title: "family average, last 60 sessions" }), v);
    }
    return ul;
  };
  if (!(F.heating || []).length && !(F.cooling || []).length) return null;
  const g = el("div", "hgrid");
  add(g, add(el("div"), el("h3", "hh up", "Heating up"), list((F.heating || []).slice(0, 6), "hot")),
    add(el("div"), el("h3", "hh down", "Cooling off"), list((F.cooling || []).slice(0, 6), "cold")));
  return section("heat", "Heating up / cooling off", "Families whose typical version did much better (or worse) in the last 20 sessions than it usually does.", g,
    note("Median version of each family, vs its coin flip, in units of its own noise. Line = the family's average version over the last 60 sessions."));
}

// ---- the full menu (folded): leaderboards per book and the family browser ----
function vrow(v, cols) {
  const r = Object.fromEntries(cols.map((c, i) => [c, v[i]]));
  const pv = plainVersion((r.strike ? [r.sym, r.family, r.signal, r.filter, r.strike, r.exit] : [r.sym, r.family, r.signal, r.exit]).join("|"));
  const n = document.createDocumentFragment();
  add(n, el("span", "vn", `${symLabel(r.sym)} ${fam(r.family)}`), el("span", "vs", pv.bits.join(" / ")));
  return [n, usd(r.all), usd(isNum(r.all) && isNum(r.coin_all) ? r.all - r.coin_all : null), usd(r.y2026), usd(r.l60),
    isNum(r.worst_dd) ? "$" + Math.round(r.worst_dd).toLocaleString("en-US") : "-", isNum(r.trades) ? r.trades.toLocaleString("en-US") : "-"];
}
const LB_COLS = ["Version", "Total", "vs coin flip", "2026", "Last 60 days", "Worst drop", "Trades"];
const SHORT = { opt: "0DTE", swing: "Swing", xasset: "Cross-asset", stocks: "Stocks", crypto: "Crypto" };
function menu(d) {
  const books = d.books || [];
  const all = [];
  const iAll = (d.vcols || []).indexOf("all");
  const bestOf = (f) => (f.top && f.top[0] && isNum(f.top[0][iAll]) ? f.top[0][iAll] : -Infinity);
  for (const b of books) for (const f of b.families || []) all.push({ b, f, text: `${f.key} ${fam(f.key)} ${f.desc || ""} ${f.data || ""}`.toLowerCase() });
  all.sort((x, y) => bestOf(y.f) - bestOf(x.f));
  const famItem = (b, f) => {
    const dt = el("details", "fam");
    const sm = el("summary");
    add(sm, el("span", "fk", fam(f.key)), el("span", "fb", SHORT[b.key] || b.title),
      el("span", "fm", `${f.made_money} of ${f.versions} made money, best ${money(isFinite(bestOf(f)) ? bestOf(f) : null)}`));
    dt.append(sm);
    let filled = false;
    dt.addEventListener("toggle", () => {
      if (!dt.open || filled) return;
      filled = true;
      if (f.desc) dt.append(el("p", "fdesc", f.desc));
      const st = el("p", "note");
      add(st, "Median version: ", el("b", null, money(f.median_all)), " in total, ", el("b", null, money(f.median_2026)),
        " in 2026. Beat their coin flip: ", el("b", null, `${f.beat_coin} of ${f.versions}`), ".");
      dt.append(st, table(LB_COLS, (f.top || []).map((v) => vrow(v, d.vcols)), "lb"));
    });
    return dt;
  };
  const state = { book: "*", q: "" };
  const search = el("input", "fsearch");
  search.type = "search";
  search.placeholder = "Search, e.g. vix, gap, rsi, insider";
  search.setAttribute("aria-label", "Search families");
  const what = el("p", "note");
  const list = el("div", "flist");
  const FIRST = 10;
  let expanded = false;
  const more = el("button", "showall");
  more.type = "button";
  more.addEventListener("click", () => { expanded = !expanded; draw(); });
  function draw() {
    const q = state.q.trim().toLowerCase();
    const inBook = state.book === "*" ? all : all.filter((x) => x.b.key === state.book);
    const hits = q ? inBook.filter((x) => q.split(/\s+/).every((w) => x.text.includes(w))) : inBook;
    what.textContent = hits.length ? `${hits.length} of ${inBook.length} families` + (q ? ` match "${state.q.trim()}"` : "") + ", best total first."
      : `No family matches "${state.q.trim()}".`;
    const shown = q || expanded ? hits.slice(0, 120) : hits.slice(0, FIRST);
    list.replaceChildren(...shown.map((x) => famItem(x.b, x.f)));
    more.hidden = !!q || hits.length <= FIRST;
    more.textContent = expanded ? `Show top ${FIRST} only` : `Show more (${Math.min(hits.length, 120)})`;
  }
  search.addEventListener("input", () => { state.q = search.value.slice(0, 60); draw(); });
  const chips = el("div", "tabs");
  const opts = [["*", `All (${all.length})`], ...books.map((b) => [b.key, `${SHORT[b.key] || b.title} (${(b.families || []).length})`])];
  const btns = opts.map(([k, label]) => {
    const btn = el("button", "tab", label);
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(k === state.book));
    btn.addEventListener("click", () => {
      state.book = k; expanded = false;
      btns.forEach((x, i) => x.setAttribute("aria-pressed", String(opts[i][0] === k)));
      draw();
    });
    return btn;
  });
  chips.append(...btns);
  draw();
  const lb = fold("Leaderboards: best versions of all time, per book", () => {
    const f = document.createDocumentFragment();
    f.append(note("Best by total dollars after costs, chosen after the fact from many tries: expect the future to be worse."));
    for (const b of books.filter((x) => (x.top || []).length)) {
      f.append(el("h3", null, `${b.title} (${b.unit}, since ${b.since})`), table(LB_COLS, b.top.slice(0, 5).map((v) => vrow(v, d.vcols)), "lb"));
    }
    return f;
  }, "rc inner");
  const body = add(document.createDocumentFragment(), chips, search, what, list, more, lb);
  return section("menu", "The full menu", `${d.n_families} families, ${(d.n_versions || 0).toLocaleString("en-US")} versions, every one scored in dollars every night.`,
    fold("Browse and search the menu", () => body));
}

// ---- track record: the picking experiments, in plain words ----
function trackRecord(d) {
  const pk = d.pickers || {}, S = testSummary(pk), fw = d.forward, sl = d.slate || {};
  const kids = [];
  if (S.n) {
    const big = el("p", "tr-big");
    add(big, el("b", null, "Not yet. "), `${S.n} picking rules were locked on ${S.frozen_at} using 2011-2025 data, then tested on 2026, months they had never seen: ` +
      `${S.lost} of ${S.n} lost money and ${S.worse} of ${S.n} did worse than picking at random.`);
    kids.push(big);
  }
  kids.push(add(el("div", "callout"), el("b", null, "Why the paper picks below can look weak"),
    el("p", null, "They come from those locked rules. They were frozen on older data and do not adapt to today's conditions (the list at the top of this page does). " +
      "They keep running on paper only so they can be judged fairly on days nobody has seen yet, from Monday Dec 21.")));
  // forward record
  const fr = el("div", "fwd");
  fr.append(el("h3", null, "Forward record (paper, from Dec 21)"));
  const rows = (fw && fw.pickers) || [];
  if (!fw || !rows.length) {
    fr.append(el("p", "wait", "Waiting for the first session. Results appear the morning after each trading day."));
  } else {
    fr.append(table(["Picker", "Days", "Total", "Random", "Last 5", "Beat random"], rows.map((r) => [pickerName(r), r.days ?? "-", usd(r.total), usd(r.random),
      usd(r.last5), isNum(r.beat_random_pct) ? Math.round(r.beat_random_pct) + "% of days" : "-"]), "pk"));
  }
  for (const sp of (fw && fw.splits) || []) {
    if (!sp.days) continue;
    fr.append(note(`Self-learning $10,000 paper split over ${sp.arms} ${sp.name}: ${money(sp.total)} after ${sp.days} sessions, vs ${money(sp.equal_total)} split evenly ` +
      `and ${money(sp.random_median_total)} for the typical random split (beats ${isNum(sp.beats_random_pct) ? Math.round(sp.beats_random_pct) : "-"}% of them).`));
  }
  kids.push(fr);
  // tomorrow's paper picks (folded)
  const np = sl.next_preopen || {};
  kids.push(fold(`Next session's paper picks from the locked rules (${weekday(sl.session)})`, () => {
    const f = document.createDocumentFragment();
    f.append(note(`Chosen from data through ${(sl.data_through || {}).daily || "-"}. Options picks are 1 contract each; daily picks split $1,000 evenly and are held 5 sessions. Not advice.`));
    for (const p of sl.featured || []) {
      const box = el("div", "pickbox");
      add(box, el("p", "pkn", pickerName(p)), el("p", "note", (p.blind ? "Locked before 2026. " : "Chosen after seeing 2026, so its 2026 number flatters it. ") +
        `2026: ${money(p.lockbox_total)} vs ${money(p.lockbox_random)} for random picks.`));
      const ol = el("ol", "picks");
      for (const x of p.picks || []) {
        const pv = plainVersion(x.id);
        const li = ol.appendChild(el("li"));
        add(li, el("span", "vn", `${symLabel(pv.sym)} ${famName(d, pv.family)}`), el("span", "vs", pv.bits.join(" / ")), x.why ? el("span", "vw", x.why) : null);
      }
      box.append(ol);
      f.append(box);
    }
    return f;
  }));
  // the full test table (folded)
  kids.push(fold(`All ${(pk.rows || []).length} picking rules tested`, () => {
    const f = document.createDocumentFragment();
    f.append(note("Designed on = the years each rule was built on (per year). 2026 = months it had never seen (first round only; later rounds were designed after that test, so their 2026 is not a fair test). Random = random picks of the same size."));
    for (const pool of ["opt", "daily"]) {
      const rs = (pk.rows || []).filter((p) => p.pool === pool).sort((a, b) => (b.lockbox_total ?? -1e12) - (a.lockbox_total ?? -1e12));
      if (!rs.length) continue;
      f.append(el("h3", null, pool === "opt" ? "Options ($ per slate of contracts)" : "Daily books ($ per $1,000)"));
      f.append(table(["Rule", "Designed on /yr", "2026", "Random 2026", "Beat random"], rs.map((p) => {
        const n = document.createDocumentFragment();
        add(n, el("span", "vn", pickerName(p).replace(/^(v\d )?[^:]*: /, "$1")), isBase(p) ? el("span", "vs", "baseline") : isLater(p) ? el("span", "vs", "later round") : null);
        return [n, usd(p.dev_per_year), usd(p.lockbox_total), usd(p.lockbox_random), isNum(p.lockbox_beats_random_pct) ? Math.round(p.lockbox_beats_random_pct) + "%" : "-"];
      }), "pk"));
    }
    return f;
  }));
  return section("record", "Track record", "Can the board pick tomorrow's winners in advance?", ...kids);
}

function glossary() {
  const gl = el("dl", "gl");
  const terms = [
    ["Paper", "Each version's result on that day's real prices, worked out after the day is over. Nothing sends an order."],
    ["0DTE options", "Signal on a 1-minute close, buy the next minute's open, 1 contract, one trade at a time. Costs: 1 cent worse on each fill and $0.65 per contract per side."],
    ["Daily books", "$1,000 per version, signal on a close and buy the next open unless stated. Costs 3-20 basis points per side."],
    ["Coin flip", "The same trades in a random direction (options), or random days in the market with the same costs (daily). Beating it is the part luck alone would not have made."],
    ["Market mood", "Known before the open: SPY above or below its 200-day line, and the VIX the night before (under 16 calm, 16-22 normal, over 22 high). Fed, CPI and jobs days are tagged too."],
    ["Day type", "Known after the close: trend (closed far from the open), chop (closed near it) or mixed."],
    ["Worst drop", "Largest fall from a running peak of the version's total, in dollars."],
  ];
  for (const [t, v] of terms) add(gl, el("dt", null, t), el("dd", null, v));
  return section("how", "How it is scored", null, fold(`Glossary (${terms.length} terms)`, () => gl));
}

// ---------------------------------------------------------------- page
function render(d) {
  const F = d.fit;
  const age = (Date.now() - new Date(String(d.as_of) + "T23:00:00Z")) / 86400000;
  $("asof").textContent = "data through " + weekday(d.as_of) + (age > 5 ? " (old data)" : "");
  const chips = $("conds");
  if (F && F.conditions) {
    const c = F.conditions;
    $("verdict").textContent = `What works ${c.spy200} the trend line, with ${VIX_WORD[c.vix] || ""} fear`.replace(/\s+/g, " ");
    $("sub").textContent = `Ideas ranked by their dollars on past days like this and over the last 60 days. Paper results, not advice.`;
    const dt = c.daytypes_20 || {};
    chips.replaceChildren(
      chip(`SPY ${c.spy200} 200-day line`, c.spy200 === "below" ? "down" : "up", "../#trend"),
      chip(`Fear ${VIX_WORD[c.vix] || c.vix} (VIX ${c.vix})`, c.vix === ">22" ? "down" : "", "../#fear"),
      chip(`Last 20 days: ${dt.trend || 0} trend, ${dt.mixed || 0} mixed, ${dt.chop || 0} chop`, "", "../#trend"),
      chip(c.event_name ? `${c.event_name} day` : "No Fed / CPI / jobs day", c.event_name ? "warn" : "", "../#calendar"));
  } else {
    $("verdict").textContent = "Strategy board";
    $("sub").textContent = `${d.n_families} strategy families, ${(d.n_versions || 0).toLocaleString("en-US")} versions, scored in dollars on real prices every night.`;
    chips.replaceChildren();
  }
  const secs = [F ? fits(d) : null, F ? heat(d) : null, menu(d), trackRecord(d), glossary()].filter(Boolean);
  $("sections").replaceChildren(...secs);
}

fetch("../board.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch((e) => { console.error(e); $("verdict").textContent = ""; $("err").hidden = false; });
